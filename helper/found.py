"""Чего нет в наших данных или что с ними не совпало; копится в found.json до отчёта. Пара internal/helper/found.go."""
import json
import os
import re
import threading

import dataupdate
from config import DATA
from parsers import common, match_zone
from scrub import Scrubber

FILE = "found.json"
MAX_FOUND, MAX_ITEMS, MAX_SPECIAL, MAX_ITEM_LEN = 100, 20, 10, 4000
RE_GAME_LINE = re.compile(r"^\S+ \S+ \d+ \S+ \[[A-Z]+ Client \d+\] (?:Generating level|\[SCENE\]|: )")
RE_ALLOC = re.compile(r"^\S+ \S+ \d+ \S+ \[[A-Z]+ Client \d+\] (?:: )?Successfully allocated passive skill id: "
                      r"([A-Za-z0-9_]{1,64})(?:, *(?:name: *)?(.*))?$")
# путевой камень и ключи испытаний нужны, даже когда страница их читает
RE_SPECIAL = re.compile(r"waystone|barya|ultimatum|путевой камень|путевые камни|бари|барь|ультиматум", re.I)
RE_PRIVATE = re.compile(r"^(?:note|примечание):|~(?:price|b/o)", re.I)

FOLDER = None  # пока не задана, ничего не собирается (тесты и превью)
LOCK = threading.RLock()
DB = {"areas": {}, "levels": {}, "passives": {}, "items": []}
CACHE = {}
PENDING = None


def start(folder):
    global FOLDER, PENDING
    with LOCK:
        FOLDER, PENDING = folder, None
        DB.update(areas={}, levels={}, passives={}, items=[])
        try:
            with open(os.path.join(folder, FILE), encoding="utf-8") as f:
                old = json.load(f)
            DB.update({k: v for k, v in old.items() if k in DB and type(v) is type(DB[k])})
        except (OSError, ValueError, TypeError, AttributeError):
            pass


def save():
    try:
        path = os.path.join(FOLDER, FILE)
        with open(path + ".new", "w", encoding="utf-8") as f:
            json.dump(DB, f, ensure_ascii=False)
        os.replace(path + ".new", path)
    except OSError:
        pass


def known():
    """(зоны, карты, пассивки) из рабочих данных; None: данных нет, тогда ничего не незнакомо."""
    folder = dataupdate.ACTIVE["dir"]
    at = (folder, dataupdate.info().get("version"))
    if at not in CACHE:
        def read(name):
            path = os.path.join(folder, name)
            with open(path if os.path.isfile(path) else os.path.join(DATA, name), encoding="utf-8") as f:
                return json.load(f)
        try:
            end = read("endgame.json")
            zones, maps, ids = read("world.json")["zones"], set(end["maps"]), set(read("tree.json")["ids"])
            if not (zones and maps and ids):
                return None
            maps.update(i for s in end.get("chain", []) for i in s.get("ids", []))
        except (OSError, ValueError, KeyError, TypeError):
            return None
        CACHE.clear()
        CACHE[at] = (zones, maps, ids)
    return CACHE[at]


def unknown_area(k, area):
    return area not in k[0] and area not in k[1] and not area.startswith(("Hideout", "Sanctum_"))


def level_differs(k, area, level):
    """Уровень из данных, если он не тот. Карты и испытания берут уровень из предмета."""
    want = k[0].get(area, {}).get("l", 0)
    if want > 0 and want != level and not area.startswith(("Map", "Hideout", "Sanctum_", "G2_13", "G3_10")):
        return want
    return None


def line(text):
    global PENDING
    if FOLDER is None:
        return
    with LOCK:
        m = RE_ALLOC.match(text)
        if m:
            k = known()
            pid = m.group(1)
            if k and pid not in k[2] and pid not in DB["passives"] and len(DB["passives"]) < MAX_FOUND:
                DB["passives"][pid] = Scrubber([]).text(m.group(2) or "").strip()[:60]
                save()
            return
        if not RE_GAME_LINE.match(text):
            return
        m = common.RE_AREA.search(text)
        if m:
            area_event(m.group(2), int(m.group(1)))
            return
        if PENDING is None:
            return
        name = match_zone(text)
        scene = common.RE_SCENE.search(text)
        if scene:
            name = scene.group(1).strip()
            if common.RE_SKIP_SCENE.search(name):
                name = None
        if name is not None:
            DB["areas"][PENDING]["name"] = Scrubber([]).text(name)[:80]
            PENDING = None
            save()


