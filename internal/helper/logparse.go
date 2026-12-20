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

func (h *Hub) switchChar(name string) {
	st := &h.st
	if st.Name != nil {
		h.chars[*st.Name] = charProgress{st.Level, st.Cls, st.Deaths, st.Seen, st.Alloc, st.Fresh}
		if p, ok := h.chars[name]; ok {
			st.Level, st.Cls, st.Deaths, st.Seen, st.Alloc, st.Fresh = p.level, p.cls, p.deaths, p.seen, p.alloc, p.fresh
		} else {
			st.Level, st.Cls, st.Deaths, st.Alloc, st.Fresh = nil, nil, 0, []string{}, 0
			st.Seen = []string{}
			if st.AreaID != nil {
				st.Seen = []string{*st.AreaID}
			}
		}
	}
	st.Name = &name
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
				if st.Name == nil || name == *st.Name || known || lvl == 2 {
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
			st.AreaLevel, st.AreaID = ip(n), sp(m[2])
			if !contains(st.Seen, m[2]) {
				st.Seen = append(st.Seen, m[2])
			}
			changed = true
			continue
		}
		if who, ok := matchDeath(line); ok && st.Name != nil && who == *st.Name {
			st.Deaths++
			changed = true
			continue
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
