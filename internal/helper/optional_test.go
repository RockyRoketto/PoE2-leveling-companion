package helper

import (
	"os"
	"path/filepath"
	"testing"
)

// A pack made before the endgame file existed must stay usable.
func TestPackWithoutEndgameFile(t *testing.T) {
	dir := t.TempDir()
	for _, name := range packFiles {
		if optionalFiles[name] {
			continue
		}
		b, err := os.ReadFile(filepath.Join("../../data", name))
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, name), b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	data, errs := loadAll("../../data")
	if len(errs) > 0 {
		t.Fatal(errs)
	}
	if errs := ValidatePack(dir, counts(data)); len(errs) > 0 {
		t.Fatal(errs)
	}
}