def area_event(area, level):
    global PENDING
    PENDING = None
    k = known()
    if k is None or not re.fullmatch(r"[A-Za-z0-9_]{1,64}", area):
        return
    if unknown_area(k, area):
        old = DB["areas"].get(area)
        if old is None and len(DB["areas"]) >= MAX_FOUND:
            return
        if not (old or {}).get("name"):
            PENDING = area
        if old is None:
            DB["areas"][area] = {"level": level}
            save()
        return
    want = level_differs(k, area, level)
    new = {"data": want, "log": level}
    if want and DB["levels"].get(area) != new and (area in DB["levels"] or len(DB["levels"]) < MAX_FOUND):
        DB["levels"][area] = new
        save()


def clean_item(text):
    """Текст предмета без заметок игрока; пусто, если это не точно предмет из игры."""
    lines = text.strip().replace("\r", "").split("\n")
    if len(lines) < 3 or len(text) > MAX_ITEM_LEN:
        return ""
    if not (lines[0].startswith("Item Class:") and lines[1].startswith("Rarity:")
            or lines[0].startswith("Класс предмета:") and lines[1].startswith("Редкость:")):
        return ""
    out, separated = [], False
    for x in (l.strip() for l in lines):
        if len(x) > 200:
            return ""
        separated = separated or x == "--------"
        if not x or RE_PRIVATE.search(x) or (x == "--------" and out and out[-1] == x):
            continue
        out.append(x)
    if not separated:
        return ""
    if out[-1] == "--------":
        out.pop()
    return "\n".join(out)


def is_special(text):
    return bool(RE_SPECIAL.search("\n".join(text.split("\n")[:5])))


def item(text, only_special=False):
    """only_special: из буфера, страница его ещё не оценила."""
    t = clean_item(text)
    if FOLDER is None or not t or (only_special and not is_special(t)):
        return
    t = Scrubber([]).text(t)
    special = is_special(t)

    def key(s):  # у путевого камня числа важны, прочие предметы отличаются только роллами
        return s if is_special(s) else re.sub(r"\d+", "#", s)

    with LOCK:
        if any(key(x["text"]) == key(t) for x in DB["items"]):
            return
        same = [i for i, x in enumerate(DB["items"]) if x["special"] == special]
        if len(same) >= (MAX_SPECIAL if special else MAX_ITEMS):
            del DB["items"][same[0]]  # уходит самый старый того же вида
        DB["items"].append({"special": special, "text": t})
        save()


def blocks(s):
    """Что всё ещё незнакомо с нынешними данными, очищенное ещё раз: список (заголовок, строки)."""
    with LOCK:
        k = known() if FOLDER is not None else None
        areas = ["%s (%d) %s" % (i, a["level"], s.text(a.get("name", "")))
                 for i, a in sorted(DB["areas"].items()) if k is None or unknown_area(k, i)]
        levels = []
        for i, v in sorted(DB["levels"].items()):
            want = level_differs(k, i, v["log"]) if k else v["data"]
            if want:
                levels.append("%s: data %d, log %d" % (i, want, v["log"]))
        passives = [("%s %s" % (i, s.text(n))).strip() for i, n in sorted(DB["passives"].items())
                    if k is None or i not in k[2]]
        items = [s.text(x["text"]) for special in (True, False)
                 for x in reversed(DB["items"]) if x["special"] == special]
    out = [(h, [a.strip() for a in lines]) for h, lines in
           (("Unknown areas", areas), ("Area level differs", levels), ("Unknown passives", passives)) if lines]
    return out + [("Item", [t]) for t in items]
