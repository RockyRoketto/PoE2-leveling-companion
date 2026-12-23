package helper

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"testing/fstest"
)

var webp = []byte("RIFF\x00\x00\x00\x00WEBPVP8 ")

func iconZip(t *testing.T, files map[string][]byte) []byte {
	t.Helper()
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	for n, b := range files {
		w, err := z.Create(n)
		if err != nil {
			t.Fatal(err)
		}
		_, _ = w.Write(b)
	}
	_ = z.Close()
	return buf.Bytes()
}

// iconServer serves a manifest of the bundled version, so only icons can change.
func iconServer(t *testing.T, raw []byte, sha string, files []string) (*Updater, *int) {
	t.Helper()
	hits := 0
	man, _ := json.Marshal(map[string]any{"version": "2026.01.01", "schema": dataSchema,
		"icons": iconPack{Name: "icons-extra.zip", SHA256: sha, Files: files}})
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/manifest.json":
			_, _ = w.Write(man)
		case "/icons-extra.zip":
			hits++
			_, _ = w.Write(raw)
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)
	t.Setenv("POE2_DATA_URL", srv.URL+"/")
	bundled := fstest.MapFS{"icons/old.webp": {Data: webp},
		"manifest.json": {Data: []byte(`{"version":"2026.01.01","schema":2}`)}}
	return NewUpdater(bundled, filepath.Join(t.TempDir(), "data")), &hits
}

func TestIconsAreAddedOnce(t *testing.T) {
	raw := iconZip(t, map[string][]byte{"new.webp": webp, "bad.webp": []byte("<html>not an icon"), "../evil.webp": webp, "old.webp": []byte("RIFF....WEBPother")})
	u, hits := iconServer(t, raw, sum(raw), []string{"new.webp", "old.webp", "../evil.webp"})
	u.Check()
	u.Check()
	if *hits != 1 {
		t.Fatalf("downloads: %d", *hits)
	}
	if b, err := u.Icon("new.webp"); err != nil || !bytes.Equal(b, webp) {
		t.Fatal("new icon is not served", err)
	}
	if b, _ := u.Icon("old.webp"); !bytes.Equal(b, webp) {
		t.Fatal("bundled icon replaced")
	}
	if _, err := os.Stat(filepath.Join(filepath.Dir(u.iconDir()), "evil.webp")); err == nil {
		t.Fatal("file written outside the folder")
	}
	if _, err := u.Icon("../data/manifest.json"); err == nil {
		t.Fatal("path escape")
	}
}

func TestIconPackWithWrongSumIsRejected(t *testing.T) {
	raw := iconZip(t, map[string][]byte{"new.webp": webp})
	u, _ := iconServer(t, raw, sum([]byte("other")), []string{"new.webp"})
	u.Check()
	if _, err := u.Icon("new.webp"); err == nil {
		t.Fatal("icon from a broken pack")
	}
}

func TestNoNetworkKeepsBundledData(t *testing.T) {
	t.Setenv("POE2_DATA_URL", "http://127.0.0.1:1/")
	u := NewUpdater(fstest.MapFS{"icons/old.webp": {Data: webp}, "manifest.json": {Data: []byte(`{"version":"2026.01.01","schema":2,"date":"2026-01-01"}`)}},
		filepath.Join(t.TempDir(), "data"))
	if u.Check() || u.Info()["source"] != "bundled" {
		t.Fatal("update without network")
	}
	if _, err := u.Icon("old.webp"); err != nil {
		t.Fatal(err)
	}
}
