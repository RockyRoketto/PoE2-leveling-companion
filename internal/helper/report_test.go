package helper

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const pre = "2026/01/01 10:00:00 100 3ef [INFO Client 10] "

func TestScrubText(t *testing.T) {
	t.Setenv("USERNAME", "Ivan Petrov")
	s := NewScrubber([]string{"Ferret_Run", "Лучница"})
	got := s.Text(`ferret_run и ЛУЧНИЦА, ivan; D:\Games\Ivan Petrov\x y\a.txt` + "\n" +
		`mail a.b@example.com, https://example.org/q?a=1 pobb.in/abc 192.168.0.5:80 fe80::1ff:fe23 \\srv\share /home/bob/x`)
	for _, bad := range []string{"ferret", "Ferret", "ЛУЧНИЦА", "ivan", "Petrov", "Users", "example", "pobb", "192.168", "fe80", "srv", "bob"} {
		if strings.Contains(got, bad) {
			t.Errorf("%q left in %q", bad, got)
		}
	}
	if got := s.Text("at http://127.0.0.1:8765/app/src/ui/bar.js:12:5"); got != "at app/src/ui/bar.js:12:5" {
		t.Error(got)
	}
}

func TestScrubLogLine(t *testing.T) {
	s := NewScrubber([]string{"Ferret"})
	for in, want := range map[string]string{
		": Ferret has joined the area.":        "<name> has joined the area.",
		": Zorro has left the area.":           "… has left the area.",
		": vasya_2 has been slain.":            "… has been slain.",
		": Вася покинул область.":              "… покинул область.",
		": Вы получили очко от Zorro.":         "Вы получили очко от ….",
		": You have received a skill point.":   "You have received a skill point.",
		": AFK mode is now ON.":                "",
		": Zorro has invited you to a party.":  "",
		": Игрок хочет предложить обмен.":      "",
		": Zorro says \"hi\"":                  "",
		": Zorro":                              "",
		"#Zorro: гильдия на уровне":            "",
		"$Zorro: куплю уровень":                "",
		"@From Zorro: уровень?":                "",
		"Вася: я уже достиг 5 уровня":          "",
		"Zorro: lol [INFO Client 1] : secret.": "",
	} {
		if got := s.LogLine(pre + in); got != want {
			t.Errorf("%q: got %q, want %q", in, got, want)
		}
	}
}

func testReport(t *testing.T, logLines []string, req ReportReq) (Report, *Hub, string) {
	dir := t.TempDir()
	h := NewHub()
	h.ProcessLines([]string{
		pre + ": Ferret (Ranger) is now level 2",
		pre + ": Stranger (Witch) is now level 9",
		pre + `Generating level 65 area "MapCrypt" with seed 5`,
	}, true, nil)
	_ = os.WriteFile(filepath.Join(dir, "learn.log"), []byte(strings.Join(logLines, "\n")+"\n"), 0o644)
	_ = os.WriteFile(filepath.Join(dir, "learn_mods.log"), []byte("12% strange\nNote: ~price Ferret\n"), 0o644)
	return h.BuildReport(dir, "2026.1.2", req), h, dir
}

func TestReportContent(t *testing.T) {
	r, _, _ := testReport(t, []string{pre + ": Ferret has joined the area.", pre + "#Stranger: уровень"},
		ReportReq{Note: "Stranger broke it", Lang: "ru", Kind: "map", Names: []string{"Oldchar"},
			Errors: []string{`TypeError at D:\Games\x\a.js Oldchar`}})
	for _, want := range []string{"Data: 2026.1.2", "Language: ru", "Area: MapCrypt, map, level 65", "MapCrypt (65)", "<name> broke it", "<path>", "12% strange"} {
		if !strings.Contains(r.Text, want) {
			t.Errorf("no %q in\n%s", want, r.Text)
		}
	}
	for _, bad := range []string{"Ferret", "Stranger", "Oldchar", "price", "Users"} {
		if strings.Contains(r.Text, bad) {
			t.Errorf("%q left in\n%s", bad, r.Text)
		}
	}
	if !strings.HasPrefix(r.Text, "PoE 2 Leveling Companion report") { // the clipboard watcher must not take it for an item
		t.Error("header")
	}
	u, _ := url.Parse(r.URL)
	if r.Long || u.Query().Get("body") != r.Text || u.Query().Get("title") != r.Title {
		t.Error("link must carry the whole short report")
	}
}

