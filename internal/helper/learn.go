package helper

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
)

var (
	reDigits = regexp.MustCompile(`\d+`)
	reChat   = regexp.MustCompile(`\] [#$%&@]`)
	reCyr    = regexp.MustCompile(`[А-Яа-я]`)
)

// Learner collects lines the parsers did not recognise, to tune patterns later.
type Learner struct {
	dir  string
	mu   sync.Mutex
	logs map[string]bool
	mods map[string]bool
}

func NewLearner(dir string) *Learner {
	return &Learner{dir: dir, logs: map[string]bool{}, mods: map[string]bool{}}
}

func (l *Learner) write(name, line string) {
	if l.dir == "" {
		return
	}
	_ = os.MkdirAll(l.dir, 0o755)
	f, err := os.OpenFile(filepath.Join(l.dir, name), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	defer f.Close()
	_, _ = f.WriteString(line + "\n")
}

// LearnMod keeps item lines the page did not understand (no digits, no duplicates).
func (l *Learner) LearnMod(line string) {
	line = trim(line)
	key := reDigits.ReplaceAllString(line, "#")
	l.mu.Lock()
	defer l.mu.Unlock()
	if line == "" || l.mods[key] || len(l.mods) > 500 {
		return
	}
	l.mods[key] = true
	l.write("learn_mods.log", line)
}

// Learn keeps unrecognised client log lines (chat is never saved).
func (l *Learner) Learn(line string) {
	if !strings.Contains(line, "[INFO Client") || reChat.MatchString(line) {
		return
	}
	system := strings.Contains(line, "] : ")
	if !system && !(reCyr.MatchString(line) && ruCyr.MatchString(line)) {
		return
	}
	rest := line
	if i := strings.Index(line, "] : "); i >= 0 {
		rest = line[i+4:]
	}
	key := reDigits.ReplaceAllString(rest, "#")
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.logs[key] || len(l.logs) > 300 {
		return
	}
	l.logs[key] = true
	l.write("learn.log", trim(line))
}
