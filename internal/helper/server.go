package helper

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"path"
	"regexp"
	"strings"
	"sync"
	"time"
)

var (
	reData  = regexp.MustCompile(`^/data/(?:icons/)?[A-Za-z0-9_-]+\.(?:webp|json)$`)
	reAsset = regexp.MustCompile(`^/app/src/(?:[a-z0-9_-]+/)*[a-z0-9_-]+\.(?:js|css|json)$`)
)

var assetTypes = map[string]string{
	".js":   "text/javascript; charset=utf-8",
	".css":  "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
}

// Server serves the page, the data packs and the event stream on 127.0.0.1 only.
type Server struct {
	Hub     *Hub
	Learner *Learner
	Updater *Updater
	AppUpd  *AppUpdater
	App     fs.FS // root holds index.html and src/
	Data    fs.FS // bundled data: icons, manifest, packs
	Builds  []fs.FS
	Pobbin  *Pobbin
	Port    int
	Dir     string // the user's folder: learn logs and the saved report
	// stubbed in tests
	OpenURL func(string) error
	Reveal  func(string) error

	reportMu sync.Mutex
	report   *Report // the last one shown to the player: only it can be sent or saved
}

func (s *Server) hostOK(r *http.Request) bool {
	h := r.Host
	if i := strings.LastIndex(h, ":"); i >= 0 {
		h = h[:i]
	}
	return h == "127.0.0.1" || h == "localhost"
}

func send(w http.ResponseWriter, body []byte, ctype, cache string) {
	h := w.Header()
	h.Set("Content-Type", ctype)
	h.Set("Cache-Control", cache)
	h.Set("Content-Length", fmt.Sprint(len(body)))
	_, _ = w.Write(body)
}

func sendFile(w http.ResponseWriter, fsys fs.FS, name, ctype, cache string) {
	b, err := fs.ReadFile(fsys, name)
	if err != nil {
		http.NotFound(w, nil)
		return
	}
	send(w, b, ctype, cache)
}

func (s *Server) Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.hostOK(r) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		if r.Method == http.MethodPost {
			s.post(w, r)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		s.get(w, r)
	})
}

func (s *Server) post(w http.ResponseWriter, r *http.Request) {
	o := r.Header.Get("Origin")
	if o != fmt.Sprintf("http://127.0.0.1:%d", s.Port) && o != fmt.Sprintf("http://localhost:%d", s.Port) {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	if r.URL.Path == "/import-link" {
		s.importLink(w, r)
		return
	}
	if r.URL.Path == "/char" {
		var in PickReq
		if json.NewDecoder(io.LimitReader(r.Body, 16384)).Decode(&in) != nil || !s.Hub.Pick(in) {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/report") {
		s.postReport(w, r)
		return
	}
	if r.URL.Path != "/learn" {
		http.NotFound(w, r)
		return
	}
	if r.ContentLength > 8192 {
		http.Error(w, "too large", http.StatusRequestEntityTooLarge)
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, 8193))
	var data struct {
		Lines []any `json:"lines"`
	}
	if err != nil || len(body) > 8192 || json.Unmarshal(body, &data) != nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	for i, l := range data.Lines {
		if i >= 40 {
			break
		}
		line := fmt.Sprint(l)
		if r := []rune(line); len(r) > 200 {
			line = string(r[:200])
		}
		s.Learner.LearnMod(line)
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) get(w http.ResponseWriter, r *http.Request) {
	p := r.URL.Path
	switch {
	case p == "/" || p == "/index.html":
		sendFile(w, s.App, "index.html", "text/html; charset=utf-8", "no-cache")
	case p == "/favicon.ico":
		sendFile(w, s.App, "favicon.ico", "image/x-icon", "max-age=604800")
	case reAsset.MatchString(p):
		sendFile(w, s.App, strings.TrimPrefix(p, "/app/"), assetTypes[path.Ext(p)], "no-cache")
	case reData.MatchString(p):
		name := strings.TrimPrefix(p, "/data/")
		if strings.HasSuffix(name, ".json") {
			src := s.Data
			if name != "manifest.json" {
				src = s.Updater.DataFiles(name)
			}
			sendFile(w, src, name, "application/json; charset=utf-8", "no-cache")
		} else {
			s.icon(w, r, strings.TrimPrefix(name, "icons/"))
		}
	case p == "/data-info":
		info := s.Updater.Info()
		info["update"] = s.AppUpd.Ready()
		b, _ := json.Marshal(info)
		send(w, b, "application/json", "no-cache")
	case p == "/builds":
		b, _ := json.Marshal(LoadBuilds(s.Builds...))
		send(w, b, "application/json; charset=utf-8", "no-cache")
	case p == "/events":
		s.events(w, r)
	default:
		http.NotFound(w, r)
	}
}

func (s *Server) icon(w http.ResponseWriter, r *http.Request, name string) {
	b, err := s.Updater.Icon(name)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	send(w, b, "image/webp", "max-age=604800")
}

func (s *Server) events(w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "no streaming", http.StatusInternalServerError)
		return
	}
	h := w.Header()
	h.Set("Content-Type", "text/event-stream")
	h.Set("Cache-Control", "no-cache")
	h.Set("Connection", "keep-alive")
	w.WriteHeader(http.StatusOK)
	ch, done := s.Hub.Subscribe()
	defer done()
	s.AppUpd.Healthy() // the page has loaded and connected: this version works
	tick := time.NewTicker(15 * time.Second)
	defer tick.Stop()
	for {
		var msg string
		select {
		case msg = <-ch:
		case <-tick.C:
			msg = ": ping\n\n"
		case <-r.Context().Done():
			return
		}
		if _, err := io.WriteString(w, msg); err != nil {
			return
		}
		fl.Flush()
	}
}

// importLink: {"url": "https://pobb.in/<id>"} -> {code,url,id,title} or {error: code}.
func (s *Server) importLink(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(io.LimitReader(r.Body, 2049))
	var in struct {
		URL string `json:"url"`
	}
	if err != nil || len(body) > 2048 || json.Unmarshal(body, &in) != nil || s.Pobbin == nil {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	res, err := s.Pobbin.Fetch(r.Context(), in.URL)
	var out any = res
	if err != nil {
		code := "network"
		var le *LinkError
		if errors.As(err, &le) {
			code = le.Code
		}
		out = map[string]string{"error": code}
	}
	b, _ := json.Marshal(out)
	send(w, b, "application/json; charset=utf-8", "no-store")
}
