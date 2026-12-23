package helper

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"sort"
	"strings"
	"sync"
)

// KnownFrom loads the data to compare with; it is read again when version changes.
// Any missing or broken file means no data at all.
func KnownFrom(file func(name string) fs.FS, version func() string) func() *Known {
	var mu sync.Mutex
	var cache *Known
	var at string
	return func() *Known {
		mu.Lock()
		defer mu.Unlock()
		v := version()
		if cache != nil && v == at {
			return cache
		}
		var world struct {
			Zones map[string]Zone `json:"zones"`
		}
		var end struct {
			Maps  map[string]any `json:"maps"`
			Chain []struct {
				IDs []string `json:"ids"`
			} `json:"chain"`
		}
		var tree struct {
			IDs map[string]any `json:"ids"`
		}
		for name, into := range map[string]any{"world.json": &world, "endgame.json": &end, "tree.json": &tree} {
			b, err := fs.ReadFile(file(name), name)
			if err != nil || json.Unmarshal(b, into) != nil {
				return nil
			}
		}
		if len(world.Zones) == 0 || len(end.Maps) == 0 || len(tree.IDs) == 0 {
			return nil
		}
		k := &Known{Zones: world.Zones, Maps: map[string]bool{}, Passives: map[string]bool{}}
		for id := range end.Maps {
			k.Maps[id] = true
		}
		for _, s := range end.Chain {
			for _, id := range s.IDs {
				k.Maps[id] = true
			}
		}
		for id := range tree.IDs {
			k.Passives[id] = true
		}
		cache, at = k, v
		return k
	}
}

type reportBlock struct{ head, body string }

func sortedKeys[V any](m map[string]V) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// blocks lists what is still unknown with the current data, cleaned once more.
func (f *Found) blocks(s *Scrubber) []reportBlock {
	if f == nil {
		return nil
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	k := f.known()
	var areas, levels, passives, items []string
	for _, id := range sortedKeys(f.d.Areas) {
		if a := f.d.Areas[id]; k == nil || k.unknownArea(id) {
			areas = append(areas, strings.TrimSpace(fmt.Sprintf("%s (%d) %s", areaCode(id), a.Level, s.Text(a.Name))))
		}
	}
	for _, id := range sortedKeys(f.d.Levels) {
		l := f.d.Levels[id]
		if k != nil {
			if want, diff := k.levelDiffers(id, l.Log); !diff {
				continue
			} else {
				l.Data = want
			}
		}
		levels = append(levels, fmt.Sprintf("%s: data %d, log %d", areaCode(id), l.Data, l.Log))
	}
	for _, id := range sortedKeys(f.d.Passives) {
		if k == nil || !k.Passives[id] {
			passives = append(passives, strings.TrimSpace(areaCode(id)+" "+s.Text(f.d.Passives[id])))
		}
	}
	// special ones first, the newest before the older
	for _, special := range []bool{true, false} {
		for i := len(f.d.Items) - 1; i >= 0; i-- {
			if it := f.d.Items[i]; it.Special == special {
				items = append(items, s.Text(it.Text))
			}
		}
	}
	out := []reportBlock{}
	add := func(head string, lines []string) {
		if len(lines) > 0 {
			var b strings.Builder
			section(&b, head, lines)
			out = append(out, reportBlock{head, b.String()})
		}
	}
	add("Unknown areas", areas)
	add("Area level differs", levels)
	add("Unknown passives", passives)
	for _, it := range items {
		add("Item", []string{it})
	}
	return out
}
