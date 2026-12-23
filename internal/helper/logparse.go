package helper

import (
	"strconv"
	"strings"
)

func trim(s string) string { return strings.TrimSpace(s) }

func contains(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}

func sp(s string) *string { return &s }
func ip(i int) *int       { return &i }

// The first area of the game: only a new character gets there after having been elsewhere.
const startArea = "G1_1"

func (h *Hub) saveChar() {
	st := &h.st
	if st.Name != nil {
		h.chars[*st.Name] = charProgress{level: st.Level, cls: st.Cls, deaths: st.Deaths, seen: st.Seen, alloc: st.Alloc, fresh: st.Fresh,
			maps: st.Maps, mapIDs: st.MapIDs}
	}
}

// switchChar makes name the current character. A yet unnamed new one just gets the name.
func (h *Hub) switchChar(name string) {
	st := &h.st
	h.saveChar()
	if p, ok := h.chars[name]; ok {
		st.Level, st.Cls, st.Deaths, st.Seen, st.Alloc, st.Fresh = p.level, p.cls, p.deaths, p.seen, p.alloc, p.fresh
		st.Maps, st.MapIDs = append([]MapRun{}, p.maps...), append([]string{}, p.mapIDs...)
	} else if st.Name != nil {
		st.Level, st.Cls, st.Deaths, st.Alloc, st.Fresh = nil, nil, 0, []string{}, 0
		st.Seen, st.Maps, st.MapIDs = []string{}, []MapRun{}, []string{}
		if st.AreaID != nil && !isMapArea(*st.AreaID) {
			st.Seen = []string{*st.AreaID}
		}
	}
	st.Name, st.New = &name, false
}

// newChar starts a blank character: the log gives its name only at level 2 or on death.
func (h *Hub) newChar() {
	st := &h.st
	h.saveChar()
	st.Name, st.Cls, st.Level = nil, nil, ip(1)
	st.Deaths, st.Fresh, st.New = 0, 0, true
	st.Seen, st.Alloc = []string{}, []string{}
	st.Maps, st.MapIDs = []MapRun{}, []string{}
}

func (h *Hub) leftStart() bool {
	for _, a := range h.st.Seen {
		if a != startArea {
			return true
		}
	}
	return false
}

// PickReq is a choice made by hand; all but the name is what the page remembers of the character.
type PickReq struct {
	Name   string   `json:"name"`
	Level  int      `json:"level"`
	Cls    string   `json:"cls"`
	Alloc  []string `json:"alloc"`
	Deaths int      `json:"deaths"`
}

// Pick switches to a character by hand: the log is silent when an old one comes back.
// A name this log does not know is taken from the request, if it has a level.
func (h *Hub) Pick(req PickReq) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	name := req.Name
	if _, ok := h.chars[name]; !ok && (h.st.Name == nil || name != *h.st.Name) {
		if name == "" || len([]rune(name)) > 64 || req.Level < 1 || req.Level > 100 {
			return false
		}
		p := charProgress{level: ip(req.Level), deaths: max(req.Deaths, 0), seen: []string{}, alloc: append([]string{}, req.Alloc...)}
		if req.Cls != "" {
			p.cls = sp(req.Cls)
		}
		h.chars[name] = p
	}
	if h.st.Name == nil || name != *h.st.Name {
		h.switchChar(name)
		h.pushStateLocked()
	}
	return true
}

// ProcessLines applies client log lines to the state. silent: no events (initial read).
func (h *Hub) ProcessLines(lines []string, silent bool, l *Learner) {
	h.mu.Lock()
	defer h.mu.Unlock()
	st := &h.st
	changed := false
	for _, line := range lines {
		h.Found.Line(line)
		if name, cls, lvl, ok := matchLevel(line); ok {
			h.names[name] = true
			if lvl >= 1 && lvl <= 100 {
				_, known := h.chars[name]
				// other names (party members) are skipped: a new character always starts at level 2
				if (st.Name == nil && !st.New) || (st.Name != nil && name == *st.Name) || known || lvl == 2 {
					if st.Name == nil || name != *st.Name {
						h.switchChar(name)
					}
					if st.Level == nil || lvl != *st.Level {
						st.Fresh = 0
					}
					st.Cls, st.Level = sp(cls), ip(lvl)
					changed = true
				}
				continue
			}
		}
		if m := reAlloc.FindStringSubmatch(line); m != nil {
			out := st.Alloc[:0:0]
			for _, x := range st.Alloc {
				if x != m[2] {
					out = append(out, x)
				}
			}
			st.Alloc = out
			if m[1] == "" {
				st.Alloc = append(st.Alloc, m[2])
				st.Fresh++
			}
			changed = true
			continue
		}
		if z, ok := matchZone(line); ok {
			st.Zone = sp(z)
			changed = true
			continue
		}
		if m := reScene.FindStringSubmatch(line); m != nil {
			name := trim(m[1])
			if !reSkipScene.MatchString(name) {
				st.Zone = sp(name)
				changed = true
			}
			continue
		}
		if reSession.MatchString(line) {
			st.MapCount = 0
			continue
		}
		if m := reArea.FindStringSubmatch(line); m != nil {
			n := atoi(m[1])
			if m[2] == startArea && st.Level != nil && *st.Level >= 2 && h.leftStart() {
				h.newChar()
			}
			st.AreaLevel, st.AreaID = ip(n), sp(m[2])
			h.enterRecent(m[2], n)
			if isMapArea(m[2]) {
				h.enterMap(m[2], n, m[3])
			} else if !contains(st.Seen, m[2]) {
				st.Seen = append(st.Seen, m[2])
			}
			changed = true
			continue
		}
		if who, ok := matchDeath(line); ok {
			h.names[who] = true
			_, known := h.chars[who]
			fresh := st.New && st.AreaID != nil && *st.AreaID == startArea
			if known || fresh || (st.Name != nil && who == *st.Name) {
				if st.Name == nil || who != *st.Name {
					h.switchChar(who)
				}
				st.Deaths++
				h.mapDeath()
				changed = true
				continue
			}
		}
		if l != nil {
			l.Learn(line)
		}
	}
	if changed && !silent {
		h.pushStateLocked()
	}
}

const maxRecent = 15

func (h *Hub) enterRecent(id string, level int) {
	h.recent = append(h.recent, areaCode(id)+" ("+itoa(level)+")")
	if len(h.recent) > maxRecent {
		h.recent = h.recent[len(h.recent)-maxRecent:]
	}
}

func atoi(s string) int { n, _ := strconv.Atoi(s); return n }

func itoa(i int) string { return strconv.Itoa(i) }
