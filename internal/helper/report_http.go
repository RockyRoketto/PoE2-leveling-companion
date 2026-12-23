package helper

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

const maxReportReq = 64 << 10

// open hands the link to the browser, only if it leads to the issue form of this project.
func (s *Server) open(link string) error {
	if !strings.HasPrefix(link, IssueURL+"?") || s.OpenURL == nil {
		return errors.New("refused")
	}
	return s.OpenURL(link)
}

// postReport: /report builds and returns the text; /report/open and /report/save
// act on that last built one and take nothing from the request.
func (s *Server) postReport(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/report/item" { // an item the page did not fully understand
		var in struct {
			Text string `json:"text"`
		}
		if json.NewDecoder(io.LimitReader(r.Body, 4*maxReportReq)).Decode(&in) != nil {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		s.Hub.Found.Item(in.Text, false)
		w.WriteHeader(http.StatusNoContent)
		return
	}
	s.reportMu.Lock()
	defer s.reportMu.Unlock()
	switch r.URL.Path {
	case "/report":
		var in ReportReq
		if json.NewDecoder(io.LimitReader(r.Body, maxReportReq)).Decode(&in) != nil {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		version := ""
		if s.Updater != nil {
			version, _ = s.Updater.Info()["version"].(string)
		}
		rep := s.Hub.BuildReport(s.Dir, version, in)
		s.report = &rep
		b, _ := json.Marshal(rep)
		send(w, b, "application/json; charset=utf-8", "no-store")
		return
	case "/report/open", "/report/save":
	default:
		http.NotFound(w, r)
		return
	}
	if s.report == nil {
		http.Error(w, "no report", http.StatusConflict)
		return
	}
	var err error
	if r.URL.Path == "/report/open" {
		err = s.open(s.report.URL)
	} else {
		err = s.save(s.report.Text)
	}
	if err != nil {
		http.Error(w, "failed", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) save(text string) error {
	if s.Dir == "" {
		return errors.New("no folder")
	}
	if err := os.MkdirAll(s.Dir, 0o755); err != nil {
		return err
	}
	p := filepath.Join(s.Dir, reportFile)
	// with a BOM and CRLF any editor shows Cyrillic lines right
	if err := os.WriteFile(p, []byte("\ufeff"+strings.ReplaceAll(text, "\n", "\r\n")), 0o644); err != nil {
		return err
	}
	if s.Reveal != nil {
		return s.Reveal(p)
	}
	return nil
}
