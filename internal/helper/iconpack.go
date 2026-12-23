package helper

import (
	"archive/zip"
	"bytes"
	"errors"
	"io"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"regexp"
)

// Icons that appeared after this build: one zip next to the data pack, taken only when something is missing.

const (
	maxIcon     = 1 << 20
	maxIcons    = 5000
	iconPackMax = 40 << 20
)

var reIcon = regexp.MustCompile(`^[a-z0-9_-]{1,120}\.webp$`)

type iconPack struct {
	Name   string   `json:"name"`
	SHA256 string   `json:"sha256"`
	Files  []string `json:"files"`
}

func (u *Updater) iconDir() string { return filepath.Join(filepath.Dir(u.cache), "icons") }

// Icon returns a bundled icon, else a downloaded one. name is "<file>.webp".
func (u *Updater) Icon(name string) ([]byte, error) {
	if b, err := fs.ReadFile(u.bundled, "icons/"+name); err == nil {
		return b, nil
	}
	if !reIcon.MatchString(name) {
		return nil, fs.ErrNotExist
	}
	return os.ReadFile(filepath.Join(u.iconDir(), name))
}

func (u *Updater) missingIcons(p *iconPack) map[string]bool {
	out := map[string]bool{}
	for i, n := range p.Files {
		if i >= maxIcons {
			break
		}
		if !reIcon.MatchString(n) {
			continue
		}
		if _, err := fs.Stat(u.bundled, "icons/"+n); err == nil {
			continue
		}
		if !isFile(filepath.Join(u.iconDir(), n)) {
			out[n] = true
		}
	}
	return out
}

// syncIcons downloads the icon pack if this build and the cache lack something from it.
func (u *Updater) syncIcons(p *iconPack) error {
	if p == nil {
		return nil
	}
	need := u.missingIcons(p)
	if len(need) == 0 {
		return nil
	}
	raw, err := u.fetch(p.Name, iconPackMax)
	if err != nil {
		return err
	}
	if sum(raw) != p.SHA256 {
		return errors.New("icon pack checksum mismatch")
	}
	zr, err := zip.NewReader(bytes.NewReader(raw), int64(len(raw)))
	if err != nil {
		return err
	}
	if err := os.MkdirAll(u.iconDir(), 0o755); err != nil {
		return err
	}
	n := 0
	for _, f := range zr.File {
		if !need[f.Name] || f.UncompressedSize64 > maxIcon {
			continue
		}
		rc, err := f.Open()
		if err != nil {
			return err
		}
		b, err := io.ReadAll(io.LimitReader(rc, maxIcon+1))
		rc.Close()
		if err != nil {
			return err
		}
		if len(b) > maxIcon || !isWebp(b) {
			continue
		}
		dst := filepath.Join(u.iconDir(), f.Name)
		if err := os.WriteFile(dst+".new", b, 0o644); err != nil {
			return err
		}
		if err := os.Rename(dst+".new", dst); err != nil {
			return err
		}
		n++
	}
	log.Printf("icons added: %d", n)
	return nil
}

func isWebp(b []byte) bool {
	return len(b) > 12 && string(b[:4]) == "RIFF" && string(b[8:12]) == "WEBP"
}
