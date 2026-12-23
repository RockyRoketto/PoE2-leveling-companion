"""Новые предметы со списков poe2db: python tools/items_sync.py [--fresh] [--dry]
Обходит русские страницы видов экипировки, дописывает в data/items.json имена, которых там нет, и качает их картинки.
Только добавляет: старые записи не меняет и не удаляет. Отказал сайт: сохраняет то, что успел, остальное доберёт в другой раз."""
import json
import re
import sys

import poe2db
from gem_icons import stem
from names import clean

DATA = poe2db.ROOT / "data"
ICONS = DATA / "icons"
PAGES = ("Bows Quivers Body_Armours Boots Gloves Helmets Rings Amulets Belts Wands Staves Sceptres Spears Shields Foci "
         "Bucklers Quarterstaves One_Hand_Maces Two_Hand_Maces One_Hand_Swords Two_Hand_Swords One_Hand_Axes Two_Hand_Axes "
         "Daggers Claws Flails Crossbows Life_Flasks Mana_Flasks Charms Talismans Jewels").split()
RE_CARD = re.compile(r'<img[^>]*src="(https://cdn\.poe2db\.tw/[^"]+\.webp)"[^>]*></a></div><div class="flex-grow-1 ms-2">(?=(.{0,700}))', re.S)
RE_UNIQUE = re.compile(r'<span class="uniqueName">([^<]+)')
RE_BASE = re.compile(r'<a class="whiteitem[^"]*"[^>]*>([^<]+)</a>')
MIN_FOUND = 1000  # меньше: вёрстка сайта поменялась, данные не трогаем
MAX_NEW = 600     # за один запуск, чтобы не нагружать сайт


def cards(h):
    """{имя: адрес картинки} с одной страницы."""
    out = {}
    for url, body in RE_CARD.findall(h):
        body = body.split("flex-shrink-0")[0]  # дальше уже следующая карточка
        m = RE_UNIQUE.search(body[:500]) or RE_BASE.match(body)
        name = m and clean(poe2db.text(m.group(1)), True)
        if name:
            out.setdefault(name, url)
    return out


def store(url, body):
    """Кладёт картинку в data/icons и возвращает имя файла. Имя занято другой картинкой: добавляет _."""
    s = stem(url)
    while (ICONS / (s + ".webp")).exists():
        if (ICONS / (s + ".webp")).read_bytes() == body:
            return s
        s += "_"
    (ICONS / (s + ".webp")).write_bytes(body)
    return s


def main(argv):
    path = DATA / "items.json"
    items = json.loads(path.read_text(encoding="utf-8"))
    found, added, code = {}, [], 0
    try:
        for p in PAGES:
            if "--fresh" in argv:
                (poe2db.CACHE / "ru" / (p + ".html")).unlink(missing_ok=True)
            for name, url in cards(poe2db.page("ru", p) or "").items():
                found.setdefault(name, url)
        if len(found) < MIN_FOUND:
            print("на страницах всего", len(found), "предметов, данные не меняю")
            return 1
        new = [n for n in found if n not in items]
        print(f"предметов на сайте {len(found)}, новых {len(new)}: {', '.join(new[:20])}")
        if "--dry" in argv:
            return 0
        by_url = {}
        for name in new[:MAX_NEW]:
            url = found[name]
            if url not in by_url:
                body = poe2db.get(url)
                by_url[url] = store(url, body) if body and body[:4] == b"RIFF" and body[8:12] == b"WEBP" else None
            if by_url[url]:
                items[name] = by_url[url]
                added.append(name)
    except poe2db.Refused as e:
        print("останавливаюсь:", e)
        code = 1
    if added:
        path.write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("добавлено предметов:", len(added))
    return code


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
