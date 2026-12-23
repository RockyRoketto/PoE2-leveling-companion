package helper

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	dataSchema = 2
	maxZip     = 20 << 20
	maxFile    = 60 << 20
	staleDays  = 28
	defaultURL = "https://github.com/RockyRoketto/PoE2-leveling-companion/releases/download/data-latest/"
)

type manifest struct {
	Version string `json:"version"`
	Schema  int    `json:"schema"`
	Date    string `json:"date"`
	Zip     struct {
		Name   string `json:"name"`
		SHA256 string `json:"sha256"`
	} `json:"zip"`
	Files map[string]struct {
		SHA256 string `json:"sha256"`
	} `json:"files"`
	Counts map[string]int `json:"counts"`
	Icons  *iconPack      `json:"icons"`
}

// Updater picks the working data pack (downloaded if newer and intact, else bundled)
// and refreshes the downloaded one in the background. Any failure keeps the old pack.
type Updater struct {
	bundled fs.FS
	cache   string
	base    string
	mu      sync.Mutex
	source  string
	active  fs.FS

	OnChange func() // new data or icons are ready
}

func NewUpdater(bundled fs.FS, cacheDir string) *Updater {
	base := os.Getenv("POE2_DATA_URL")
	if base == "" {
		base = defaultURL
	}
	u := &Updater{bundled: bundled, cache: cacheDir, base: base}
	u.Pick()
	return u
}

func readManifest(fsys fs.FS) *manifest {
	b, err := fs.ReadFile(fsys, "manifest.json")
	if err != nil {
		return nil
	}
	var m manifest
	if json.Unmarshal(b, &m) != nil || m.Version == "" {
		return nil
	}
	return &m
}

func vkey(m *manifest) []int {
	if m == nil {
		return nil
	}
	var out []int
	for _, p := range strings.Split(m.Version, ".") {
		n, err := strconv.Atoi(p)
		if err != nil {
			return nil
		}
		out = append(out, n)
	}
	return out
}

func vless(a, b []int) bool { // a < b
	for i := 0; i < len(a) || i < len(b); i++ {
		var x, y int
		if i < len(a) {
			x = a[i]
		}
		if i < len(b) {
			y = b[i]
		}
		if x != y {
			return x < y
		}
	}
	return false
}

// Pick chooses the working pack.
func (u *Updater) Pick() {
	own, cached := readManifest(u.bundled), readManifest(os.DirFS(u.cache))
	use := cached != nil && cached.Schema == dataSchema && vless(vkey(own), vkey(cached)) &&
		len(ValidatePack(u.cache, nil)) == 0
	u.mu.Lock()
	defer u.mu.Unlock()
	if use {
		u.active, u.source = os.DirFS(u.cache), "downloaded"
	} else {
		u.active, u.source = u.bundled, "bundled"
	}
}

// Files returns the active pack for databases (JSON); icons always come from the build.
func (u *Updater) Files() fs.FS {
	u.mu.Lock()
	defer u.mu.Unlock()
	return u.active
}

// DataVersion names the data in use.
func (u *Updater) DataVersion() string {
	v, _ := u.Info()["version"].(string)
	return v
}

// Info is the /data-info answer.
func (u *Updater) Info() map[string]any {
	u.mu.Lock()
	active, source := u.active, u.source
	u.mu.Unlock()
	out := map[string]any{"version": nil, "date": nil, "source": source, "stale": true, "app": Version}
	m := readManifest(active)
	if m == nil {
		return out
	}
	out["version"], out["date"] = m.Version, m.Date
	if t, err := time.Parse("2006-01-02", m.Date); err == nil {
		out["date"] = m.Date
		out["stale"] = time.Since(t) > staleDays*24*time.Hour
	}
	return out
}

func (u *Updater) fetch(name string, limit int64) ([]byte, error) {
	req, err := http.NewRequest("GET", u.base+name, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "poe-leveling-companion")
	wait := 20 * time.Second
	if limit > 1<<20 {
		wait = 10 * time.Minute // slow connections must be able to finish a pack
	}
	resp, err := (&http.Client{Timeout: wait}).Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("http %d", resp.StatusCode)
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(b)) > limit {
		return nil, errors.New("file too large: " + name)
	}
	return b, nil
}

