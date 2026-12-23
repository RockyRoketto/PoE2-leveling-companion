package helper

import (
	"reflect"
	"testing"
)

// The area lines here are synthetic: no real endgame log is available yet.
func enter(h *Hub, level, id, seed string) {
	feed(h, "Generating level "+level+` area "`+id+`" with seed `+seed)
}

func TestMapsSyntheticLog(t *testing.T) {
	h := NewHub()
	feed(h, ": Hero (Ranger) is now level 66")
	enter(h, "65", "G_Endgame_Town", "1")
	enter(h, "70", "MapSteamingSprings", "123")
	feed(h, ": Hero has been slain.")
	enter(h, "70", "HideoutFelled", "1")
	enter(h, "70", "MapSteamingSprings", "123")
	s := h.Snapshot()
	want := []MapRun{{"MapSteamingSprings", 70, "123", 1}}
	if !reflect.DeepEqual(s.Maps, want) || s.MapCount != 1 || s.Deaths != 1 {
		t.Fatalf("%+v", s)
	}
	if !reflect.DeepEqual(s.Seen, []string{"G_Endgame_Town", "HideoutFelled"}) {
		t.Fatal("maps must stay out of seen:", s.Seen)
	}
	enter(h, "71", "MapSteamingSprings", "456")
	s = h.Snapshot()
	if len(s.Maps) != 2 || s.MapCount != 2 || s.Maps[1].Deaths != 0 {
		t.Fatalf("%+v", s)
	}
	for i := 0; i < 30; i++ {
		enter(h, "72", "MapForge", itoa(1000+i))
	}
	s = h.Snapshot()
	if len(s.Maps) != maxMaps || !reflect.DeepEqual(s.MapIDs, []string{"MapSteamingSprings", "MapForge"}) {
		t.Fatalf("%d %v", len(s.Maps), s.MapIDs)
	}
}

func TestMapSessionAndCharacters(t *testing.T) {
	h := NewHub()
	feed(h, ": Hero (Ranger) is now level 66")
	enter(h, "70", "MapForge", "5")
	feed(h, "***** LOG FILE OPENING *****")
	if h.Snapshot().MapCount != 0 {
		t.Fatal("session count must restart with the game")
	}
	feed(h, ": Alt (Witch) is now level 2")
	if s := h.Snapshot(); len(s.Maps) != 0 || len(s.MapIDs) != 0 {
		t.Fatalf("%+v", s)
	}
	feed(h, ": Hero (Ranger) is now level 67")
	if s := h.Snapshot(); len(s.Maps) != 1 || len(s.MapIDs) != 1 {
		t.Fatalf("%+v", s)
	}
}
