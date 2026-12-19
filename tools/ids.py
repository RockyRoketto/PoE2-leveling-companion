"""Добавляет в data/tree.json связку "id таланта из Client.txt" -> "номер узла".
Источник: data.json из github.com/grindinggear/poe2-skilltree-export
Запуск: python ids.py путь/к/data.json ../data/tree.json   (после build.py)"""
import json, sys
src = json.load(open(sys.argv[1], encoding="utf-8"))["nodes"]
tree = json.load(open(sys.argv[2], encoding="utf-8"))
tree["ids"] = {v["id"]: int(k) for k, v in src.items() if k in tree["nodes"] and v.get("id")}
json.dump(tree, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
route = [n for r in tree["route"] for n in r[2]]
print("узлов", len(tree["nodes"]), "с id", len(tree["ids"]), "маршрут без id", [n for n in route if n not in set(tree["ids"].values())])
