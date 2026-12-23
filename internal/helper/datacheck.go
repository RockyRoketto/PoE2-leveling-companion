package helper

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

const minRatio = 0.9 // a new pack must hold at least 90% of the previous one

type fileSpec struct {
	list   bool // root is an array (else object)
	fields []string
	count  func(any) int
}

func lenOf(v any) int {
	switch t := v.(type) {
	case []any:
		return len(t)
	case map[string]any:
		return len(t)
	}
	return 0
}

func subLen(key string) func(any) int {
	return func(v any) int {
		if m, ok := v.(map[string]any); ok {
			return lenOf(m[key])
		}
		return 0
	}
}

var packFiles = []string{"gems.json", "items.json", "skills.json", "world.json", "tree.json", "pro.json", "endgame.json"}

// optionalFiles may be absent: packs made before the file existed stay valid.
var optionalFiles = map[string]bool{"endgame.json": true}

var specs = map[string]fileSpec{
	"gems.json":    {true, []string{"id", "name", "effect", "type", "str", "dex", "int", "support"}, lenOf},
	"items.json":   {false, nil, lenOf},
	"skills.json":  {false, []string{"ru", "i", "lv", "d"}, lenOf},
	"world.json":   {false, nil, subLen("zones")},
	"tree.json":    {false, nil, subLen("nodes")},
	"pro.json":     {false, nil, subLen("gems")},
	"endgame.json": {false, nil, subLen("maps")},
}

var rootKeys = map[string][]string{
	"world.json":   {"acts", "zones"},
	"tree.json":    {"starts", "route", "info", "pass", "nodes", "edges", "ids", "lock", "en", "over", "same"},
	"pro.json":     {"gems", "req", "mon"},
	"endgame.json": {"maps", "chain", "trials"},
}

var classes = []string{"Warrior", "Ranger", "Huntress", "Mercenary", "Witch", "Sorceress", "Monk", "Druid", "Duelist", "Shadow"}
var zoneKeys = []string{"n", "s", "a", "l", "t", "w", "b", "o", "c"}
var proGemKeys = []string{"en", "ru", "tags", "tier"}

func loadAll(folder string) (map[string]any, []string) {
	data, errs := map[string]any{}, []string{}
	for _, name := range packFiles {
		b, err := os.ReadFile(filepath.Join(folder, name))
		if optionalFiles[name] && errors.Is(err, fs.ErrNotExist) {
			continue
		}
		var v any
		if err == nil {
			err = json.Unmarshal(b, &v)
		}
		if err != nil {
			errs = append(errs, name+": unreadable")
			continue
		}
		data[name] = v
	}
	return data, errs
}

func counts(data map[string]any) map[string]int {
	out := map[string]int{}
	for n, o := range data {
		out[n] = specs[n].count(o)
	}
	return out
}

func missing(rec any, keys []string) bool {
	m, ok := rec.(map[string]any)
	if !ok {
		return true
	}
	for _, k := range keys {
		if _, ok := m[k]; !ok {
			return true
		}
	}
	return false
}

// ValidatePack returns problems found in a data folder; none means the pack is usable.
func ValidatePack(folder string, previous map[string]int) []string {
	data, errs := loadAll(folder)
	for _, name := range packFiles {
		o, ok := data[name]
		if !ok {
			continue
		}
		sp := specs[name]
		_, isList := o.([]any)
		_, isObj := o.(map[string]any)
		if (sp.list && !isList) || (!sp.list && !isObj) {
			errs = append(errs, name+": wrong root type")
			continue
		}
		if m, ok := o.(map[string]any); ok {
			for _, k := range rootKeys[name] {
				if _, has := m[k]; !has {
					errs = append(errs, name+": no key "+k)
				}
			}
		}
		if sp.count(o) == 0 {
			errs = append(errs, name+": empty")
			continue
		}
		if sp.fields != nil {
			var recs []any
			if l, ok := o.([]any); ok {
				recs = l
			} else {
				for _, v := range o.(map[string]any) {
					recs = append(recs, v)
				}
			}
			for _, r := range recs {
				if missing(r, sp.fields) {
					errs = append(errs, name+": a record lacks required fields")
					break
				}
			}
		}
	}
	errs = append(errs, deepChecks(data)...)
	if previous != nil {
		now := counts(data)
		for n, was := range previous {
			if c, ok := now[n]; ok && was > 0 && float64(c) < float64(was)*minRatio {
				errs = append(errs, fmt.Sprintf("%s: %d records instead of %d", n, c, was))
			}
		}
	}
	return errs
}