func TestReportLong(t *testing.T) {
	lines := []string{}
	for i := 0; i < 60; i++ {
		lines = append(lines, pre+": Вы получили "+strings.Repeat("длинное ", 12)+strings.Repeat("я", i+1)+".")
	}
	r, _, _ := testReport(t, lines, ReportReq{Note: strings.Repeat("очень долго ", 200)})
	if !r.Long || len(r.URL) > maxIssueURL || !strings.HasPrefix(r.URL, IssueURL+"?") {
		t.Fatal(r.Long, len(r.URL))
	}
	u, _ := url.Parse(r.URL)
	if b := u.Query().Get("body"); !strings.Contains(b, reportFile) || !strings.Contains(b, "What happened") {
		t.Error(b)
	}
}

func TestReportEndpoints(t *testing.T) {
	var opened, shown []string
	s := &Server{Hub: NewHub(), Port: 1, Dir: t.TempDir(),
		OpenURL: func(u string) error { opened = append(opened, u); return nil },
		Reveal:  func(p string) error { shown = append(shown, p); return nil }}
	post := func(path, body, origin string) int {
		r := httptest.NewRequest("POST", "http://127.0.0.1:1"+path, strings.NewReader(body))
		r.Header.Set("Origin", origin)
		w := httptest.NewRecorder()
		s.Handler().ServeHTTP(w, r)
		return w.Code
	}
	own := "http://127.0.0.1:1"
	if post("/report/open", "", own) != http.StatusConflict {
		t.Error("nothing to send before it was shown")
	}
	if post("/report", `{"note":"x"}`, "https://evil.example") != http.StatusForbidden {
		t.Error("foreign page")
	}
	if post("/report", `{"note":"x"}`, own) != 200 || post("/report/open", `{"url":"https://evil.example/"}`, own) != 204 {
		t.Fatal("build and open")
	}
	if len(opened) != 1 || !strings.HasPrefix(opened[0], IssueURL+"?") {
		t.Fatal(opened)
	}
	for _, bad := range []string{"https://evil.example/", IssueURL + ".evil.example/?a", "file:///c:/x", "https://github.com/other/repo/issues/new?a"} {
		if s.open(bad) == nil {
			t.Error("opened", bad)
		}
	}
	if len(opened) != 1 {
		t.Error("foreign address reached the browser")
	}
	if post("/report/save", "", own) != 204 || len(shown) != 1 {
		t.Fatal("save")
	}
	if b, _ := os.ReadFile(shown[0]); !strings.Contains(string(b), "PoE 2 Leveling Companion report") {
		t.Error("file")
	}
}

// A lower case name inside a sentence looks like any word: lines about players are not taken.
func TestLogLineAboutPlayers(t *testing.T) {
	s := NewScrubber(nil)
	for _, x := range []string{"Вы убиты игроком васян.", "Игрок васян покинул область.", "Player killer has left the area.", "Duel with killer started."} {
		if got := s.LogLine("2026/12/23 10:00:00 123 abcd1234 [INFO Client 99] : " + x); got != "" {
			t.Errorf("%q -> %q", x, got)
		}
	}
	if s.LogLine("2026/12/23 10:00:00 123 abcd1234 [INFO Client 99] : Этот предмет нельзя использовать, пока игра приостановлена.") == "" {
		t.Error("a plain game message is lost")
	}
}
