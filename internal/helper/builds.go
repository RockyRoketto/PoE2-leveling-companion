package helper

import (
	"bytes"
	"encoding/json"
	"io/fs"
	"log"
	"path"
	"sort"
	"strings"
)

const maxBuildSize = 1 << 20

// LoadBuilds reads every *.json from the given folders; the id is the file name.
// Later folders override earlier ones with the same id.
func LoadBuilds(folders ...fs.FS) []map[string]any {
	byID := map[string]map[string]any{}
	for _, fsys := range folders {
		if fsys == nil {
			continue
		}
		entries, err := fs.ReadDir(fsys, ".")
		if err != nil {
			continue
		}
		for _, e := range entries {
			name := e.Name()
			if e.IsDir() || !strings.HasSuffix(strings.ToLower(name), ".json") {
				continue
			}
			raw, err := fs.ReadFile(fsys, name)
			if err != nil || len(raw) > maxBuildSize {
				log.Printf("build %s skipped", name)
				continue
			}
			var b map[string]any
			if err := json.Unmarshal(bytes.TrimPrefix(raw, []byte("\xef\xbb\xbf")), &b); err != nil || b == nil {
				log.Printf("build %s skipped: not a build", name)
				continue
			}
			id := strings.TrimSuffix(name, path.Ext(name))
			b["id"] = id
			byID[id] = b
		}
	}
	ids := make([]string, 0, len(byID))
	for id := range byID {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	out := make([]map[string]any, 0, len(ids))
	for _, id := range ids {
		out = append(out, byID[id])
	}
	return out
}
