"""Чистка имён в data/*.json: python tools/names.py [--check]
Если одно русское имя у нескольких гемов, ставит им английские. Убирает лишние и невидимые пробелы, латинские буквы-двойники внутри русских слов («cнарядов»).
Запускается шагом сборки (build_data.py) перед упаковкой, правит файлы на месте;
с --check ничего не пишет и возвращает 1, если нашлось что чистить."""
import json
import re
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
CYR = re.compile("[А-Яа-яЁё]")
LAT = re.compile("[A-Za-z]")
TWIN = dict(zip("aceopxyABCEHKMOPTXY", "асеорхуАВСЕНКМОРТХУ"))
WS = re.compile(r"[\u00a0\u200b\ufeff]")


def clean(s, ru=False):
    s = re.sub(r"\s+", " ", WS.sub(" ", s)).strip()
    if ru:
        s = " ".join("".join(TWIN.get(c, c) for c in w) if CYR.search(w) and LAT.search(w) else w
                     for w in s.split(" "))
    return s


def fix_dict_keys(d, ru):
    out = {}
    for k, v in d.items():
        out.setdefault(clean(k, ru), v)
    return out


def process(name, d):
    if name == "items":
        return fix_dict_keys(d, True)
    if name == "skills":
        for v in d.values():
            v["ru"] = clean(v["ru"], True)
    elif name == "pro":
        by_ru = {}
        for g in d["gems"]:
            by_ru.setdefault(clean(g.get("ru") or ""), []).append(g)
        for ru, lst in by_ru.items():  # одно русское имя у разных гемов: берём английское
            if ru and len(lst) > 1:
                for g in lst:
                    g["ru"] = g["en"]
        for g in d["gems"]:
            g["en"] = clean(g["en"])
            if g.get("ru"):
                g["ru"] = clean(g["ru"], True)
        if "ru" in d:  # остальные гемы: имя, занятое другим гемом, не берём, останется английское
            extra = {clean(k): clean(v, True) for k, v in d["ru"].items()}
            taken = [g.get("ru") for g in d["gems"]] + list(extra.values())
            d["ru"] = {k: v for k, v in extra.items() if taken.count(v) == 1}
    elif name == "tree":
        for v in d["pass"].values():
            v["ru"] = clean(v["ru"], True)
        for v in d["info"].values():
            v["n"] = clean(v["n"], True)
        for v in d["en"].values():
            v[0] = clean(v[0])
        for cls in d["over"].values():
            for v in cls.values():
                v[0] = clean(v[0])
    elif name == "gems":
        for g in d:
            g["name"] = clean(g["name"])
    return d


def main(argv):
    changed = []
    for name in ("items", "skills", "pro", "tree", "gems"):
        p = DATA / f"{name}.json"
        raw = p.read_text(encoding="utf-8")
        new = json.dumps(process(name, json.loads(raw)), ensure_ascii=False, separators=(",", ":"))
        if json.loads(new) != json.loads(raw) or (name == "items" and len(json.loads(new)) != len(json.loads(raw))):
            changed.append(name)
            if "--check" not in argv:
                p.write_text(new, encoding="utf-8")
    print("почищено: " + (", ".join(changed) or "ничего"))
    return 1 if changed and "--check" in argv else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
