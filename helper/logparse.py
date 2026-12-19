"""Применение строк лога к состоянию."""
from learn import learn
from parsers import common, match_death, match_level, match_zone
from state import CHARS, STATE, push_state


def switch_char(name):
    me = STATE["name"]
    keys = ("level", "cls", "deaths", "seen", "alloc", "fresh")
    if me is not None:
        CHARS[me] = {k: STATE[k] for k in keys}
        STATE.update(CHARS.get(name) or {"level": None, "cls": None, "deaths": 0, "alloc": [], "fresh": 0,
                                         "seen": [STATE["area_id"]] if STATE["area_id"] else []})
    STATE["name"] = name


def process_lines(lines, silent):
    changed = False
    for line in lines:
        lv = match_level(line)
        if lv and 1 <= lv[2] <= 100:
            name, cls, lvl = lv
            me = STATE["name"]
            # чужие имена (группа) пропускаем: новый персонаж всегда начинает с 2 уровня
            if me is None or name == me or name in CHARS or lvl == 2:
                if name != me:
                    switch_char(name)
                if lvl != STATE["level"]:
                    STATE["fresh"] = 0
                STATE["cls"], STATE["level"] = cls, lvl
                changed = True
            continue
        m = common.RE_ALLOC.search(line)
        if m:
            pid = m.group(2)
            STATE["alloc"] = [x for x in STATE["alloc"] if x != pid]
            if not m.group(1):
                STATE["alloc"].append(pid)
                STATE["fresh"] += 1
            changed = True
            continue
        zone = match_zone(line)
        if zone is not None:
            STATE["zone"] = zone
            changed = True
            continue
        m = common.RE_SCENE.search(line)
        if m:
            name = m.group(1).strip()
            if not common.RE_SKIP_SCENE.search(name):
                STATE["zone"] = name
                changed = True
            continue
        m = common.RE_AREA.search(line)
        if m:
            STATE["area_level"] = int(m.group(1))
            STATE["area_id"] = m.group(2)
            if m.group(2) not in STATE["seen"]:
                STATE["seen"].append(m.group(2))
            changed = True
            continue
        who = match_death(line)
        if who and STATE["name"] and who == STATE["name"]:
            STATE["deaths"] += 1
            changed = True
            continue
        learn(line)
    if changed and not silent:
        push_state()
