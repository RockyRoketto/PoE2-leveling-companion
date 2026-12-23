# Builds data/pro.json: gem numbers per level and monster tables.
# Usage: python tools/pro_data.py   (expects vendor/pob/*.lua, see fetch_sources.py)
# Numbers come from Path of Building PoE2 (MIT, see data/LICENSE-pob.md). Russian names and icons are kept from
# the previous pro.json, a new gem gets its English name; gem_ru.py and gem_icons.py fill them in afterwards.
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAXL = 20


def read(*p):
    with open(os.path.join(*p), encoding="utf-8") as f:
        return f.read()


def block(s, start):
    i = s.index("{", start)
    d = 0
    for j in range(i, len(s)):
        if s[j] == "{":
            d += 1
        elif s[j] == "}":
            d -= 1
            if not d:
                return s[i:j + 1]
    return s[i:]


def level_rows(text):
    """[n] = { ... } rows of a levels table, first MAXL of them"""
    return {int(m.group(1)): block(text, m.end() - 1)
            for m in re.finditer(r"\[(\d+)\] = \{", text) if int(m.group(1)) <= MAXL}


num = r"(-?[\d.]+)"
r2 = lambda v: round(float(v), 2)
skills = {}
for f in ("act_dex", "act_int", "act_str", "sup_dex", "sup_int", "sup_str", "other"):
    s = read(ROOT, "vendor", "pob", f + ".lua")
    for m in re.finditer(r'^skills\["([^"]+)"\] = \{', s, re.M):
        b = block(s, m.end() - 1)
        lv = re.search(r"\n\tlevels = (?=\{)", b)
        rows = level_rows(block(b, lv.end())) if lv else {}
        col = lambda k: [(lambda x: r2(x.group(1)) if x else None)(re.search(r"\b" + k + r" = " + num, rows[n])) for n in sorted(rows)]
        o = {"bm": col("baseMultiplier"), "mana": col("Mana"), "as": col("attackSpeedMultiplier"),
             "crit": col("critChance"), "spirit": col("spiritReservationFlat"), "cd": col("cooldown")}
        ss = re.search(r"\n\tstatSets = (?=\{)", b)
        if ss:
            first = block(block(b, ss.end())[1:], 0)
            st = re.search(r"\n\t\t\tstats = (?=\{)", first)
            sl = re.search(r"\n\t\t\tlevels = (?=\{)", first)
            names = re.findall(r'"([^"]+)"', block(first, st.end())) if st else []
            lo = [i for i, n in enumerate(names) if re.search(r"minimum.*_damage$", n)]
            hi = [i for i, n in enumerate(names) if re.search(r"maximum.*_damage$", n)]
            if sl and lo and len(lo) == len(hi):
                lr, dmg = level_rows(block(first, sl.end())), []
                for n in sorted(lr):
                    v = [float(x) for x in re.findall(r"(?<![\w.])-?\d+(?:\.\d+)?(?=, )", re.sub(r"\w+ = (?:\{[^}]*\}|[^,]+),", "", lr[n][1:]))]
                    if len(v) > max(hi):
                        dmg.append([sum(v[i] for i in lo), sum(v[i] for i in hi)])
                if len(dmg) == MAXL:
                    o["dmg"] = dmg
        skills[m.group(1)] = o

old = json.loads(read(ROOT, "data", "pro.json"))
prev = {g["en"]: g for g in old["gems"]}
icons = {f[:-5] for f in os.listdir(os.path.join(ROOT, "data", "icons"))}
known = json.loads(read(ROOT, "data", "skills.json"))
out, seen = [], set()
for g in json.loads(read(ROOT, "data", "gems.json")):
    n = g["name"]
    if n in seen or (not g["tier"] and n != "Explosive Concoction"):
        continue
    seen.add(n)
    k, sk = known.get(n, {}), skills.get(g["effect"], {})
    rname = prev.get(n, {}).get("ru") or k.get("ru") or n
    ic = prev.get(n, {}).get("i") or k.get("i")
    e = {"en": n, "ru": rname, "i": ic if ic in icons else None, "d": k.get("d") or (g["desc"] or "").replace("\\n", " "),
         "t": "Support" if g["support"] else g["type"], "tags": g["tags"] or "", "a": [g["str"], g["dex"], g["int"]],
         "tier": g["tier"], "cast": g["cast"], "w": g["weapons"]}
    if not g["support"]:
        for key in ("bm", "mana", "crit", "spirit", "cd", "as"):
            v = sk.get(key) or []
            if any(x is not None for x in v):
                e[key] = v[0] if len(set(v)) == 1 else v
        if sk.get("dmg"):
            e["dmg"] = sk["dmg"]
    else:
        sp = [x for x in sk.get("spirit", []) if x]
        if sp:
            e["spirit"] = sp[0]
    out.append(e)

misc = read(ROOT, "vendor", "pob", "Misc.lua")
table = lambda n: [r2(x) for x in re.findall(r"[\d.]+", re.search(r"data\." + n + r" = \{([^}]*)\}", misc).group(1))]
data = {"gems": out, "req": next(g["lvlReq"][:MAXL] for g in json.loads(read(ROOT, "data", "gems.json")) if g["name"] == "Ice Shot"),
        "mon": {"acc": table("monsterAccuracyTable"), "dmg": table("monsterDamageTable"), "life": table("monsterLifeTable")}, "ru": old.get("ru") or {}}
path = os.path.join(ROOT, "data", "pro.json")
with open(path, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
act = [g for g in out if g["t"] != "Support"]
print(len(out), "gems, RU names", sum(1 for g in out if g["ru"]), ", icons", sum(1 for g in out if g["i"]),
      ", active", len(act), "with weapon mult", sum(1 for g in act if "bm" in g), "with base dmg", sum(1 for g in act if "dmg" in g),
      "with spirit", sum(1 for g in out if "spirit" in g), os.path.getsize(path) // 1024, "KB")
