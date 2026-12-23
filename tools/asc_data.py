"""Русские имена классов, асценданси и их узлов и уровни испытаний -> data/tree.json (trials, asc_ru).
Источник: страница Ascendancy_class на poe2db (кэш pg/). Запуск: python tools/asc_data.py, после ggg_tree.py.
Чего на странице нет, то остаётся английским; не нашлась таблица испытаний: прежние данные не трогаем."""
import html
import json
import re
import sys

import poe2db

PATH = poe2db.ROOT / "data" / "tree.json"
CARD = "passive-icon-container passive-icon-type__ascendancy"
TRIAL_NAMES = [{"en": "Trial of the Sekhemas", "slug": "Trial_of_the_Sekhemas"}, {"en": "Trial of Chaos", "slug": "The_Trial_of_Chaos"}]


def links(page, lang):
    """{slug: текст} по ссылкам вида <a ... href="/ru/Slug">Текст</a> (первая находка)."""
    out = {}
    for slug, name in re.findall(r'<a [^>]*href="(?:/%s/)?([A-Za-z0-9_\'%%]+)"[^>]*>([^<]+)</a>' % lang, page):
        out.setdefault(slug, poe2db.text(name))
    return out


def cards(page):
    """{slug: (имя, асценданси slug, строки)} по карточкам пассивок асценданси."""
    out = {}
    for block in page.split(CARD)[1:]:
        m = re.search(r'<a class="PassiveSkills"[^>]*href="([^"]+)">(.*?)</a>', block, re.S)
        a = re.search(r'class="property">[^<]*:\s*<span[^>]*><a [^>]*href="/[a-z]+/([^"]+)"', block)
        if m and a:
            lines = [poe2db.text(x) for x in re.findall(r'<div class="(?:implicitMod|explicitMod)">(.*?)</div>', block, re.S)]
            out[m.group(1)] = (poe2db.text(m.group(2)), a.group(1), [x for x in lines if x])
    return out


def trials(page):
    """Уровни испытаний: первая строка таблицы с бариями, по два очка за каждое."""
    t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", page)))
    i = t.find("Trial of the Sekhemas Balbala")
    row = t[i:t.find("The Trial of Chaos", i)] if i >= 0 else ""
    lv = [int(x) for x in re.findall(r"Level (\d+)", row)]
    return [{"level": v, "points": 2} for v in lv] if len(lv) == 4 and lv == sorted(lv) else []


def collect(tree, us, ru, trial_pages):
    nu, nr = links(us, "us"), links(ru, "ru")
    cu, cr = cards(us), cards(ru)
    slug_of = {v: k for k, v in nu.items()}
    names = {a["cls"] for a in tree["asc"].values()} | set(tree["asc"])
    out = {"names": {}, "nodes": {}}
    for n in names:
        s = slug_of.get(n)
        if s and nr.get(s) and nr[s] != n:
            out["names"][n] = nr[s]
    by = {(nu.get(a, a), name): slug for slug, (name, a, _) in cu.items()}
    for asc, data in tree["asc"].items():
        for k, node in data["nodes"].items():
            s = by.get((asc, node["n"]))
            if s in cr and cr[s][0] != node["n"]:
                out["nodes"][k] = [cr[s][0]] + cr[s][2]
    out["trial_names"] = []
    for t in TRIAL_NAMES:
        m = re.search(r"<title>(.*?) - PoE2DB", trial_pages.get(t["slug"], ""))
        out["trial_names"].append({"en": t["en"], "ru": nr.get(t["slug"]) or (html.unescape(m.group(1)) if m else t["en"])})
    return out


def main():
    pages = {lang: poe2db.page(lang, "Ascendancy_class") or "" for lang in ("us", "ru")}
    tree = json.loads(PATH.read_text(encoding="utf-8"))
    found, lv = collect(tree, pages["us"], pages["ru"], {t["slug"]: poe2db.page("ru", t["slug"]) or "" for t in TRIAL_NAMES}), trials(pages["us"])
    if not lv or not found["names"]:
        print("на странице poe2db не нашлось имён или уровней, tree.json не меняю")
        return 1
    tree["trials"], tree["asc_ru"] = lv, found
    PATH.write_text(json.dumps(tree, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    total = sum(1 for a in tree["asc"].values() for n in a["nodes"].values() if n.get("t"))
    print(f"имён {len(found['names'])}, узлов по-русски {len(found['nodes'])}, заметных всего {total}, уровни {[t['level'] for t in lv]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
