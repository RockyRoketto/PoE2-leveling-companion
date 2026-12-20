"""Проверка пакета данных: схема, обязательные поля, счётчики не упали резко."""
import json
import os

MIN_RATIO = 0.9  # новый пакет не должен быть меньше 90% предыдущего по числу записей

# файл -> (тип корня, обязательные поля записи или None, функция подсчёта)
SPEC = {
    "gems.json": (list, ("id", "name", "effect", "type", "str", "dex", "int", "support"), len),
    "items.json": (dict, None, len),
    "skills.json": (dict, ("ru", "i", "lv", "d"), len),
    "world.json": (dict, None, lambda o: len(o.get("zones", {}))),
    "tree.json": (dict, None, lambda o: len(o.get("nodes", {}))),
    "pro.json": (dict, None, lambda o: len(o.get("gems", []))),
}
ROOT_KEYS = {
    "world.json": ("acts", "zones"),
    "tree.json": ("root", "route", "info", "pass", "nodes", "edges", "ids"),
    "pro.json": ("gems", "req", "mon"),
}
ZONE_KEYS = ("n", "s", "a", "l", "t", "w", "b", "o", "c")
PRO_GEM_KEYS = ("en", "ru", "tags", "tier")


def _first(o):
    return next(iter(o if isinstance(o, list) else o.values()), None)


def load_all(folder):
    """Читает все файлы пакета; возвращает (данные, ошибки)."""
    data, errs = {}, []
    for name in SPEC:
        try:
            with open(os.path.join(folder, name), encoding="utf-8") as f:
                data[name] = json.load(f)
        except (OSError, ValueError) as e:
            errs.append("%s: не читается (%s)" % (name, type(e).__name__))
    return data, errs


def counts(data):
    return {n: SPEC[n][2](o) for n, o in data.items() if n in SPEC}


def validate(folder, previous=None):
    """Список ошибок; пустой список = пакет годен. previous: счётчики прошлого пакета."""
    data, errs = load_all(folder)
    for name, o in data.items():
        kind, fields, cnt = SPEC[name]
        if not isinstance(o, kind):
            errs.append("%s: корень должен быть %s" % (name, kind.__name__))
            continue
        for k in ROOT_KEYS.get(name, ()):
            if k not in o:
                errs.append("%s: нет ключа %s" % (name, k))
        if not cnt(o):
            errs.append("%s: пусто" % name)
            continue
        if fields:
            for e in (o if isinstance(o, list) else list(o.values())):
                miss = [k for k in fields if not isinstance(e, dict) or k not in e]
                if miss:
                    errs.append("%s: у записи нет полей %s" % (name, ",".join(miss)))
                    break
    errs += _deep(data)
    if previous:
        now = counts(data)
        for n, was in previous.items():
            if n in now and was and now[n] < was * MIN_RATIO:
                errs.append("%s: записей %d вместо %d (упало больше чем на %d%%)"
                            % (n, now[n], was, round((1 - MIN_RATIO) * 100)))
    return errs


def _deep(data):
    errs = []
    w = data.get("world.json")
    if isinstance(w, dict) and isinstance(w.get("zones"), dict):
        z = _first(w["zones"])
        if z is not None and any(k not in z for k in ZONE_KEYS):
            errs.append("world.json: у зоны не хватает полей")
    p = data.get("pro.json")
    if isinstance(p, dict) and isinstance(p.get("gems"), list) and p["gems"]:
        if any(k not in p["gems"][0] for k in PRO_GEM_KEYS):
            errs.append("pro.json: у гема не хватает полей")
    t = data.get("tree.json")
    if isinstance(t, dict) and isinstance(t.get("nodes"), dict) and isinstance(t.get("edges"), list):
        nodes = t["nodes"]
        if any(str(a) not in nodes or str(b) not in nodes for a, b in t["edges"][:2000]):
            errs.append("tree.json: ребро ведёт в несуществующий узел")
        ids = set(map(str, (t.get("ids") or {}).values()))
        lost = [n for r in t.get("route", []) for n in r[2] if str(n) not in ids]
        if lost:
            errs.append("tree.json: у узлов маршрута нет id (%d)" % len(lost))
    return errs
