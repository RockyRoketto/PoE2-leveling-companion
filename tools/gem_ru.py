"""Русские имена гемов со списков poe2db: python tools/gem_ru.py [--fresh]
Берёт страницы Skill_Gems, Support_Gems, Spirit_Gems на двух языках (6 запросов, кэш pg/, --fresh качает заново),
связывает имена по адресу страницы гема. В data/pro.json обновляет ru у основных гемов и пишет словарь
ru {английское имя: русское} для гемов из gems.json, которых в списке gems нет (наследные, предметные).
Гемы, которых на страницах нет, остаются с английским именем. После него запускать names.py."""
import html
import json
import re
import sys

import poe2db

DATA = poe2db.ROOT / "data"
PAGES = ("Skill_Gems", "Support_Gems", "Spirit_Gems")
RE_GEM = re.compile(r'<a class="gem[^"]*"[^>]*href="(?:/(?:ru|us)/)?([^"/]+)"[^>]*>([^<]+)</a>')
CYR = re.compile("[А-Яа-яЁё]")
MIN_FOUND = 1000  # меньше: вёрстка сайта поменялась, данные не трогаем


def names(lang, fresh):
    out = {}
    for p in PAGES:
        if fresh:
            (poe2db.CACHE / lang / (p + ".html")).unlink(missing_ok=True)
        for slug, name in RE_GEM.findall(poe2db.page(lang, p) or ""):
            out.setdefault(html.unescape(slug), html.unescape(name).strip())
    return out


def en_to_ru(us, ru):
    return {n: ru[s] for s, n in us.items() if CYR.search(ru.get(s, ""))}


def apply(gems, pro, found):
    """Обновляет pro на месте, возвращает (сколько имён сменилось, сколько в словаре)."""
    main = {g["en"]: g for g in pro["gems"]}
    changed = 0
    for en, g in main.items():
        if en in found and g.get("ru") != found[en]:
            g["ru"] = found[en]
            changed += 1
    extra = dict(pro.get("ru") or {})
    extra.update({n: found[n] for n in {g["name"] for g in gems} if n in found})
    pro["ru"] = {n: extra[n] for n in sorted(extra) if n not in main}
    return changed, len(pro["ru"])


def main(argv):
    fresh = "--fresh" in argv
    found = en_to_ru(names("us", fresh), names("ru", fresh))
    if len(found) < MIN_FOUND:
        print("на страницах всего", len(found), "имён, данные не меняю")
        return 1
    gems = json.loads((DATA / "gems.json").read_text(encoding="utf-8"))
    path = DATA / "pro.json"
    pro = json.loads(path.read_text(encoding="utf-8"))
    changed, extra = apply(gems, pro, found)
    path.write_text(json.dumps(pro, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    left = sorted({g["name"] for g in gems} - {g["en"] for g in pro["gems"]} - set(pro["ru"]))
    print(f"имён на сайте {len(found)}, обновлено {changed}, в словаре {extra}, без русского {len(left)}: {', '.join(left)}")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
