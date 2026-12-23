package helper

import (
	"encoding/json"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"unicode/utf8"
)

// What the game shows that our data lacks or contradicts, kept in found.json until reported.
// Keep in step with helper/found.py.
const (
	foundFile    = "found.json"
	maxFound     = 100 // areas, levels, passives each
	maxItems     = 20
	maxSpecial   = 10
	maxItemRunes = 4000
)

var (
	// lines of the client itself; chat has a name between the tag and the text
	reGameLine = regexp.MustCompile(`^\S+ \S+ \d+ \S+ \[[A-Z]+ Client \d+\] (?:Generating level|\[SCENE\]|: )`)
	reFoundAl  = regexp.MustCompile(`^\S+ \S+ \d+ \S+ \[[A-Z]+ Client \d+\] (?:: )?Successfully allocated passive skill id: ([A-Za-z0-9_]{1,64})(?:, *(?:name: *)?(.*))?$`)
	// a waystone and the trial keys are wanted even when the page reads them
	reSpecial = regexp.MustCompile(`(?i)waystone|barya|ultimatum|путевой камень|путевые камни|бари|барь|ультиматум`)
	rePrivate = regexp.MustCompile(`(?i)^(?:note|примечание):|~(?:price|b/o)`)
)

// Known is the part of our data the log is compared with.
type Known struct {
	Zones    map[string]Zone
	Maps     map[string]bool
	Passives map[string]bool
}

type Zone struct {
	L int `json:"l"`
	T int `json:"t"`
}

type foundArea struct {
	Level int    `json:"level"`
	Name  string `json:"name,omitempty"`
}

type foundLevel struct {
	Data int `json:"data"`
	Log  int `json:"log"`
}

type foundItem struct {
	Special bool   `json:"special"`
	Text    string `json:"text"`
}

type foundData struct {
	Areas    map[string]foundArea  `json:"areas"`
	Levels   map[string]foundLevel `json:"levels"`
	Passives map[string]string     `json:"passives"`
	Items    []foundItem           `json:"items"`
}

// Found collects it. A nil *Found does nothing.
type Found struct {
	mu      sync.Mutex
	path    string
	known   func() *Known // nil result: no data, nothing is unknown
	d       foundData
	pending string // unknown area waiting for its name
}

func NewFound(dir string, known func() *Known) *Found {
	f := &Found{known: known}
	if dir != "" {
		f.path = filepath.Join(dir, foundFile)
		if b, err := os.ReadFile(f.path); err == nil && len(b) < 1<<20 {
			_ = json.Unmarshal(b, &f.d)
		}
	}
	if f.d.Areas == nil {
		f.d.Areas = map[string]foundArea{}
	}
	if f.d.Levels == nil {
		f.d.Levels = map[string]foundLevel{}
	}
	if f.d.Passives == nil {
		f.d.Passives = map[string]string{}
	}
	return f
}

func (f *Found) saveLocked() {
	if f.path == "" {
		return
	}
	b, _ := json.Marshal(f.d)
	_ = os.MkdirAll(filepath.Dir(f.path), 0o755)
	if os.WriteFile(f.path+".new", b, 0o644) == nil {
		_ = os.Rename(f.path+".new", f.path)
	}
}

func isTrial(id string) bool {
	return strings.HasPrefix(id, "Sanctum_") || strings.HasPrefix(id, "G2_13") || strings.HasPrefix(id, "G3_10")
}

func (k *Known) unknownArea(id string) bool {
	_, zone := k.Zones[id]
	return !zone && !k.Maps[id] && !strings.HasPrefix(id, "Hideout") && !strings.HasPrefix(id, "Sanctum_")
}

// levelDiffers: a map level comes from the waystone, a trial level from the item.
func (k *Known) levelDiffers(id string, level int) (int, bool) {
	z, ok := k.Zones[id]
	return z.L, ok && z.L > 0 && z.L != level && !isMapArea(id) && !isTrial(id) && !strings.HasPrefix(id, "Hideout")
}

