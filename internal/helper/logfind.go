package helper

import (
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"
)

var reLibPath = regexp.MustCompile(`"path"\s+"([^"]+)"`)

func steamLibraries() []string {
	var libs []string
	for _, steam := range []string{`C:\Program Files (x86)\Steam`, `C:\Program Files\Steam`} {
		libs = append(libs, steam)
		b, err := os.ReadFile(filepath.Join(steam, "steamapps", "libraryfolders.vdf"))
		if err != nil {
			continue
		}
		for _, m := range reLibPath.FindAllStringSubmatch(string(b), -1) {
			libs = append(libs, strings.ReplaceAll(m[1], `\\`, `\`))
		}
	}
	return libs
}

func runningGameDir() string {
	cmd := exec.Command("powershell", "-NoProfile", "-Command",
		"Get-Process | Where-Object { $_.ProcessName -match 'PathOfExile' } | Select-Object -ExpandProperty Path")
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	done := make(chan []byte, 1)
	go func() { out, _ := cmd.Output(); done <- out }()
	select {
	case out := <-done:
		for _, line := range strings.Split(string(out), "\n") {
			line = trim(line)
			if line != "" && strings.Contains(line, "Exile 2") {
				return filepath.Dir(line)
			}
		}
	case <-time.After(15 * time.Second):
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
	}
	return ""
}

func isFile(p string) bool { st, err := os.Stat(p); return err == nil && st.Mode().IsRegular() }

// FindLog looks for Client.txt: POE2_LOG, the running game, Steam libraries, common folders.
// The newest file wins.
func FindLog(arg string) string {
	if p := os.Getenv("POE2_LOG"); p != "" && isFile(p) {
		return p
	}
	if arg != "" && isFile(arg) {
		return arg
	}
	var found []string
	if d := runningGameDir(); d != "" {
		found = append(found, filepath.Join(d, "logs", "Client.txt"))
	}
	for _, lib := range steamLibraries() {
		found = append(found, filepath.Join(lib, "steamapps", "common", "Path of Exile 2", "logs", "Client.txt"))
	}
	for _, base := range []string{`C:\Program Files (x86)`, `C:\Program Files`, `D:\Program Files (x86)`, `D:\Games`, `D:\`, `E:\`} {
		found = append(found, filepath.Join(base, "Grinding Gear Games", "Path of Exile 2", "logs", "Client.txt"))
	}
	best, bestT := "", time.Time{}
	seen := map[string]bool{}
	for _, p := range found {
		if seen[p] || !isFile(p) {
			continue
		}
		seen[p] = true
		if st, err := os.Stat(p); err == nil && (best == "" || st.ModTime().After(bestT)) {
			best, bestT = p, st.ModTime()
		}
	}
	return best
}