func sum(b []byte) string { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }

func isPackFile(n string) bool {
	for _, p := range packFiles {
		if p == n {
			return true
		}
	}
	return false
}

func (u *Updater) install(raw []byte, m *manifest, rawManifest []byte) error {
	if sum(raw) != m.Zip.SHA256 {
		return errors.New("pack checksum mismatch")
	}
	tmp := u.cache + ".new"
	_ = os.RemoveAll(tmp)
	if err := os.MkdirAll(tmp, 0o755); err != nil {
		return err
	}
	fail := func(err error) error { _ = os.RemoveAll(tmp); return err }
	zr, err := zip.NewReader(bytes.NewReader(raw), int64(len(raw)))
	if err != nil {
		return fail(err)
	}
	byName := map[string]*zip.File{}
	for _, f := range zr.File {
		if !isPackFile(f.Name) {
			return fail(errors.New("unexpected file in pack: " + f.Name))
		}
		byName[f.Name] = f
	}
	for name, meta := range m.Files {
		f := byName[name]
		if f == nil || !isPackFile(name) || f.UncompressedSize64 > maxFile {
			return fail(errors.New("bad file " + name))
		}
		rc, err := f.Open()
		if err != nil {
			return fail(err)
		}
		b, err := io.ReadAll(io.LimitReader(rc, maxFile+1))
		rc.Close()
		if err != nil || len(b) > maxFile {
			return fail(errors.New("bad file " + name))
		}
		if sum(b) != meta.SHA256 {
			return fail(errors.New("checksum mismatch " + name))
		}
		if err := os.WriteFile(filepath.Join(tmp, name), b, 0o644); err != nil {
			return fail(err)
		}
	}
	var prev map[string]int
	if own := readManifest(u.bundled); own != nil {
		prev = own.Counts
	}
	if errs := ValidatePack(tmp, prev); len(errs) > 0 {
		return fail(errors.New(strings.Join(errs[:min(3, len(errs))], "; ")))
	}
	if err := os.WriteFile(filepath.Join(tmp, "manifest.json"), rawManifest, 0o644); err != nil {
		return fail(err)
	}
	old := u.cache + ".old"
	_ = os.RemoveAll(old)
	if _, err := os.Stat(u.cache); err == nil {
		if err := os.Rename(u.cache, old); err != nil {
			return fail(err)
		}
	}
	if err := os.Rename(tmp, u.cache); err != nil {
		return fail(err)
	}
	_ = os.RemoveAll(old)
	return nil
}

// Check is one pass: compare versions, download and install if newer. Never panics.
func (u *Updater) Check() bool { fresh, _ := u.check(); return fresh }

// check returns whether new data was installed and whether the source answered properly.
func (u *Updater) check() (fresh, ok bool) {
	defer func() { _ = recover() }()
	raw, err := u.fetch("manifest.json", 1<<20)
	var m manifest
	if err == nil {
		err = json.Unmarshal(raw, &m)
	}
	if err == nil && m.Schema != dataSchema {
		return false, true // made for another version of the program
	}
	if err == nil {
		if e := u.syncIcons(m.Icons); e != nil {
			log.Printf("icons not updated: %v", e)
		}
		have := vkey(readManifest(u.bundled))
		if c := vkey(readManifest(os.DirFS(u.cache))); vless(have, c) {
			have = c
		}
		if !vless(have, vkey(&m)) {
			return false, true
		}
		var z []byte
		if z, err = u.fetch(m.Zip.Name, maxZip); err == nil {
			err = u.install(z, &m, raw)
		}
	}
	if err != nil {
		log.Printf("data not updated (%v), using the stored pack", err)
		return false, false
	}
	u.Pick()
	log.Printf("data updated to %s", m.Version)
	if u.OnChange != nil {
		u.OnChange()
	}
	return true, true
}

// Start refreshes the pack in the background, again and again while the program runs.
func (u *Updater) Start(ctx context.Context) {
	go repeat(ctx, func() bool { _, ok := u.check(); return ok })
}
