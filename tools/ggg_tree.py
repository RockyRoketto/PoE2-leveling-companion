"""Полное дерево пассивок из официального экспорта GGG -> data/tree.json.
Источник: data.json из github.com/grindinggear/poe2-skilltree-export
Запуск: python tools/ggg_tree.py vendor/ggg/data.json data/tree.json
Русские описания (info, pass, route) берутся из прежнего tree.json, их собирает build.py из poe2db.
Пишет: nodes {узел: [x, y, вид 0 мелкий / 1 заметный / 2 ключевой]}, edges, ids {id из Client.txt: узел},
starts {класс: узел}, lock {узел: класс или "*"}: открывается не сразу, en {узел: [имя, строки]},
over {класс: {узел: [имя, строки]}}: у этого класса узел другой, same {узел: такой же узел с русским описанием}."""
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
    info = old["info"]
    known = {}
    for k, i in info.items():
        # строки вида "Копейщица: ..." относятся к одному узлу, на другие их не переносим
        if k in en and not any(re.match(r"[А-ЯЁ][а-яё]+: ", d) for d in i["d"]):
            known.setdefault(json.dumps(en[k]), int(k))
    same = {k: known[json.dumps(w)] for k, w in en.items() if k not in info and json.dumps(w) in known}
    return {
        "starts": starts, "route": old["route"], "info": info, "pass": old["pass"],
        "nodes": {k: [round(pool[k]["x"]), round(pool[k]["y"]), 2 if pool[k].get("isKeystone") else 1 if pool[k].get("isNotable") else 0]
                  for k in keep},
        "edges": sorted([int(a), int(b)] for a in keep for b in near[a] if int(a) < int(b)),
        "ids": {pool[k]["id"]: int(k) for k in keep if pool[k].get("id")},
        "lock": lock, "en": en, "over": over, "same": same}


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