func anyFirst(v any) any {
	switch t := v.(type) {
	case []any:
		if len(t) > 0 {
			return t[0]
		}
	case map[string]any:
		for _, x := range t {
			return x
		}
	}
	return nil
}

func deepChecks(data map[string]any) []string {
	var errs []string
	if w, ok := data["world.json"].(map[string]any); ok {
		if z := anyFirst(w["zones"]); z != nil && missing(z, zoneKeys) {
			errs = append(errs, "world.json: a zone lacks fields")
		}
	}
	if p, ok := data["pro.json"].(map[string]any); ok {
		if g, ok := p["gems"].([]any); ok && len(g) > 0 && missing(g[0], proGemKeys) {
			errs = append(errs, "pro.json: a gem lacks fields")
		}
	}
	if t, ok := data["tree.json"].(map[string]any); ok {
		_, n := t["nodes"].(map[string]any)
		_, e := t["edges"].([]any)
		if n && e {
			errs = append(errs, treeChecks(t)...)
		}
	}
	return errs
}

func key(v any) string {
	switch t := v.(type) {
	case float64:
		return strconv.FormatFloat(t, 'f', -1, 64)
	case string:
		return t
	}
	return fmt.Sprint(v)
}

func treeChecks(t map[string]any) []string {
	var errs []string
	nodes := t["nodes"].(map[string]any)
	near := map[string][]string{}
	for _, e := range t["edges"].([]any) {
		p, ok := e.([]any)
		if !ok || len(p) < 2 {
			continue
		}
		a, b := key(p[0]), key(p[1])
		near[a] = append(near[a], b)
		near[b] = append(near[b], a)
	}
	for k := range near {
		if _, ok := nodes[k]; !ok {
			errs = append(errs, "tree.json: an edge leads to a missing node")
			break
		}
	}
	starts, _ := t["starts"].(map[string]any)
	var miss []string
	for _, c := range classes {
		if s, ok := starts[c]; !ok {
			miss = append(miss, c)
		} else if _, ok := nodes[key(s)]; !ok {
			miss = append(miss, c)
		}
	}
	if len(miss) > 0 {
		errs = append(errs, "tree.json: no start for "+strings.Join(miss, ", "))
	} else {
		first := key(starts[classes[0]])
		seen := map[string]bool{first: true}
		queue := []string{first}
		for i := 0; i < len(queue); i++ {
			for _, v := range near[queue[i]] {
				if !seen[v] {
					seen[v] = true
					queue = append(queue, v)
				}
			}
		}
		if len(seen) < len(nodes) {
			errs = append(errs, fmt.Sprintf("tree.json: %d nodes unreachable", len(nodes)-len(seen)))
		}
	}
	en, _ := t["en"].(map[string]any)
	for k := range nodes {
		if _, ok := en[k]; !ok {
			errs = append(errs, "tree.json: nodes without a name")
			break
		}
	}
	ids := map[string]bool{}
	if m, ok := t["ids"].(map[string]any); ok {
		for _, v := range m {
			ids[key(v)] = true
		}
	}
	lost := 0
	if route, ok := t["route"].([]any); ok {
		for _, r := range route {
			row, ok := r.([]any)
			if !ok || len(row) < 3 {
				continue
			}
			list, _ := row[2].([]any)
			for _, n := range list {
				if !ids[key(n)] {
					lost++
				}
			}
		}
	}
	if lost > 0 {
		errs = append(errs, fmt.Sprintf("tree.json: %d route nodes have no id", lost))
	}
	return errs
}

// DataFiles returns where to read a database from: the active pack, or the build
// for a file an older pack does not have.
func (u *Updater) DataFiles(name string) fs.FS {
	active := u.Files()
	if _, err := fs.Stat(active, name); err != nil && optionalFiles[name] {
		return u.bundled
	}
	return active
}
