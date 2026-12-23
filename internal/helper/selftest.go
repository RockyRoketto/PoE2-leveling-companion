package helper

import (
	"encoding/json"
	"fmt"
	"io/fs"
)

// Selftest checks that this exe is the expected version and carries a whole page and data pack.
// The updater runs the new exe with it before replacing the old one.
func Selftest(app, data fs.FS, want string) error {
	if want != Version {
		return fmt.Errorf("version %s, expected %s", Version, want)
	}
	for _, f := range []string{"index.html", "src/ui/link.js"} {
		if b, err := fs.ReadFile(app, f); err != nil || len(b) == 0 {
			return fmt.Errorf("no page file %s", f)
		}
	}
	if m := readManifest(data); m == nil || m.Schema != dataSchema {
		return fmt.Errorf("bad data manifest")
	}
	for _, f := range packFiles {
		b, err := fs.ReadFile(data, f)
		if err != nil || !json.Valid(b) {
			return fmt.Errorf("bad data file %s", f)
		}
	}
	return nil
}
