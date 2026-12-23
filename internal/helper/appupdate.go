package helper

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

// Self-update: the release workflow puts version.json next to the exe. A newer exe is downloaded next to the
// running one, checked, tried with --selftest and swapped in; it starts working on the next launch.
// If the new version cannot open its page several times in a row, the previous exe comes back.

const (
	appURL   = RepoURL + "/releases/latest/download/"
	appExe   = "poe2-companion.exe"
	maxExe   = 200 << 20
	maxTries = 3 // launches without a loaded page before the rollback
)

var reVersion = regexp.MustCompile(`^\d+\.\d+\.\d+$`)

type appRelease struct {
	Version string `json:"version"`
	Name    string `json:"name"`
	SHA256  string `json:"sha256"`
}

// appState survives restarts in update.json.
type appState struct {
	Pending string `json:"pending,omitempty"` // installed, has not shown its page yet
	Tries   int    `json:"tries,omitempty"`
	Bad     string `json:"bad,omitempty"` // rolled back, do not install again
}

// AppUpdater replaces the exe of the program. A nil one does nothing.
type AppUpdater struct {
	exe, state, base string
	version          string
	selftest         func(exe, version string) error
	OnReady          func()

	mu    sync.Mutex
	ready string
}

// NewAppUpdater returns nil for local builds and when POE2_NOUPDATE is set.
func NewAppUpdater(exe, dir string) *AppUpdater {
	if !reVersion.MatchString(Version) || exe == "" || os.Getenv("POE2_NOUPDATE") != "" {
		return nil
	}
	base := os.Getenv("POE2_APP_URL")
	if base == "" {
		base = appURL
	}
	return &AppUpdater{exe: exe, state: filepath.Join(dir, "update.json"), base: base, version: Version, selftest: runSelftest}
}

func (a *AppUpdater) load() (s appState) {
	if b, err := os.ReadFile(a.state); err == nil {
		_ = json.Unmarshal(b, &s)
	}
	return s
}

func (a *AppUpdater) save(s appState) error {
	b, _ := json.Marshal(s)
	return os.WriteFile(a.state, b, 0o644)
}

func versionKey(v string) []int { return vkey(&manifest{Version: v}) }

// Boot runs once at start, before the window. true: the previous exe is back in place, start it and exit.
func (a *AppUpdater) Boot() bool {
	if a == nil {
		return false
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	_ = os.Remove(a.exe + ".new")
	_ = os.Remove(a.exe + ".bad")
	s := a.load()
	if s.Pending == "" {
		_ = os.Remove(a.exe + ".old")
		return false
	}
	if s.Pending != a.version { // another copy, or the exe was replaced by hand
		s.Pending, s.Tries = "", 0
		_ = a.save(s)
		return false
	}
	if s.Tries++; s.Tries <= maxTries || !isFile(a.exe+".old") {
		_ = a.save(s)
		return false
	}
	if err := swap(a.exe, a.exe+".old", a.exe+".bad"); err != nil {
		log.Printf("rollback failed: %v", err)
		return false
	}
	log.Printf("version %s does not start, going back", a.version)
	_ = a.save(appState{Bad: a.version})
	return true
}

// Healthy marks the running version as good.
func (a *AppUpdater) Healthy() {
	if a == nil {
		return
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if s := a.load(); s.Pending == a.version {
		s.Pending, s.Tries = "", 0
		_ = a.save(s)
		_ = os.Remove(a.exe + ".old")
	}
}

// Ready is the version that will work after a restart, or "".
func (a *AppUpdater) Ready() string {
	if a == nil {
		return ""
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.ready
}

// swap puts next in place of exe and keeps the current one as kept. Windows lets a running exe be renamed.
func swap(exe, next, kept string) error {
	if err := os.Remove(kept); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	if err := os.Rename(exe, kept); err != nil {
		return err
	}
	if err := os.Rename(next, exe); err != nil {
		if e := os.Rename(kept, exe); e != nil {
			return fmt.Errorf("%w; and the old exe is left as %s", err, kept)
		}
		return err
	}
	return nil
}

func runSelftest(exe, version string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute) // an antivirus may look first
	defer cancel()
	return exec.CommandContext(ctx, exe, "--selftest", version).Run()
}

func (a *AppUpdater) get(name string, limit int64, to io.Writer) error {
	req, err := http.NewRequest("GET", a.base+name, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "poe-leveling-companion")
	resp, err := (&http.Client{Timeout: 30 * time.Minute}).Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("http %d", resp.StatusCode)
	}
	n, err := io.Copy(to, io.LimitReader(resp.Body, limit+1))
	if err == nil && n > limit {
		err = errors.New("file too large: " + name)
	}
	return err
}

// Check looks for a newer release and installs it. false: try again soon.
func (a *AppUpdater) Check() bool {
	var buf strings.Builder
	var r appRelease
	err := a.get("version.json", 1<<16, &buf)
	if err == nil {
		err = json.Unmarshal([]byte(buf.String()), &r)
	}
	if err == nil && (!reVersion.MatchString(r.Version) || r.Name != appExe || len(r.SHA256) != 64) {
		err = errors.New("bad version.json")
	}
	if err != nil {
		log.Printf("program not updated: %v", err)
		return false
	}
	if a.Ready() != "" || !vless(versionKey(a.version), versionKey(r.Version)) || a.load().Bad == r.Version {
		return true
	}
	if err := a.install(r); err != nil {
		log.Printf("program not updated to %s: %v", r.Version, err)
		return !errors.Is(err, errDownload)
	}
	log.Printf("program updated to %s, works after a restart", r.Version)
	if a.OnReady != nil {
		a.OnReady()
	}
	return true
}

var errDownload = errors.New("download failed")

func (a *AppUpdater) install(r appRelease) error {
	next := a.exe + ".new"
	defer os.Remove(next)
	f, err := os.Create(next) // fails at once in a read-only folder
	if err != nil {
		return err
	}
	h := sha256.New()
	err = a.get(r.Name, maxExe, io.MultiWriter(f, h))
	if e := f.Close(); err == nil {
		err = e
	}
	if err != nil {
		return fmt.Errorf("%w: %v", errDownload, err)
	}
	if hex.EncodeToString(h.Sum(nil)) != strings.ToLower(r.SHA256) {
		return fmt.Errorf("%w: checksum mismatch", errDownload)
	}
	if err := a.selftest(next, r.Version); err != nil {
		return fmt.Errorf("the new exe does not work here: %w", err)
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	was := a.load()
	if err := a.save(appState{Pending: r.Version, Bad: was.Bad}); err != nil {
		return err
	}
	if err := swap(a.exe, next, a.exe+".old"); err != nil {
		_ = a.save(was)
		return err
	}
	a.ready = r.Version
	return nil
}

// Start checks for a new version in the background.
func (a *AppUpdater) Start(ctx context.Context) {
	if a != nil {
		go repeat(ctx, a.Check)
	}
}
