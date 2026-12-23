"""Применение строк лога к состоянию."""
import found
from learn import learn
from parsers import common, match_death, match_level, match_zone
from state import CHARS, NAMES, RECENT, STATE, push_state


# первая локация игры: побывав дальше, туда попадает только новый персонаж
START_AREA = "G1_1"
KEYS = ("level", "cls", "deaths", "seen", "alloc", "fresh", "maps", "map_ids")
MAX_MAPS = 20


def is_map(area):
    return area.startswith("Map")


def enter_map(area, level, seed):
    """Тот же id и seed: вернулись в ту же карту. Считаются только новые."""
    run = {"id": area, "level": level, "seed": seed, "deaths": 0}
    fresh, out = True, []
    for m in STATE["maps"]:
        if seed and m["id"] == area and m["seed"] == seed:
            run["deaths"], fresh = m["deaths"], False
        else:
            out.append(m)
    STATE["maps"] = (out + [run])[-MAX_MAPS:]
    STATE["map_count"] += fresh
    if area not in STATE["map_ids"]:
        STATE["map_ids"] = STATE["map_ids"] + [area]


def map_death():
    if STATE["maps"] and is_map(STATE["area_id"] or ""):
        last = STATE["maps"][-1]
        STATE["maps"] = STATE["maps"][:-1] + [dict(last, deaths=last["deaths"] + 1)]


def save_char():
    if STATE["name"] is not None:
        CHARS[STATE["name"]] = {k: STATE[k] for k in KEYS}


def switch_char(name):
    """Делает персонажа текущим; новый безымянный просто получает имя."""
    save_char()
    if name in CHARS:
        STATE.update(CHARS[name])
    elif STATE["name"] is not None:
        area = STATE["area_id"]
        STATE.update(level=None, cls=None, deaths=0, alloc=[], fresh=0, maps=[], map_ids=[],
                     seen=[area] if area and not is_map(area) else [])
    STATE.update(name=name, new=False)


def new_char():
    """Чистый персонаж: имя появится в логе только на 2 уровне или при смерти."""
    save_char()
    STATE.update(name=None, cls=None, level=1, deaths=0, seen=[], alloc=[], fresh=0, new=True,
                 maps=[], map_ids=[])


def pick_char(name, level=0, cls=None, alloc=(), deaths=0):
    """Ручной выбор: при возврате на старого персонажа лог молчит.
    Незнакомое этому логу имя берётся из запроса, если в нём есть уровень."""
    if name not in CHARS and name != STATE["name"]:
        if not 0 < len(name) <= 64 or not 1 <= level <= 100:
            return False
        CHARS[name] = {"level": level, "cls": cls or None, "deaths": max(deaths, 0), "seen": [],
                       "alloc": [str(x) for x in alloc], "fresh": 0,
                       "maps": [], "map_ids": []}
    if name != STATE["name"]:
        switch_char(name)
        push_state()
    return True


def process_lines(lines, silent):
    changed = False
    for line in lines:
        found.line(line)
        lv = match_level(line)
        if lv and 1 <= lv[2] <= 100:
            name, cls, lvl = lv
            NAMES.add(name)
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
        if common.RE_SESSION.search(line):
            STATE["map_count"] = 0
            continue
        m = common.RE_AREA.search(line)
        if m:
            if (m.group(2) == START_AREA and (STATE["level"] or 0) >= 2
                    and any(a != START_AREA for a in STATE["seen"])):
                new_char()
            STATE["area_level"] = int(m.group(1))
            STATE["area_id"] = m.group(2)
            RECENT.append("%s (%s)" % (m.group(2), m.group(1)))
            del RECENT[:-15]
            if is_map(m.group(2)):
                enter_map(m.group(2), int(m.group(1)), m.group(3) or "")
            elif m.group(2) not in STATE["seen"]:
                STATE["seen"].append(m.group(2))
            changed = True
            continue
        who = match_death(line)
        if who:
            NAMES.add(who)
        if who and (who == STATE["name"] or who in CHARS
                    or (STATE["new"] and STATE["area_id"] == START_AREA)):
            if who != STATE["name"]:
                switch_char(who)
            STATE["deaths"] += 1
            map_death()
            changed = True
            continue
        learn(line)
    if changed and not silent:
        push_state()
