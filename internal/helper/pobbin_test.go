package helper

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"
)

func TestParsePobbinURL(t *testing.T) {
	ok := map[string]string{
		"https://pobb.in/aUN3tW89p-c6":   "aUN3tW89p-c6",
		" https://pobb.in/aUN3tW89p-c6/ ": "aUN3tW89p-c6",
	}
	for in, id := range ok {
		got, canon, err := ParsePobbinURL(in)
		if err != nil || got != id || canon != "https://pobb.in/"+id {
			t.Errorf("%q: %v %v %v", in, got, canon, err)
		}
	}
	bad := []string{
		"", "pobb.in/abcd1234", "http://pobb.in/abcd1234", "https://evil.com/abcd1234",
		"https://pobb.in.evil.com/abcd1234", "https://pobb.in@evil.com/abcd1234", "https://user@pobb.in/abcd1234",
		"https://pobb.in:8443/abcd1234", "https://pobb.in/", "https://pobb.in/abcd1234/raw", "https://pobb.in/raw",
		"https://pobb.in/api/x", "https://pobb.in/login", "https://pobb.in/abcd1234/json", "https://www.pobb.in/abcd1234",
		"https://mobalytics.gg/poe-2/builds/x",
	}
	for _, in := range bad {
		if _, _, err := ParsePobbinURL(in); err == nil {
			t.Errorf("accepted %q", in)
		}
	}
}

var code = "eNr" + strings.Repeat("AbC_-1", 40)

func page(body string) string {
	return `<html><head><title data-xx="1">Level 75 Test &amp; Co [PoE 2]</title></head><body>` + body + `</body></html>`
}

func TestExtract(t *testing.T) {
	p := page(`<textarea class="x" aria-label="Path of Building buildcode" readonly="">` + code[:60] + "\n" + code[60:] + `</textarea>`)
	c, title, ok := ExtractPobbin(p)
	if !ok || c != code || title != "Level 75 Test & Co [PoE 2]" {
		t.Fatalf("%v %q %q", ok, c, title)
	}
	if c, _, ok := ExtractPobbin(page("<p>" + code + "</p>")); !ok || c != code { // fallback
		t.Error("fallback")
	}
	for _, bad := range []string{page("<p>nothing</p>"), page(`<textarea aria-label="Path of Building buildcode">short</textarea>`)} {
		if _, _, ok := ExtractPobbin(bad); ok {
			t.Error("accepted junk")
		}
	}
}

func fetch(t *testing.T, h http.HandlerFunc) (*PobbinResult, error, *int32) {
	var n int32
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&n, 1)
		if !strings.Contains(r.UserAgent(), "poe-leveling-companion/") || r.URL.Path != "/abcd1234" {
			t.Errorf("ua %q path %q", r.UserAgent(), r.URL.Path)
		}
		h(w, r)
	}))
	defer ts.Close()
	p := &Pobbin{CacheDir: t.TempDir(), Base: ts.URL}
	res, err := p.Fetch(context.Background(), "https://pobb.in/abcd1234")
	if err == nil { // second call comes from the disk cache
		again, e2 := p.Fetch(context.Background(), "https://pobb.in/abcd1234")
		if e2 != nil || !again.Cached || again.Code != res.Code {
			t.Errorf("cache: %+v %v", again, e2)
		}
	}
	return res, err, &n
}

func TestFetch(t *testing.T) {
	res, err, n := fetch(t, func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(page(`<textarea aria-label="Path of Building buildcode">` + code + `</textarea>`)))
	})
	if err != nil || res.Code != code || *n != 1 {
		t.Fatalf("%v %+v requests=%d", err, res, *n)
	}
	cases := map[string]func(http.ResponseWriter, *http.Request){
		"refused":   func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(403) },
		"ratelimit": func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(429) },
		"notfound":  func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(404) },
		"nocode":    func(w http.ResponseWriter, r *http.Request) { _, _ = w.Write([]byte(page("hi"))) },
		"refused2":  func(w http.ResponseWriter, r *http.Request) { _, _ = w.Write([]byte(page("Just a moment..."))) },
		"toolarge":  func(w http.ResponseWriter, r *http.Request) { _, _ = w.Write([]byte(strings.Repeat("x", pobbinMax+10))) },
		"refused3":  func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, "https://evil.example/x", 302) },
	}
	for want, h := range cases {
		_, err, n := fetch(t, h)
		var le *LinkError
		if !errors.As(err, &le) || le.Code != strings.TrimRight(want, "23") || *n != 1 {
			t.Errorf("%s: %v requests=%d", want, err, *n)
		}
	}
}

func TestFetchBadLinkNoRequest(t *testing.T) {
	p := &Pobbin{CacheDir: t.TempDir(), Base: "http://127.0.0.1:1"}
	if _, err := p.Fetch(context.Background(), "https://pobb.in/x/raw"); err == nil {
		t.Fatal("accepted")
	}
	_ = os.Remove(p.CacheDir)
}