// Line looks at one client log line.
func (f *Found) Line(line string) {
	if f == nil {
		return
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	if m := reFoundAl.FindStringSubmatch(line); m != nil {
		k := f.known()
		if k == nil || k.Passives[m[1]] || len(f.d.Passives) >= maxFound {
			return
		}
		if _, ok := f.d.Passives[m[1]]; !ok {
			f.d.Passives[m[1]] = clip(strings.TrimSpace(NewScrubber(nil).Text(m[2])), 60)
			f.saveLocked()
		}
		return
	}
	if !reGameLine.MatchString(line) {
		return
	}
	if m := reArea.FindStringSubmatch(line); m != nil {
		f.areaLocked(m[2], atoi(m[1]))
		return
	}
	if f.pending == "" {
		return
	}
	name, ok := matchZone(line)
	if m := reScene.FindStringSubmatch(line); m != nil {
		name, ok = trim(m[1]), !reSkipScene.MatchString(trim(m[1]))
	}
	if ok {
		a := f.d.Areas[f.pending]
		a.Name = clip(NewScrubber(nil).Text(name), 80)
		f.d.Areas[f.pending], f.pending = a, ""
		f.saveLocked()
	}
}

func (f *Found) areaLocked(id string, level int) {
	f.pending = ""
	k := f.known()
	if k == nil || !reCode.MatchString(id) {
		return
	}
	if k.unknownArea(id) {
		a, ok := f.d.Areas[id]
		if !ok && len(f.d.Areas) >= maxFound {
			return
		}
		if a.Name == "" {
			f.pending = id
		}
		if !ok {
			f.d.Areas[id] = foundArea{Level: level}
			f.saveLocked()
		}
		return
	}
	if want, diff := k.levelDiffers(id, level); diff {
		old, ok := f.d.Levels[id]
		if (ok && old == foundLevel{want, level}) || (!ok && len(f.d.Levels) >= maxFound) {
			return
		}
		f.d.Levels[id] = foundLevel{want, level}
		f.saveLocked()
	}
}

// cleanItem returns the item text without the player's notes, or "" if this is not surely a game item.
func cleanItem(text string) string {
	lines := strings.Split(strings.ReplaceAll(strings.TrimSpace(text), "\r", ""), "\n")
	if len(lines) < 3 || utf8.RuneCountInString(text) > maxItemRunes {
		return ""
	}
	first, second := lines[0], lines[1]
	if !(strings.HasPrefix(first, "Item Class:") && strings.HasPrefix(second, "Rarity:") ||
		strings.HasPrefix(first, "Класс предмета:") && strings.HasPrefix(second, "Редкость:")) {
		return ""
	}
	out, separated := []string{}, false
	for _, l := range lines {
		l = strings.TrimSpace(l)
		if utf8.RuneCountInString(l) > 200 {
			return ""
		}
		separated = separated || l == "--------"
		if l == "" || rePrivate.MatchString(l) || (l == "--------" && len(out) > 0 && out[len(out)-1] == l) {
			continue
		}
		out = append(out, l)
	}
	if !separated {
		return ""
	}
	return strings.TrimSuffix(strings.Join(out, "\n"), "\n--------")
}

func isSpecial(item string) bool {
	head := strings.SplitN(item, "\n", 6)
	if len(head) > 5 {
		head = head[:5]
	}
	return reSpecial.MatchString(strings.Join(head, "\n"))
}

// Item keeps an item text. onlySpecial: from the clipboard, where the page has not judged it yet.
func (f *Found) Item(text string, onlySpecial bool) {
	if f == nil {
		return
	}
	t := cleanItem(text)
	if t == "" || (onlySpecial && !isSpecial(t)) {
		return
	}
	t = NewScrubber(nil).Text(t)
	special := isSpecial(t)
	// for a waystone the numbers matter, other items differ only in rolls
	key := func(s string) string {
		if isSpecial(s) {
			return s
		}
		return reDigits.ReplaceAllString(s, "#")
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	n, first := 0, -1
	for i, it := range f.d.Items {
		if key(it.Text) == key(t) {
			return
		}
		if it.Special == special {
			n++
			if first < 0 {
				first = i
			}
		}
	}
	if max := map[bool]int{true: maxSpecial, false: maxItems}[special]; n >= max {
		f.d.Items = append(f.d.Items[:first], f.d.Items[first+1:]...) // the oldest of its kind goes
	}
	f.d.Items = append(f.d.Items, foundItem{special, t})
	f.saveLocked()
}
