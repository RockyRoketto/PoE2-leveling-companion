package helper

import (
	"io/fs"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
)

const (
	area = "2026/01/01 10:00:00 100 3ef [DEBUG Client 10] Generating level "
	say  = "2026/01/01 10:00:00 100 3ef [INFO Client 10] "
)

func testKnown() *Known {
	return &Known{Zones: map[string]Zone{"G1_2": {L: 2}, "G2_13": {L: 22}},
		Maps: map[string]bool{"MapCrypt": true}, Passives: map[string]bool{"a1": true}}
}

func item(head string, more ...string) string {
	return strings.Join(append([]string{"Item Class: " + head, "Rarity: Rare", "Name", "--------"}, more...), "\r\n")
}

func report(f *Found) string {
	h := NewHub()
	h.Found = f
	return h.BuildReport("", "1", ReportReq{}).Text
}

func TestFoundAreas(t *testing.T) {
	f := NewFound(t.TempDir(), testKnown)
	for _, l := range []string{
		area + `12 area "G9_new" with seed 1`, say + "[SCENE] Set Source [Новое место]",
		area + `12 area "G9_new" with seed 2`,
		area + `70 area "Hideout_x" with seed 1`, area + `70 area "Sanctum_1" with seed 1`,
		say + `#Zorro: Generating level 1 area "G9_chat"`,
	} {
		f.Line(l)
	}
	got := report(f)
	if strings.Count(got, "G9_new (12) Новое место") != 1 {
		t.Error(got)
	}
	for _, bad := range []string{"Hideout", "Sanctum", "G9_chat"} {
		if strings.Contains(got, bad) {
			t.Error(bad, got)
		}
	}
}

func TestFoundLevels(t *testing.T) {
	f := NewFound(t.TempDir(), testKnown)
	for i := 0; i < 2; i++ {
		f.Line(area + `3 area "G1_2" with seed 1`)
		f.Line(area + `79 area "MapCrypt" with seed 1`)
		f.Line(area + `60 area "G2_13" with seed 1`)
	}
	got := report(f)
	if strings.Count(got, "G1_2: data 2, log 3") != 1 || strings.Contains(got, "MapCrypt") || strings.Contains(got, "G2_13") {
		t.Error(got)
	}
}

func TestFoundPassivesAndNoData(t *testing.T) {
	f := NewFound(t.TempDir(), testKnown)
	for i := 0; i < 2; i++ {
		f.Line(say + "Successfully allocated passive skill id: atlas_7, name: Atlas Thing")
		f.Line(say + "Successfully allocated passive skill id: a1, name: Known")
	}
	if got := report(f); strings.Count(got, "atlas_7 Atlas Thing") != 1 || strings.Contains(got, "a1 Known") {
		t.Error(got)
	}
	none := NewFound(t.TempDir(), KnownFrom(func(string) fs.FS { return fstest.MapFS{} }, func() string { return "" }))
	none.Line(area + `3 area "G9_new" with seed 1`)
	none.Line(say + "Successfully allocated passive skill id: atlas_7")
	if got := report(none); strings.Contains(got, "Unknown") {
		t.Error(got)
	}
}

func TestFoundItems(t *testing.T) {
	dir := t.TempDir()
	f := NewFound(dir, testKnown)
	way := item("Waystones", "Waystone (Tier 1)", "--------", "Note: ~price 1 exalted", "~b/o 2 divine")
	f.Item(way, true)
	f.Item(way, false)
	f.Item(item("Boots", "+10 to Life"), true) // the clipboard gives only the special ones
	f.Item(item("Jewels", "+10 to Life"), false)
	f.Item(item("Jewels", "+12 to Life"), false)
	for _, other := range []string{"my password is hunter2", "Item Class: x\nhunter2", "Item Class: x\nRarity: y\nhunter2", "hunter2\n" + way} {
		f.Item(other, false)
	}
	b, _ := os.ReadFile(filepath.Join(dir, foundFile))
	for _, bad := range []string{"hunter2", "price", "exalted", "divine", "Boots"} {
		if strings.Contains(string(b), bad) {
			t.Error("kept", bad)
		}
	}
	got := report(NewFound(dir, testKnown)) // survives a restart
	if strings.Count(got, "Waystone (Tier 1)") != 1 || strings.Count(got, "Item Class: Jewels") != 1 {
		t.Error(got)
	}
	for i := 0; i < 50; i++ {
		f.Item(item("Jewels", strings.Repeat("x", i+1)), false)
	}
	if len(f.d.Items) != maxItems+1 {
		t.Error(len(f.d.Items))
	}
}

func TestFoundInShortLink(t *testing.T) {
	f := NewFound(t.TempDir(), testKnown)
	f.Line(area + `3 area "G1_2" with seed 1`)
	for i := 0; i < 15; i++ {
		f.Item(item("Jewels", strings.Repeat("длинное свойство ", 10), strings.Repeat("я", i+1)), false)
	}
	h := NewHub()
	h.Found = f
	r := h.BuildReport("", "1", ReportReq{Note: "сломалось", Errors: []string{"boom"}})
	u, _ := url.Parse(r.URL)
	body := u.Query().Get("body")
	if !r.Long || len(r.URL) > maxIssueURL {
		t.Fatal(r.Long, len(r.URL))
	}
	for _, want := range []string{"сломалось", "boom", "G1_2: data 2, log 3"} {
		if !strings.Contains(body, want) {
			t.Error("short link lost", want)
		}
	}
}
