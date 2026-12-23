"""Скачивает исходники для обновления: данные PoB PoE2 (MIT) и экспорт дерева GGG.
Запуск: python tools/fetch_sources.py [папка_для_экспорта_GGG]  -> vendor/pob/*.lua, <папка>/data.json"""
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POB = "https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/dev/src/Data/"
GGG = "https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/master/data.json"
SKILLS = "act_dex act_int act_str sup_dex sup_int sup_str other".split()


def get(url):
    last = None
    for _ in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "poe-leveling-companion"}), timeout=60) as r:
                return r.read()
        except Exception as e:
            last = e
    raise SystemExit("не скачалось %s: %r" % (url, last))


def main():
    out = os.path.join(ROOT, "vendor", "pob")
    os.makedirs(out, exist_ok=True)
    jobs = [(n, POB + n) for n in ("Gems.lua", "Misc.lua")] + [(n + ".lua", POB + "Skills/" + n + ".lua") for n in SKILLS] + [("ModItem.lua", POB + "ModItem.lua")]
    for name, url in jobs:
        body = get(url)
        if len(body) < 1000:
            raise SystemExit("подозрительно маленький файл " + name)
        with open(os.path.join(out, name), "wb") as f:
            f.write(body)
    folder = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "vendor", "ggg")
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "data.json"), "wb") as f:
        f.write(get(GGG))
    print("исходники скачаны")


if __name__ == "__main__":
    main()
