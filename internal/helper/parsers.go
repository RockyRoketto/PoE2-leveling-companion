package helper

import "regexp"

// Log line patterns by locale. An unknown line simply does not match.
var (
	reScene     = regexp.MustCompile(`\[SCENE\] Set Source \[([^\]]+)\]`)
	reSkipScene = regexp.MustCompile(`(?i)^\((?:null|unknown)\)$|^(?:Акт|Act) \d+$`)
	reArea      = regexp.MustCompile(`Generating level (\d+) area "([^"]+)"(?: with seed (\d+))?`)
	reSession   = regexp.MustCompile(`\*{5} LOG FILE OPENING`)
	reAlloc     = regexp.MustCompile(`Successfully (un|de)?-?allocated passive skill id: ([^,\s]+)`)
	commonOld   = []string{"allocated passive", "Generating level", "LOG FILE OPENING"}

	enLevel = regexp.MustCompile(`\] : (.+?) \(([^()]+)\) is now level (\d+)`)
	enZone  = regexp.MustCompile(`\] : You have entered (.+?)\.?\s*$`)
	enDeath = regexp.MustCompile(`\] : (.+?) has been slain\.`)
	enOld   = []string{"is now level", "has been slain"}

	ruLevelA = regexp.MustCompile(`\] : (.+?) \(([^()]+)\) \D*?(\d+)\D{0,4}\s*уров`)
	ruLevelB = regexp.MustCompile(`\] : (.+?) \(([^()]+)\) \D*?уров\pL*\D{0,6}(\d+)`)
	ruZone   = regexp.MustCompile(`\] : Вы (?:вошли|входите) в (?:область |зону |локацию )?(.+?)\.?\s*$`)
	ruDeath  = regexp.MustCompile(`\] : (.+?) (?:погибла|погиб|был повержен|была повержена)(?:[^\pL]|$)`)
	ruCyr    = regexp.MustCompile(`(?i)уров|област|вош|погиб|убит|достиг`)
	ruOld    = []string{"достигает", "повержен", "погиб"}
)

var oldKeys = func() [][]byte {
	var out [][]byte
	for _, l := range [][]string{commonOld, enOld, ruOld} {
		for _, k := range l {
			out = append(out, []byte(k))
		}
	}
	return out
}()

func matchLevel(line string) (name, cls string, lvl int, ok bool) {
	m := enLevel.FindStringSubmatch(line)
	if m == nil {
		if m = ruLevelA.FindStringSubmatch(line); m == nil {
			m = ruLevelB.FindStringSubmatch(line)
		}
	}
	if m == nil {
		return
	}
	n := 0
	for _, c := range m[3] {
		n = n*10 + int(c-'0')
		if n > 1_000_000 {
			break
		}
	}
	return m[1], m[2], n, true
}

func matchZone(line string) (string, bool) {
	m := enZone.FindStringSubmatch(line)
	if m == nil {
		m = ruZone.FindStringSubmatch(line)
	}
	if m == nil {
		return "", false
	}
	return trim(m[1]), true
}

func matchDeath(line string) (string, bool) {
	m := enDeath.FindStringSubmatch(line)
	if m == nil {
		m = ruDeath.FindStringSubmatch(line)
	}
	if m == nil {
		return "", false
	}
	return m[1], true
}
