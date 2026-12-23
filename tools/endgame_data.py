"""Эндгейм с poe2db -> data/endgame.json: карты (id, имена, боссы, требуемый ярус), цепочка заданий, испытания.
Запуск: python tools/endgame_data.py [--fresh]
Берёт список карт (страница Maps, us и ru) и по странице на карту ради id. Уже известные карты не перечитывает,
поэтому обычный запуск качает только новое; --fresh читает всё заново. Не вышло или сайт отказал: файл остаётся прежним."""
import json
import re
import sys

import poe2db
from poe2db import text

PATH = poe2db.ROOT / "data" / "endgame.json"
TREE = poe2db.ROOT / "data" / "tree.json"
MIN_MAPS = 80
# эти карты после смерти повторить нельзя (патчноут 1.0)
ONCE = {"The_Jade_Isles", "Sacred_Reservoir", "Derelict_Mansion", "Sealed_Vault", "The_Patriarch_Halls", "The_Matriarch_Halls"}
# цепочка заданий по порядку: (ключ, этап, страница, какие id с неё). Шаги одного этапа не закрывают друг друга
CHAIN = [("first", 1, None, ""), ("tower", 2, "Precursor_Tower", "MapUniqueInitialTower"),
         ("ancient", 3, "Ancient_Gateway", ""), ("west", 4, "Western_Gateway", ""), ("east", 4, "Eastern_Gateway", ""),
         ("enigmaw", 5, "Western_Enigma_Chamber", ""), ("enigmae", 5, "Eastern_Enigma_Chamber", ""),
         ("monolith", 6, "The_Burning_Monolith", ""), ("patriarch", 7, "The_Patriarch_Halls", ""),
         ("matriarch", 7, "The_Matriarch_Halls", ""), ("origin", 8, "The_Origin_Tower", "")]
# испытания: начала id областей -> страница в tree.asc_ru.trial_names
TRIALS = [(["G2_13", "Sanctum_"], "Trial of the Sekhemas"), (["G3_10"], "Trial of Chaos")]
RE_ID = re.compile(r">Id: <span[^>]*>([^<]+)")
RE_TIER = re.compile(r"Waystone \(Tier (\d+)\)")
RE_LEVEL = re.compile(r"Area Level: (\d+)")


def cards(page, lang):
    """{slug: (имя, боссы)} со вкладки карт."""
    page = page[page.find('id="EndGameMaps"'):page.find('id="MapLegends"')]
    out = {}
    for card in page.split('<div class="col">')[1:]:
        m = re.search(r'<a class="WorldAreas"[^>]*href="(?:/%s/)?([^"]+)">([^<]+)</a>' % lang, card)
        if m:
            bosses = [text(x) for x in re.findall(r'<a class="MonsterVarieties"[^>]*>([^<]+)</a>', card)]
            out.setdefault(m.group(1), (text(m.group(2)), bosses))
    return out


def areas(page):
    """[(id, ярус или 0, уровень области или 0)] со страницы карты: на одной странице бывает несколько областей."""
    plain = re.sub(r"<[^>]+>", "", page)
    marks = list(RE_ID.finditer(page))
    out = []
    for i, m in enumerate(marks):
        block = re.sub(r"<[^>]+>", "", page[m.start():marks[i + 1].start() if i + 1 < len(marks) else len(page)])
        tier, lv = RE_TIER.search(block), RE_LEVEL.search(block)
        out.append((m.group(1).strip(), int(tier.group(1)) if tier else 0, int(lv.group(1)) if lv else 0))
    return out if plain else []


def build(us, ru, load, old=None, trial_names=()):
    """Новые данные. load(slug): английская страница карты; old: прежние данные, их карты не перечитываются."""
    old = old or {}
    known, skip = {}, set(old.get("skip", []))
    for mid, m in old.get("maps", {}).items():
        known.setdefault(m["s"], []).append((mid, m.get("tier", 0), m.get("lv", 0)))
    names_us, names_ru = cards(us, "us"), cards(ru, "ru")
    maps = {}
    for slug, (en, boss) in names_us.items():
        if slug.endswith("_Hideout") or slug.startswith("DNT") or (slug in skip and slug not in known):
            continue
        found = known.get(slug) or [a for a in areas(load(slug) or "") if a[0].startswith("Map")]
        if not found:
            skip.add(slug)
        name_ru, boss_ru = names_ru.get(slug, ("", []))
        for mid, tier, lv in found:
            rec = {"s": slug, "en": en}
            if name_ru and name_ru != en:
                rec["ru"] = name_ru
            if boss:
                rec["boss"] = boss
                if len(boss_ru) == len(boss) and boss_ru != boss:
                    rec["bossRu"] = boss_ru
            if tier:
                rec["tier"] = tier
            if lv > 65:  # 65: уровень по путевому камню, а не свой
                rec["lv"] = lv
            if slug in ONCE:
                rec["once"] = 1
            maps[mid] = rec
    chain = []
    for key, stage, slug, only in CHAIN:
        step = {"k": key, "stage": stage}
        if slug:
            ids = [i for i, m in maps.items() if m["s"] == slug and i.startswith(only)]
            step["ids"] = ids
            if ids:
                m = maps[ids[-1]]
                step.update({k: m[k] for k in ("tier", "lv") if k in m})
            else:
                print("у шага нет id:", slug)
        else:
            step.update(tier=1, lv=65)
        chain.append(step)
    trials = [{"ids": ids, **next((t for t in trial_names if t["en"] == en), {"en": en})} for ids, en in TRIALS]
    return {"maps": maps, "chain": chain, "trials": trials, "skip": sorted(skip)}


def problems(data):
    """Чего не должно быть в готовом файле."""
    out = []
    if len(data.get("maps", {})) < MIN_MAPS:
        out.append("карт мало: %d" % len(data.get("maps", {})))
    out += ["шаг %s без id" % s["k"] for s in data.get("chain", []) if s.get("ids") == []]
    return out


def main(argv):
    us, ru = (poe2db.page(lang, "Maps") or "" for lang in ("us", "ru"))
    old = json.loads(PATH.read_text(encoding="utf-8")) if PATH.exists() and "--fresh" not in argv else None
    tree = json.loads(TREE.read_text(encoding="utf-8"))
    data = build(us, ru, lambda s: poe2db.page("us", s), old, tree.get("asc_ru", {}).get("trial_names", []))
    bad = problems(data)
    if bad:
        print("данные не меняю:", "; ".join(bad))
        return 1
    PATH.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"карт {len(data['maps'])}, без русского имени {sum('ru' not in m for m in data['maps'].values())}")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
