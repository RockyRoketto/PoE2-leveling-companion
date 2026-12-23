"""Применение строк лога к состоянию."""
from learn import learn
from parsers import common, match_death, match_level, match_zone
from state import CHARS, STATE, push_state


# первая локация игры: побывав дальше, туда попадает только новый персонаж
START_AREA = "G1_1"
KEYS = ("level", "cls", "deaths", "seen", "alloc", "fresh")


def save_char():
    if STATE["name"] is not None:
        CHARS[STATE["name"]] = {k: STATE[k] for k in KEYS}


def switch_char(name):
    """Делает персонажа текущим; новый безымянный просто получает имя."""
    save_char()
    if name in CHARS:
        STATE.update(CHARS[name])
    elif STATE["name"] is not None:
        STATE.update(level=None, cls=None, deaths=0, alloc=[], fresh=0,
                     seen=[STATE["area_id"]] if STATE["area_id"] else [])
    STATE.update(name=name, new=False)


def new_char():
    """Чистый персонаж: имя появится в логе только на 2 уровне или при смерти."""
    save_char()
    STATE.update(name=None, cls=None, level=1, deaths=0, seen=[], alloc=[], fresh=0, new=True)


def pick_char(name, level=0, cls=None, alloc=(), deaths=0):
    """Ручной выбор: при возврате на старого персонажа лог молчит.
    Незнакомое этому логу имя берётся из запроса, если в нём есть уровень."""
    if name not in CHARS and name != STATE["name"]:
        if not 0 < len(name) <= 64 or not 1 <= level <= 100:
            return False
        CHARS[name] = {"level": level, "cls": cls or None, "deaths": max(deaths, 0), "seen": [],
                       "alloc": [str(x) for x in alloc], "fresh": 0}
    if name != STATE["name"]:
        switch_char(name)
        push_state()
    return True


def process_lines(lines, silent):
    changed = False
    for line in lines:
        lv = match_level(line)
        if lv and 1 <= lv[2] <= 100:
            name, cls, lvl = lv
            me = STATE["name"]
            # чужие имена (группа) пропускаем: новый персонаж всегда начинает с 2 уровня
            if (me is None and not STATE["new"]) or name == me or name in CHARS or lvl == 2:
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
            if (m.group(2) == START_AREA and (STATE["level"] or 0) >= 2
                    and any(a != START_AREA for a in STATE["seen"])):
                new_char()
            STATE["area_level"] = int(m.group(1))
            STATE["area_id"] = m.group(2)
            if m.group(2) not in STATE["seen"]:
                STATE["seen"].append(m.group(2))
            changed = True
            continue
        who = match_death(line)
        if who and (who == STATE["name"] or who in CHARS
                    or (STATE["new"] and STATE["area_id"] == START_AREA)):
            if who != STATE["name"]:
                switch_char(who)
            STATE["deaths"] += 1
            changed = True
            continue
        learn(line)
    if changed and not silent:
        push_state()
