package helper

// Import by link, pobb.in only. One GET of the build page per link the user pasted, cached on disk.
// Never requested: /raw, /json, /xml, /api, /pob, /login (closed by the site's robots.txt).

import (
	"context"
	"errors"
	"html"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// Version is shown in the UI and sent in the User-Agent; the release build sets it from the tag.
// A local build stays "dev" and never replaces itself.
var Version = "dev"

const (
	RepoURL     = "https://github.com/RockyRoketto/PoE2-leveling-companion"
	pobbinHost  = "pobb.in"
	pobbinMax   = 1 << 20 // response size limit, bytes
	pobbinTime  = 10 * time.Second
	pobbinCodeM = 2 << 20 // longest accepted code
)

var (
	rePobbinID    = regexp.MustCompile(`^[A-Za-z0-9_-]{4,40}$`)
	reTextarea    = regexp.MustCompile(`(?is)<textarea[^>]*aria-label="Path of Building buildcode"[^>]*>(.*?)</textarea>`)
	reCodeFallbck = regexp.MustCompile(`eNr[A-Za-z0-9_+/=-]{200,}`)
	reTitle       = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
	reChallenge   = regexp.MustCompile(`(?i)just a moment|cf-chl|challenge-platform|attention required`)
)

// LinkError carries a short code the UI turns into text.
type LinkError struct{ Code string }

func (e *LinkError) Error() string { return e.Code }

func linkErr(c string) error { return &LinkError{c} }

// PobbinResult is what the UI gets: the code and where it came from.
type PobbinResult struct {
	Code   string `json:"code"`
	URL    string `json:"url"`
	ID     string `json:"id"`
	Title  string `json:"title,omitempty"`
	Cached bool   `json:"cached,omitempty"`
}

// ParsePobbinURL accepts only https://pobb.in/<id> (optional trailing slash, no query-less tricks).
func ParsePobbinURL(raw string) (id, canonical string, err error) {
	raw = strings.TrimSpace(raw)
	u, e := url.Parse(raw)
	if e != nil || u.Scheme != "https" || u.Host != pobbinHost || u.User != nil || u.Port() != "" {
		return "", "", linkErr("badlink")
	}
	p := strings.TrimSuffix(u.EscapedPath(), "/")
	id = strings.TrimPrefix(p, "/")
	if p == id || !rePobbinID.MatchString(id) { // also rejects /raw, /a/b, /api/x
		return "", "", linkErr("badlink")
	}
	switch strings.ToLower(id) {
	case "raw", "json", "xml", "api", "pob", "login", "oauth2":
		return "", "", linkErr("badlink")
	}
	return id, "https://" + pobbinHost + "/" + id, nil
}

// ExtractPobbin pulls the PoB code and the page title out of a build page.
func ExtractPobbin(page string) (code, title string, ok bool) {
	if m := reTextarea.FindStringSubmatch(page); m != nil {
		code = m[1]
	} else {
		code = reCodeFallbck.FindString(page)
	}
	code = strings.Join(strings.Fields(html.UnescapeString(code)), "")
	if len(code) < 50 || len(code) > pobbinCodeM || !strings.HasPrefix(code, "eN") {
		return "", "", false
	}
	if m := reTitle.FindStringSubmatch(page); m != nil {
		title = strings.TrimSpace(html.UnescapeString(m[1]))
		if r := []rune(title); len(r) > 120 {
			title = string(r[:120])
		}
	}
	return code, title, true
}

// Pobbin downloads and caches build pages.
type Pobbin struct {
	CacheDir string
	Base     string // test hook: replaces https://pobb.in
	Client   *http.Client
}

func NewPobbin(dir string) *Pobbin { return &Pobbin{CacheDir: dir} }

func (p *Pobbin) client() *http.Client {
	if p.Client != nil {
		return p.Client
	}
	return &http.Client{
		Timeout: pobbinTime,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if req.URL.Scheme != "https" || req.URL.Host != pobbinHost || len(via) > 2 {
				return http.ErrUseLastResponse // other host: stop, treated as a refusal
			}
			return nil
		},
	}
}

func (p *Pobbin) cachePath(id string) string { return filepath.Join(p.CacheDir, id+".txt") }

// Fetch resolves a pasted link to a PoB code. Exactly one request, no retries.
func (p *Pobbin) Fetch(ctx context.Context, raw string) (*PobbinResult, error) {
	id, canon, err := ParsePobbinURL(raw)
	if err != nil {
		return nil, err
	}
	if b, e := os.ReadFile(p.cachePath(id)); e == nil {
		if title, code, ok := strings.Cut(string(b), "\n"); ok && strings.HasPrefix(code, "eN") {
			return &PobbinResult{Code: code, URL: canon, ID: id, Title: title, Cached: true}, nil
		}
	}
	target := canon
	if p.Base != "" {
		target = p.Base + "/" + id
	}
	ctx, cancel := context.WithTimeout(ctx, pobbinTime)
	defer cancel()
	req, _ := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	req.Header.Set("User-Agent", "poe-leveling-companion/"+Version+" (+"+RepoURL+")")
	req.Header.Set("Accept", "text/html")
	resp, err := p.client().Do(req)
	if err != nil {
		if errors.Is(err, context.DeadlineExceeded) {
			return nil, linkErr("timeout")
		}
		return nil, linkErr("network")
	}
	defer resp.Body.Close()
	switch {
	case resp.StatusCode == http.StatusNotFound:
		return nil, linkErr("notfound")
	case resp.StatusCode == http.StatusTooManyRequests:
		return nil, linkErr("ratelimit")
	case resp.StatusCode >= 300 && resp.StatusCode < 400, resp.StatusCode == 401, resp.StatusCode == 403, resp.StatusCode == 503:
		return nil, linkErr("refused")
	case resp.StatusCode != http.StatusOK:
		return nil, linkErr("network")
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, pobbinMax+1))
	if err != nil {
		return nil, linkErr("network")
	}
	if len(body) > pobbinMax {
		return nil, linkErr("toolarge")
	}
	page := string(body)
	code, title, ok := ExtractPobbin(page)
	if !ok {
		if reChallenge.MatchString(page) {
			return nil, linkErr("refused")
		}
		return nil, linkErr("nocode")
	}
	if os.MkdirAll(p.CacheDir, 0o755) == nil {
		_ = os.WriteFile(p.cachePath(id), []byte(title+"\n"+code), 0o644) // only the code and title, not the page
	}
	return &PobbinResult{Code: code, URL: canon, ID: id, Title: title}, nil
}
