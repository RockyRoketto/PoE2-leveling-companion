package helper

import (
	"os"
	"regexp"
	"strings"
	"unicode"
)

// Cleaning of everything that goes into a public report. Keep in step with helper/scrub.py.
var (
	// a path may contain spaces, so it takes the rest of the line
	rePath   = regexp.MustCompile(`(?i)(?:file:/+|\b[a-z]:[\\/]|\\\\|%[a-z]+%|/(?:users|home)/)[^"<>|\r\n]*`)
	reLocal  = regexp.MustCompile(`https?://(?:127\.0\.0\.1|localhost):\d+/`)
	reMail   = regexp.MustCompile(`[^\s<>()"',;]+@[^\s<>()"',;]+\.[^\s<>()"',;]+`)
	reURL    = regexp.MustCompile(`(?i)(?:\b(?:https?|wss?|ftp)://|\bwww\.)[^\s"'<>)]+`)
	reDomain = regexp.MustCompile(`(?i)\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|ru|gg|io|in|tw|me|tv)\b(?:/[^\s"'<>)]*)?`)
	reIPv4   = regexp.MustCompile(`\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b`)
	reIPv6   = regexp.MustCompile(`(?i)\b(?:[0-9a-f]{1,4}:){3,7}[0-9a-f]{1,4}\b|(?:\b(?:[0-9a-f]{1,4}:)*[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?`)
	reWord   = regexp.MustCompile(`[\p{L}\p{N}_]+`)

	// a system message about other people: a name may stand anywhere in it
	reSocial = regexp.MustCompile(`(?i)party|invit|trade|friend|guild|afk|dnd|auto-?reply|whisper|online|offline|ignor|групп|отряд|приглаш|обмен|торг|друг|друз|гильди|ответ|в сети|игнор|player|игрок|duel|дуэл`)
	reSystem = regexp.MustCompile(`^(?:\S+ \S+ \d+ \S+ )?\[[A-Z]+ Client \d+\] : (.*)$`)
)

// first words of game messages that cannot be a character name
var safeStart = map[string]bool{}

func init() {
	for _, w := range strings.Fields("you your the a an this that there these not cannot can failed item items no trial waystone map atlas passive skill gem " +
		"вы вам ваш ваша ваше ваши не нельзя невозможно этот эта это эти предмет умение испытание карта путевой атлас пассивное камень получено получен получена ошибка для недостаточно") {
		safeStart[w] = true
	}
}

// Scrubber removes names, paths, addresses. names: lower case words to hide.
type Scrubber struct{ names map[string]bool }

func NewScrubber(names []string) *Scrubber {
	s := &Scrubber{names: map[string]bool{}}
	for _, n := range append(names, os.Getenv("USERNAME"), os.Getenv("COMPUTERNAME")) {
		for _, w := range reWord.FindAllString(n, -1) {
			if len([]rune(w)) >= 3 {
				s.names[strings.ToLower(w)] = true
			}
		}
	}
	return s
}

// Text cleans any free text: the note, page errors, item lines.
func (s *Scrubber) Text(t string) string {
	t = reLocal.ReplaceAllString(t, "")
	t = reMail.ReplaceAllString(t, "<mail>")
	t = reURL.ReplaceAllString(t, "<link>")
	t = rePath.ReplaceAllString(t, "<path>")
	t = reIPv4.ReplaceAllString(t, "<ip>")
	t = reIPv6.ReplaceAllString(t, "<ip>")
	t = reDomain.ReplaceAllString(t, "<link>")
	return reWord.ReplaceAllStringFunc(t, func(w string) string {
		if s.names[strings.ToLower(w)] {
			return "<name>"
		}
		return w
	})
}

// LogLine takes a line of learn.log and returns the message safe to publish, or "".
// Only system messages are taken: the rest may be local chat. Every word that could be
// a name (capitalised, odd letters, the first word unless known) is masked.
func (s *Scrubber) LogLine(line string) string {
	m := reSystem.FindStringSubmatch(strings.TrimSpace(line))
	if m == nil {
		return ""
	}
	msg := strings.TrimSpace(m[1])
	if msg == "" || len([]rune(msg)) > 200 || strings.ContainsAny(msg, "\"«»“”@") || reSocial.MatchString(msg) {
		return ""
	}
	msg = s.Text(msg)
	cyr := strings.IndexFunc(msg, func(r rune) bool { return unicode.Is(unicode.Cyrillic, r) }) >= 0
	var b strings.Builder
	last, first, kept := 0, true, 0
	for _, at := range reWord.FindAllStringIndex(msg, -1) {
		b.WriteString(msg[last:at[0]])
		w := msg[at[0]:at[1]]
		last = at[1]
		tag := at[0] > 0 && msg[at[0]-1] == '<' && at[1] < len(msg) && msg[at[1]] == '>'
		before := strings.TrimRight(msg[:at[0]], " ")
		start := first || strings.HasSuffix(before, ".") || strings.HasSuffix(before, ":")
		first = false
		switch {
		case tag, isNumber(w) && len(w) < 6:
			b.WriteString(w)
		case start && safeStart[strings.ToLower(w)], !start && !suspicious(w, cyr):
			b.WriteString(w)
			kept++
		default:
			b.WriteString("…")
		}
	}
	b.WriteString(msg[last:])
	if kept == 0 {
		return "" // nothing left to learn from
	}
	return b.String()
}

func isNumber(w string) bool {
	return strings.IndexFunc(w, func(r rune) bool { return !unicode.IsDigit(r) }) < 0
}

// suspicious: a word inside a sentence that may be a name.
func suspicious(w string, cyrLine bool) bool {
	latin, cyr := false, false
	for _, r := range w {
		switch {
		case unicode.IsUpper(r), unicode.IsDigit(r), r == '_':
			return true
		case unicode.Is(unicode.Latin, r):
			latin = true
		case unicode.Is(unicode.Cyrillic, r):
			cyr = true
		default:
			return true
		}
	}
	return latin && (cyr || cyrLine)
}
