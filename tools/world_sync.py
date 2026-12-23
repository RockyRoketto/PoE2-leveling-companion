"""Локации с poe2db: python tools/world_sync.py [--fresh] [--dry]
Смотрит таблицы актов (по странице на акт) и сравнивает с data/world.json: новая зона, другое имя, уровень, босс,
город или точка перемещения. Страницы самих зон качает только для изменившихся, потом world_en.py дописывает английские поля.
Не вышло или сайт отказал: world.json остаётся прежним."""
import html
import json
import re
import sys

import poe2db
import world_en
from poe2db import text

PATH = world_en.PATH
MAX_ACTS = 12
RE_ZONE = re.compile(r'<td><a class="WorldAreas"[^>]*href="([^"]+)">([^<]+)</a></td><td>(\d+)')
RE_ID = re.compile(r">Id: <span[^>]*>([^<]+)")
RE_BOSS = re.compile(r'WorldMapContent(?:Act)?Boss(?:Upgrade)?\.webp"[^>]*>\s*<span class="UniqueItem">([^<]+)')
RE_GIFT = re.compile(r'<span class="UniqueItem">([^<]+)</span></span>\s*\((.*?)\)', re.S)
last = lambda href: href.split("/")[-1]


def table(h):
    """[(адрес, поля из строки, сама строка)] из таблицы акта."""
    h = h[max(h.find('Area" class="tab-pane'), 0):]
    out = {}  # зона бывает в таблице дважды: берём последнюю строку
    for row in h[:h.find("</tbody>")].split("<tr>")[1:]:
        m = RE_ZONE.match(row)
        if m:
            out[last(m.group(1))] = ({"n": html.unescape(m.group(2)).strip(), "l": int(m.group(3)), "t": int("town24" in row),
                                          "w": int("waypoint24" in row), "b": [text(x) for x in RE_BOSS.findall(row)]}, row)
    return [(slug, new, row) for slug, (new, row) in out.items()]


def block(h, act):
    """Часть страницы зоны про нужный акт: на одной странице бывает несколько вариантов."""
    for b in re.split(r"(?=<span data-tabname=)", h):
        if re.search(r">Id: <span[^>]*>[GP]\d|>Act: ", b) and ">%d</span>" % act in b:
            return b
    return h


def goals(blk, row):
    """Цели зоны и награды за них."""
    obj = {}
    for icon, name, gifts in world_en.objectives(blk):
        if name:
            o = obj.setdefault(name, {"n": name, "k": icon.replace("WorldMapContent", "").replace("Done", ""), "r": []})
            o["r"] += [g for g in gifts if g not in o["r"]]
    for name, gift in RE_GIFT.findall(row):
        o = obj.setdefault(name, {"n": name, "k": "BossUpgrade", "r": []})
        if not o["r"]:
            o["r"].append(text(gift))
    return list(obj.values())


def links(blk):
    m = re.search(r"Connections:(.*?)</div>", blk, re.S)
    return [last(x) for x in re.findall(r'href="([^"]+)"', m.group(1))] if m else []


def grid(h):
    """Сетка карты акта: [строка, столбец, адрес] или [строка, столбец, стрелка, 1]."""
    i, g = h.find('<table class="actmap"'), []
    if i < 0:
        return g
    for r, tr in enumerate(re.findall(r"<tr>(.*?)</tr>", h[i:h.find("</table>", i)], re.S)):
        col = 0
        for attrs, c in re.findall(r"<td([^>]*)>(.*?)</td>", tr, re.S):
            span, m = re.search(r'colspan="?(\d+)', attrs), re.search(r'href="([^"]+)"', c)
            if m:
                g.append([r, col, last(m.group(1))])
            elif text(c):
                g.append([r, col, text(c), 1])
            col += int(span.group(1)) if span else 1
    return g


def differs(old, new):
    return old is None or any(old[k] != v for k, v in new.items())


def sync(world, pages, load, every=False):
    """Новый world и список изменившихся зон. pages: {акт: страница}, load(адрес): страница зоны.
    every: перечитать все зоны (сверка разбора)."""
    known = {(z["a"], z["s"]): zid for zid, z in world["zones"].items()}
    ids, zones, changed, rows = dict(known), dict(world["zones"]), [], {}
    for a, h in pages.items():
        rows[a] = table(h)
        for slug, new, row in rows[a]:
            zid = known.get((a, slug))
            if not every and not differs(zones.get(zid), new):
                continue
            blk = block(load(slug) or "", a)
            m = RE_ID.search(blk)
            if not m:
                print("нет id у зоны", slug)
                continue
            zid = m.group(1)
            ids[a, slug] = zid
            found = goals(blk, row)
            had = {o["n"]: o["r"] for o in zones.get(zid, {}).get("o", [])}
            for o in found:  # награда пропала со страницы: оставляем известную
                o["r"] = o["r"] or had.get(o["n"], [])
            zones[zid] = {"n": new["n"], "s": slug, "a": a, "l": new["l"], "t": new["t"], "w": new["w"], "b": new["b"],
                          "o": found, "c": links(blk)}
            changed.append(zid)
    if not changed:
        return world, []
    slugs = {s: z for (_, s), z in ids.items()}
    for zid in changed:
        zones[zid]["c"] = [slugs[c] for c in zones[zid]["c"] if c in slugs]
    acts = {x["n"]: x for x in world["acts"]}
    for a, h in pages.items():
        z = [ids[a, s] for s, _, _ in rows[a] if (a, s) in ids]
        g = [c if len(c) == 4 else [c[0], c[1], slugs[c[2]]] for c in grid(h) if len(c) == 4 or c[2] in slugs]
        old = acts.get(a, {"z": [], "g": []})
        z += [x for x in old["z"] if x not in z and x in zones]
        acts[a] = {**old, "n": a, "z": z, "g": g or old["g"]}
    return {**world, "acts": [acts[a] for a in sorted(acts)], "zones": zones}, changed


def fetch(lang, slug, fresh):
    if fresh:
        (poe2db.CACHE / lang / (re.sub(r"[^A-Za-z0-9_-]", "_", slug) + ".html")).unlink(missing_ok=True)
    return poe2db.page(lang, slug)


def main(argv):
    fresh = "--fresh" in argv
    raw = PATH.read_text(encoding="utf-8")
    world, pages = json.loads(raw), {}
    for a in range(1, MAX_ACTS + 1):
        h = fetch("ru", "Act_%d" % a, fresh)
        if not h or not table(h):
            break
        pages[a] = h
    if len(pages) < len(world["acts"]):
        print("на сайте прочиталось актов:", len(pages), "данные не меняю")
        return 1
    new, changed = sync(world, pages, lambda s: fetch("ru", s, fresh))
    print("изменилось зон:", len(changed), ", ".join(changed[:20]))
    if not changed or "--dry" in argv:
        return 0
    if fresh:  # английские пары берутся по порядку, поэтому обе стороны должны быть одного дня
        for zid in changed:
            (poe2db.CACHE / "us" / (re.sub(r"[^A-Za-z0-9_-]", "_", new["zones"][zid]["s"]) + ".html")).unlink(missing_ok=True)
        for a in pages:
            (poe2db.CACHE / "us" / ("Act_%d.html" % a)).unlink(missing_ok=True)
    PATH.write_text(json.dumps(new, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    try:
        world_en.main()
    except BaseException:
        PATH.write_text(raw, encoding="utf-8")
        raise
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
