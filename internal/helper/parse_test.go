package helper

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

const pfx = "2025/01/01 10:00:00 1 a [INFO Client 1] "

func feed(h *Hub, lines ...string) {
	for i := range lines {
		lines[i] = pfx + lines[i]
	}
	h.ProcessLines(lines, true, nil)
}

func TestLevelEnAndRu(t *testing.T) {
	h := NewHub()
	feed(h, ": Hero (Ranger) is now level 5")
	s := h.Snapshot()
	if *s.Name != "Hero" || *s.Cls != "Ranger" || *s.Level != 5 {
		t.Fatalf("%+v", s)
	}
	feed(h, ": Hero (Следопыт) достигает 7 уровня")
	if *h.Snapshot().Level != 7 {
		t.Fatal("ru level")
	}
}

func TestZoneSceneArea(t *testing.T) {
	h := NewHub()
	feed(h, ": You have entered Clearfell.")
	if *h.Snapshot().Zone != "Clearfell" {
		t.Fatal("en zone")
	}
	feed(h, ": Вы вошли в область Клирфелл.")
	if *h.Snapshot().Zone != "Клирфелл" {
		t.Fatal("ru zone")
	}
	feed(h, "[SCENE] Set Source [Акт 2]")
	if *h.Snapshot().Zone != "Клирфелл" {
		t.Fatal("scene act must be skipped")
	}
	feed(h, `Generating level 6 area "G1_2"`)
	s := h.Snapshot()
	if *s.AreaLevel != 6 || *s.AreaID != "G1_2" || !reflect.DeepEqual(s.Seen, []string{"G1_2"}) {
		t.Fatalf("%+v", s)
	}
}

func TestAllocAndDeath(t *testing.T) {
	h := NewHub()
	feed(h, ": Hero (Ranger) is now level 3",
		"Successfully allocated passive skill id: a1, x",
		"Successfully allocated passive skill id: b2, x",
		"Successfully unallocated passive skill id: a1, x",
		": Hero has been slain.", ": Other has been slain.")
	s := h.Snapshot()
	if !reflect.DeepEqual(s.Alloc, []string{"b2"}) || s.Fresh != 2 || s.Deaths != 1 {
		t.Fatalf("%+v", s)
	}
	feed(h, ": Hero был повержен.")
	if h.Snapshot().Deaths != 2 {
		t.Fatal("ru death")
	}
}

func TestUnknownIgnored(t *testing.T) {
	h := NewHub()
	feed(h, ": something unexpected")
	if h.Snapshot().Level != nil {
		t.Fatal("level set")
	}
}

func TestInitialReadFromFile(t *testing.T) {
	p := filepath.Join(t.TempDir(), "Client.txt")
	body := pfx + ": Hero (Ranger) is now level 2\r\n" + pfx + "Successfully allocated passive skill id: a1, x\r\n" +
		pfx + `Generating level 3 area "G1_1"` + "\r\n" + pfx + ": You have entered Clearfell.\r\n"
	if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
	h := NewHub()
	var pos int64
	var buf []byte
	if err := h.initialRead(p, &pos, &buf, nil); err != nil {
		t.Fatal(err)
	}
	s := h.Snapshot()
	if !s.Online || *s.Level != 2 || *s.Zone != "Clearfell" || len(s.Alloc) != 1 || pos != int64(len(body)) {
		t.Fatalf("%+v pos=%d", s, pos)
	}
}

func TestNewCharacterAndPick(t *testing.T) {
	h := NewHub()
	feed(h, `Generating level 1 area "G1_1"`, ": Old (Ranger) is now level 6", `Generating level 5 area "G1_5"`,
		`Generating level 1 area "G1_1"`)
	s := h.Snapshot()
	if !s.New || s.Name != nil || *s.Level != 1 || len(s.Chars) != 1 {
		t.Fatalf("new: %+v", s)
	}
	feed(h, ": Fresh has been slain.")
	s = h.Snapshot()
	if s.New || *s.Name != "Fresh" || s.Deaths != 1 || len(s.Chars) != 2 {
		t.Fatalf("named: %+v", s)
	}
	if !h.Pick(PickReq{Name: "Old"}) || h.Pick(PickReq{Name: "Nobody"}) {
		t.Fatal("pick")
	}
	if s = h.Snapshot(); *s.Name != "Old" || *s.Level != 6 || s.Deaths != 0 {
		t.Fatalf("picked: %+v", s)
	}
	feed(h, ": Fresh has been slain.")
	if s = h.Snapshot(); *s.Name != "Fresh" || s.Deaths != 2 {
		t.Fatalf("death switches: %+v", s)
	}
}

func TestPickUnknownCharacter(t *testing.T) {
	h := NewHub()
	feed(h, ": Hero (Ranger) is now level 6")
	if !h.Pick(PickReq{Name: "Saved", Level: 30, Cls: "Witch", Alloc: []string{"a1"}, Deaths: 2}) {
		t.Fatal("pick")
	}
	s := h.Snapshot()
	if *s.Name != "Saved" || *s.Level != 30 || *s.Cls != "Witch" || s.Deaths != 2 || len(s.Alloc) != 1 || len(s.Chars) != 2 {
		t.Fatalf("%+v", s)
	}
	feed(h, ": Hero (Ranger) is now level 7")
	if s = h.Snapshot(); *s.Name != "Hero" || *s.Level != 7 {
		t.Fatalf("log wins: %+v", s)
	}
}

func TestStartAreaAgainKeepsCharacter(t *testing.T) {
	h := NewHub()
	feed(h, `Generating level 1 area "G1_1"`, ": Hero (Ranger) is now level 2", `Generating level 1 area "G1_1"`)
	if s := h.Snapshot(); s.New || *s.Name != "Hero" {
		t.Fatalf("%+v", s)
	}
}
