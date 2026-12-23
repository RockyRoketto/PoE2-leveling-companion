package helper

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

type relServer struct {
	version, sha string
	body         []byte
	hits         int
}

func appFixture(t *testing.T, r *relServer) *AppUpdater {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, q *http.Request) {
		switch q.URL.Path {
		case "/version.json":
			_ = json.NewEncoder(w).Encode(appRelease{r.version, appExe, r.sha})
		case "/" + appExe:
			r.hits++
			_, _ = w.Write(r.body)
		default:
			http.NotFound(w, q)
		}
	}))
	t.Cleanup(srv.Close)
	dir := t.TempDir()
	exe := filepath.Join(dir, "my name.exe")
	if err := os.WriteFile(exe, []byte("v1"), 0o755); err != nil {
		t.Fatal(err)
	}
	return &AppUpdater{exe: exe, state: filepath.Join(dir, "update.json"), base: srv.URL + "/", version: "1.0.0",
		selftest: func(string, string) error { return nil }}
}

func has(t *testing.T, path, want string) {
	t.Helper()
	b, err := os.ReadFile(path)
	if want == "" && err == nil {
		t.Fatalf("%s must not exist", filepath.Base(path))
	}
	if string(b) != want {
		t.Fatalf("%s: %q, want %q", filepath.Base(path), b, want)
	}
}

func release(v string) *relServer {
	b := []byte("exe " + v)
	return &relServer{version: v, sha: sum(b), body: b}
}

func TestUpdateIsInstalledOnce(t *testing.T) {
	r := release("1.0.1")
	a := appFixture(t, r)
	told := 0
	a.OnReady = func() { told++ }
	if !a.Check() || !a.Check() {
		t.Fatal("check failed")
	}
	if a.Ready() != "1.0.1" || told != 1 || r.hits != 1 {
		t.Fatal(a.Ready(), told, r.hits)
	}
	has(t, a.exe, "exe 1.0.1")
	has(t, a.exe+".old", "v1")

	b := &AppUpdater{exe: a.exe, state: a.state, version: "1.0.1"}
	if b.Boot() {
		t.Fatal("rollback on the first launch")
	}
	b.Healthy()
	has(t, a.exe+".old", "")
	if b.Boot() || b.load().Pending != "" {
		t.Fatal("still pending")
	}
}

func TestUpdateIsRefused(t *testing.T) {
	same, older, broken, fails := release("1.0.0"), release("0.9.9"), release("1.0.1"), release("1.0.1")
	broken.sha = sum([]byte("other"))
	for name, r := range map[string]*relServer{"same": same, "older": older, "checksum": broken, "selftest": fails} {
		a := appFixture(t, r)
		if name == "selftest" {
			a.selftest = func(string, string) error { return errors.New("no") }
		}
		if ok := a.Check(); ok != (name != "checksum") {
			t.Fatal(name, "check returned", ok)
		}
		if a.Ready() != "" {
			t.Fatal(name, "was installed")
		}
		has(t, a.exe, "v1")
		has(t, a.exe+".new", "")
	}
}

func TestBrokenVersionIsRolledBack(t *testing.T) {
	a := appFixture(t, release("1.0.1"))
	a.Check()
	b := &AppUpdater{exe: a.exe, state: a.state, version: "1.0.1"}
	for i := 0; i < maxTries; i++ {
		if b.Boot() {
			t.Fatal("too early", i)
		}
	}
	if !b.Boot() {
		t.Fatal("no rollback")
	}
	has(t, a.exe, "v1")
	c := &AppUpdater{exe: a.exe, state: a.state, base: a.base, version: "1.0.0", selftest: a.selftest}
	if c.Boot() {
		t.Fatal("rollback of the old version")
	}
	has(t, a.exe+".bad", "")
	if !c.Check() || c.Ready() != "" {
		t.Fatal("the bad version came back")
	}
}

func TestLocalBuildNeverUpdates(t *testing.T) {
	a := NewAppUpdater("x.exe", t.TempDir()) // tests run with Version "dev"
	if a != nil {
		t.Fatal("updater in a local build")
	}
	a.Healthy()
	if a.Boot() || a.Ready() != "" {
		t.Fatal("nil updater did something")
	}
}
