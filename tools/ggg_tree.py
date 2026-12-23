"""Полное дерево пассивок из официального экспорта GGG -> data/tree.json.
Источник: data.json из github.com/grindinggear/poe2-skilltree-export
Запуск: python tools/ggg_tree.py vendor/ggg/data.json data/tree.json
Русские описания (info, pass, route) берутся из прежнего tree.json, их собирает build.py из poe2db.
Пишет: nodes {узел: [x, y, вид 0 мелкий / 1 заметный / 2 ключевой]}, edges, ids {id из Client.txt: узел},
starts {класс: узел}, lock {узел: класс или "*"}: открывается не сразу, en {узел: [имя, строки]},
over {класс: {узел: [имя, строки]}}: у этого класса узел другой, same {узел: такой же узел с русским описанием},
asc {асценданси: {cls, start, nodes {узел: {n имя, d строки, g id из Client.txt, t заметный, f бесплатный, p выбор из, r требует}}, edges}}.
trials и asc_ru переносятся из прежнего tree.json, их собирает asc_data.py из poe2db."""
import json
import re
import sys


def text(s):
    """"[ключ|слово]" -> "слово"."""
    return re.sub(r"\[([^\[\]|]*\|)?([^\[\]]*)\]", r"\2", s).strip()


def words(v):
    return [text(v["name"])] + [x for s in v["stats"] for x in text(s).split("\n") if x]


def linked(near, start):
    seen, queue = {start}, [start]
    for u in queue:
        for v in near[u] - seen:
            seen.add(v)
            queue.append(v)
    return seen


def swapped(base, pairs, over):
    """Асценданси без своих узлов (Abyssal Lich): дерево другой, часть узлов заменена (overridePairs)."""
    new = {k: str(o) for k, o in pairs.items() if k in base["nodes"] and str(o) in over}
    nodes = {}
    for k, n in base["nodes"].items():
        if k in new:
            w = words(over[new[k]])
            n = dict(n, n=w[0], d=w[1:], g=over[new[k]].get("id", n["g"]))
        nodes[new.get(k, k)] = n
    num = lambda x: int(new.get(str(x), x))
    return {"cls": base["cls"], "start": num(base["start"]), "nodes": nodes,
            "edges": sorted(sorted((num(a), num(b))) for a, b in base["edges"])}


def ascendancies(raw, classes, over):
    """Узлы асценданси из экспорта: свой маленький граф у каждой."""
    out, by_id = {}, {}
    for c in classes:
        for a in c["ascendancies"]:
            if not a or not a.get("id") or not a.get("name"):  # без имени: ещё не выпущена
                continue
            pool = {k: v for k, v in raw.items() if v.get("ascendancyId") == a["id"]}
            start = [k for k, v in pool.items() if v.get("isAscendancyStart")]
            if not start:
                base = by_id.get(a["id"].rstrip("b"))
                if base and a.get("overridePairs"):
                    out[a["name"]] = dict(swapped(base, a["overridePairs"], over), id=a["id"])
                continue
            nodes, edges = {}, set()
            for k, v in pool.items():
                w = words(v)
                n = {"n": w[0], "d": w[1:], "g": v["id"]}
                if v.get("isNotable"):
                    n["t"] = 1
                if v.get("isFree") or v.get("isAscendancyStart") or v.get("isMultipleChoiceOption"):
                    n["f"] = 1  # не тратит очко асценданси, как считает PoB
                if v.get("isMultipleChoiceOption") and v.get("multipleChoiceParent"):
                    n["p"] = int(v["multipleChoiceParent"])
                need = [int(x) for x in (v.get("unlockConstraint") or {}).get("nodes", []) if str(x) in pool]
                if need:
                    n["r"] = need
                nodes[k] = n
                for o in v["out"] + v["in"]:
                    if o in pool:
                        edges.add(tuple(sorted((int(k), int(o)))))
            out[a["name"]] = by_id[a["id"]] = {"id": a["id"], "cls": c["name"], "start": int(start[0]), "nodes": nodes, "edges": sorted(map(list, edges))}
    return out


def build(src, old):
    raw, classes = src["nodes"], src["classes"]
    roots = raw["root"]["out"]
    # мастери и асценданси не берутся за обычные очки
    pool = {k: v for k, v in raw.items() if k != "root" and not v.get("ascendancyId") and not v.get("isMastery")}
    near = {k: {o for o in v["out"] + v["in"] if o in pool} for k, v in pool.items()}
    for k in pool:
        for o in near[k]:
            near[o].add(k)
    keep = sorted(linked(near, roots[0]), key=int)  # узлы без связей дают только помазания
    starts = {classes[i]["name"]: int(r) for r in roots for i in raw[r]["classStartIndex"]}
    en = {k: words(pool[k]) for k in keep}
    for r in roots:
        en[r] = [" / ".join(classes[i]["name"] for i in raw[r]["classStartIndex"])]
    owner = {a["id"]: c["name"] for c in classes for a in c["ascendancies"] if a and a.get("id")}
    lock = {}
    for k in keep:
        c = pool[k].get("unlockConstraint")
        if c:
            lock[k] = owner.get(c.get("ascendancy"), "*")
    over = {}
    for c in classes:
        pairs = c.get("overridePairs") or {}
        got = {k: words(src["skillOverrides"][str(o)]) for k, o in pairs.items() if k in en and str(o) in src["skillOverrides"]}
        got = {k: w for k, w in got.items() if w != en[k]}
        if got:
            over[c["name"]] = got
    # узел после патча стал другим: русское описание устарело, показываем свежее английское
    info = {k: v for k, v in old["info"].items() if k not in en or k not in old.get("en", {}) or old["en"][k] == en[k]}
    ids = {int(k) for k in keep if pool[k].get("id")}
    route = [r for r in old["route"] if ids.issuperset(r[2])]
    known = {}
    for k, i in info.items():
        # строки вида "Копейщица: ..." относятся к одному узлу, на другие их не переносим
        if k in en and not any(re.match(r"[А-ЯЁ][а-яё]+: ", d) for d in i["d"]):
            known.setdefault(json.dumps(en[k]), int(k))
    same = {k: known[json.dumps(w)] for k, w in en.items() if k not in info and json.dumps(w) in known}
    return {
        "starts": starts, "route": route, "info": info, "pass": old["pass"],
        "nodes": {k: [round(pool[k]["x"]), round(pool[k]["y"]), 2 if pool[k].get("isKeystone") else 1 if pool[k].get("isNotable") else 0]
                  for k in keep},
        "edges": sorted([int(a), int(b)] for a in keep for b in near[a] if int(a) < int(b)),
        "ids": {pool[k]["id"]: int(k) for k in keep if pool[k].get("id")},
        "lock": lock, "en": en, "over": over, "same": same,
        "asc": ascendancies(raw, classes, src["skillOverrides"]), "trials": old.get("trials", []), "asc_ru": old.get("asc_ru", {})}


def main():
    with open(sys.argv[1], encoding="utf-8") as f:
        src = json.load(f)
    with open(sys.argv[2], encoding="utf-8") as f:
        old = json.load(f)
    tree = build(src, old)
    with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as f:
        json.dump(tree, f, ensure_ascii=False, separators=(",", ":"))
    print("дерево:", {k: len(v) for k, v in tree.items()})


if __name__ == "__main__":
    main()
