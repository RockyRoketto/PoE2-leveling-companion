package helper

import (
	"fmt"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// IssueURL is the only address the program ever opens for a report.
const IssueURL = "https://github.com/RockyRoketto/PoE2-leveling-companion/issues/new"

const (
	// the encoded link stays well under what GitHub accepts, sign-in redirect included
	maxIssueURL = 5000
	reportFile  = "poe2-report.txt"
)

var (
	reCode        = regexp.MustCompile(`^[A-Za-z0-9_]{1,64}$`)
	reVersionText = regexp.MustCompile(`^[0-9.]{1,32}$`)
)

// ReportReq is what only the page knows.
type ReportReq struct {
	Note   string   `json:"note"`
	Lang   string   `json:"lang"`
	Kind   string   `json:"kind"`
	Errors []string `json:"errors"`
	Names  []string `json:"names"` // characters the page remembers, only to hide them
}

// Report is the built text and the link that carries it (or its short part).
type Report struct {
	Title string `json:"title"`
	Text  string `json:"text"`
	URL   string `json:"url"`
	Long  bool   `json:"long"`
}

func clip(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

func areaCode(s string) string {
	if reCode.MatchString(s) {
		return s
	}
	return "-"
}

// tailLines returns the last lines of a file without reading all of it.
func tailLines(path string) []string {
	f, err := os.Open(path)
	if err != nil {
		return nil
	}
	defer f.Close()
	const max = 64 << 10
	st, err := f.Stat()
	if err != nil {
		return nil
	}
	cut := st.Size() > max
	if cut {
		if _, err := f.Seek(-max, io.SeekEnd); err != nil {
			return nil
		}
	}
	b, _ := io.ReadAll(f)
	lines := decodeLines(b)
	if cut && len(lines) > 0 {
		lines = lines[1:]
	}
	return lines
}

// lastUnique cleans lines and keeps the newest n different ones, in their order.
func lastUnique(lines []string, n int, clean func(string) string) []string {
	seen, out := map[string]bool{}, []string{}
	for i := len(lines) - 1; i >= 0 && len(out) < n; i-- {
		s := clean(lines[i])
		key := reDigits.ReplaceAllString(s, "#")
		if s != "" && !seen[key] {
			seen[key] = true
			out = append([]string{s}, out...)
		}
	}
	return out
}

func section(b *strings.Builder, head string, lines []string) {
	if len(lines) > 0 {
		b.WriteString("\n### " + head + "\n```\n" + strings.ReplaceAll(strings.Join(lines, "\n"), "```", "'''") + "\n```\n")
	}
}

// BuildReport collects and cleans. dir holds learn.log and learn_mods.log.
func (h *Hub) BuildReport(dir, dataVersion string, req ReportReq) Report {
	h.mu.Lock()
	names := append([]string{}, req.Names...)
	for n := range h.chars {
		names = append(names, n)
	}
	for n := range h.names {
		names = append(names, n)
	}
	if h.st.Name != nil {
		names = append(names, *h.st.Name)
	}
	area, level := "", 0
	if h.st.AreaID != nil {
		area = *h.st.AreaID
	}
	if h.st.AreaLevel != nil {
		level = *h.st.AreaLevel
	}
	recent := append([]string{}, h.recent...)
	maps := []string{}
	for _, m := range h.st.Maps {
		maps = append(maps, fmt.Sprintf("%s (%d)", areaCode(m.ID), m.Level))
	}
	h.mu.Unlock()

	s := NewScrubber(names)
	lang := "en"
	if req.Lang == "ru" {
		lang = "ru"
	}
	if !reVersionText.MatchString(dataVersion) {
		dataVersion = "-"
	}
	head := fmt.Sprintf("PoE 2 Leveling Companion report\nApp: %s\nData: %s\nLanguage: %s\nArea: %s, %s, level %d\n",
		Version, dataVersion, lang, areaCode(area), areaCode(req.Kind), level)

	note := clip(strings.TrimSpace(s.Text(req.Note)), 2000)
	errs := req.Errors
	if len(errs) > 10 {
		errs = errs[len(errs)-10:]
	}
	var failed strings.Builder
	section(&failed, "Page errors", lastUnique(errs, 10, func(x string) string {
		return clip(strings.Join(strings.Fields(s.Text(x)), " "), 300)
	}))
	// the order of importance: what the short link keeps first
	main := []string{failed.String()}
	for _, x := range h.Found.blocks(s) {
		main = append(main, x.body)
	}

	var rest strings.Builder
	section(&rest, "Recent areas", recent)
	section(&rest, "Recent maps", maps)
	var logs, mods []string
	if dir != "" {
		logs, mods = tailLines(filepath.Join(dir, "learn.log")), tailLines(filepath.Join(dir, "learn_mods.log"))
	}
	section(&rest, "Unrecognised log lines", lastUnique(logs, 60, s.LogLine))
	section(&rest, "Unrecognised item lines", lastUnique(mods, 40, func(x string) string {
		x = strings.TrimSpace(x)
		if rePrivate.MatchString(x) { // player's own text
			return ""
		}
		return clip(s.Text(x), 200)
	}))

	what := func(n int) string {
		if n == 0 {
			return ""
		}
		return "\n### What happened\n" + clip(note, n) + "\n"
	}
	r := Report{Title: fmt.Sprintf("Report %s: %s", Version, areaCode(area)),
		Text: head + what(len([]rune(note))) + strings.Join(main, "") + rest.String()}
	r.URL = issueLink(r.Title, r.Text)
	if len(r.URL) <= maxIssueURL {
		return r
	}
	r.Long = true
	short := head + "\nFull report: attach " + reportFile + "\n"
	fits := func(x string) bool { return len(issueLink(r.Title, x)) <= maxIssueURL }
	n := len([]rune(note))
	for n > 0 && !fits(short+what(n)) {
		n = n * 3 / 4
	}
	short += what(n)
	for _, x := range main {
		if fits(short + x) {
			short += x
		}
	}
	r.URL = issueLink(r.Title, short)
	return r
}

func issueLink(title, body string) string {
	return IssueURL + "?" + url.Values{"title": {title}, "body": {body}}.Encode()
}
