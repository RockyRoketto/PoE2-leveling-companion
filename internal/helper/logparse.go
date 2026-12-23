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
		h.chars[*st.Name] = charProgress{st.Level, st.Cls, st.Deaths, st.Seen, st.Alloc, st.Fresh}
	}
}

// switchChar makes name the current character. A yet unnamed new one just gets the name.
func (h *Hub) switchChar(name string) {
	st := &h.st
	h.saveChar()
	if p, ok := h.chars[name]; ok {
		st.Level, st.Cls, st.Deaths, st.Seen, st.Alloc, st.Fresh = p.level, p.cls, p.deaths, p.seen, p.alloc, p.fresh
	} else if st.Name != nil {
		st.Level, st.Cls, st.Deaths, st.Alloc, st.Fresh = nil, nil, 0, []string{}, 0
		st.Seen = []string{}
		if st.AreaID != nil {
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
}

func (h *Hub) leftStart() bool {
	for _, a := range h.st.Seen {
		if a != startArea {
			return true
		}
	}
	return false
}

// Pick switches to a known character by hand: the log is silent when an old one comes back.
func (h *Hub) Pick(name string) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if _, ok := h.chars[name]; !ok {
		return false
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
		if name, cls, lvl, ok := matchLevel(line); ok {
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
		if m := reArea.FindStringSubmatch(line); m != nil {
			n, _ := strconv.Atoi(m[1])
			if m[2] == startArea && st.Level != nil && *st.Level >= 2 && h.leftStart() {
				h.newChar()
			}
			st.AreaLevel, st.AreaID = ip(n), sp(m[2])
			if !contains(st.Seen, m[2]) {
				st.Seen = append(st.Seen, m[2])
			}
			changed = true
			continue
		}
		if who, ok := matchDeath(line); ok {
			_, known := h.chars[who]
			fresh := st.New && st.AreaID != nil && *st.AreaID == startArea
			if known || fresh || (st.Name != nil && who == *st.Name) {
				if st.Name == nil || who != *st.Name {
					h.switchChar(who)
				}
				st.Deaths++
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

func itoa(i int) string { return strconv.Itoa(i) }
