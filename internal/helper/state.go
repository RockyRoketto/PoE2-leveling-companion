// Package helper reads the game client log and the clipboard and serves the UI.
package helper

import (
	"encoding/json"
	"sort"
	"sync"
)

// State is what the page sees; field names match the SSE "state" event.
type State struct {
	Log       *string  `json:"log"`
	Online    bool     `json:"online"`
	Level     *int     `json:"level"`
	Zone      *string  `json:"zone"`
	AreaLevel *int     `json:"area_level"`
	AreaID    *string  `json:"area_id"`
	Seen      []string `json:"seen"`
	Cls       *string  `json:"cls"`
	Name      *string  `json:"name"`
	Deaths    int      `json:"deaths"`
	Alloc     []string `json:"alloc"`
	Fresh     int      `json:"fresh"`
	New       bool     `json:"new"` // a just created character, name not in the log yet
	Chars     []Char   `json:"chars"`
	// endgame, kept apart from Seen: it must not grow with every map
	Maps     []MapRun `json:"maps"`      // last maps, the current or latest one at the end
	MapIDs   []string `json:"map_ids"`   // every kind of map area ever entered
	MapCount int      `json:"map_count"` // new maps since the game was started
}

// Char is one known character of this log, for the picker.
type Char struct {
	Name  string  `json:"name"`
	Level *int    `json:"level"`
	Cls   *string `json:"cls"`
}

type charProgress struct {
	maps   []MapRun
	mapIDs []string
	level  *int
	cls    *string
	deaths int
	seen   []string
	alloc  []string
	fresh  int
}

// Hub holds the shared state and fans events out to connected pages.
type Hub struct {
	mu      sync.Mutex
	st      State
	chars   map[string]charProgress
	clients map[chan string]struct{}
	// only for the report
	Found  *Found
	recent []string        // areas in the order of entering, the latest at the end
	names  map[string]bool // every name of a level or death line, to hide them
}

func NewHub() *Hub {
	h := &Hub{chars: map[string]charProgress{}, clients: map[chan string]struct{}{}}
	h.resetLocked()
	return h
}

func (h *Hub) resetLocked() {
	h.st.Level, h.st.Cls, h.st.Name = nil, nil, nil
	h.st.Deaths, h.st.Fresh, h.st.New = 0, 0, false
	h.st.Seen, h.st.Alloc = []string{}, []string{}
	h.st.Maps, h.st.MapIDs, h.st.MapCount = []MapRun{}, []string{}, 0
	h.chars = map[string]charProgress{}
	h.recent, h.names = []string{}, map[string]bool{}
}

// Snapshot returns a copy of the state, safe to marshal.
func (h *Hub) Snapshot() State {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.snapshotLocked()
}

func (h *Hub) snapshotLocked() State {
	s := h.st
	s.Seen = append([]string{}, s.Seen...)
	s.Alloc = append([]string{}, s.Alloc...)
	s.Maps = append([]MapRun{}, s.Maps...)
	s.MapIDs = append([]string{}, s.MapIDs...)
	s.Chars = []Char{}
	for name, p := range h.chars {
		if s.Name == nil || name != *s.Name {
			s.Chars = append(s.Chars, Char{name, p.level, p.cls})
		}
	}
	if s.Name != nil {
		s.Chars = append(s.Chars, Char{*s.Name, s.Level, s.Cls})
	}
	sort.Slice(s.Chars, func(i, j int) bool { return s.Chars[i].Name < s.Chars[j].Name })
	return s
}

func eventMsg(event string, data any) string {
	b, _ := json.Marshal(data)
	return "event: " + event + "\ndata: " + string(b) + "\n\n"
}

// Push sends an event to every connected page.
func (h *Hub) Push(event string, data any) {
	msg := eventMsg(event, data)
	h.mu.Lock()
	defer h.mu.Unlock()
	h.sendLocked(msg)
}

func (h *Hub) sendLocked(msg string) {
	for c := range h.clients {
		select {
		case c <- msg:
		default: // a stuck page must not block the log reader
		}
	}
}

func (h *Hub) pushStateLocked() { h.sendLocked(eventMsg("state", h.snapshotLocked())) }

// Subscribe registers a page; the first message is the current state.
func (h *Hub) Subscribe() (chan string, func()) {
	c := make(chan string, 64)
	h.mu.Lock()
	h.clients[c] = struct{}{}
	c <- eventMsg("state", h.snapshotLocked())
	h.mu.Unlock()
	return c, func() {
		h.mu.Lock()
		delete(h.clients, c)
		h.mu.Unlock()
	}
}
