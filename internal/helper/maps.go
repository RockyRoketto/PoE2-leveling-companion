package helper

import "strings"

const maxMaps = 20

// MapRun is one map instance: the same id and seed means the same map, entered again.
type MapRun struct {
	ID     string `json:"id"`
	Level  int    `json:"level"`
	Seed   string `json:"seed"`
	Deaths int    `json:"deaths"`
}

func isMapArea(id string) bool { return strings.HasPrefix(id, "Map") }

// enterMap puts the run at the end of the list; only a new one is counted.
func (h *Hub) enterMap(id string, level int, seed string) {
	st := &h.st
	run := MapRun{ID: id, Level: level, Seed: seed}
	fresh := true
	out := make([]MapRun, 0, len(st.Maps)+1)
	for _, m := range st.Maps {
		if seed != "" && m.ID == id && m.Seed == seed {
			run.Deaths, fresh = m.Deaths, false
			continue
		}
		out = append(out, m)
	}
	out = append(out, run)
	if len(out) > maxMaps {
		out = out[len(out)-maxMaps:]
	}
	st.Maps = out
	if fresh {
		st.MapCount++
	}
	if !contains(st.MapIDs, id) {
		st.MapIDs = append(st.MapIDs, id)
	}
}

// mapDeath counts a death in the map the character is in; the run list is copied, not edited in place.
func (h *Hub) mapDeath() {
	st := &h.st
	if st.AreaID == nil || !isMapArea(*st.AreaID) || len(st.Maps) == 0 {
		return
	}
	out := append([]MapRun{}, st.Maps...)
	out[len(out)-1].Deaths++
	st.Maps = out
}
