"""Английские имена боссов, целей и наград: python tools/world_en.py
Для каждой зоны из data/world.json берёт русскую и английскую страницы poe2db (кэш pg/), ставит рядом одинаковые
по счёту записи и дописывает в зону: be (боссы, как b), у целей e (имя) и re (награды, как r).
Нет пары или строки не сошлись по счёту: поле не пишется, в интерфейсе остаётся русское. Ничего не переводит."""
import json
import re
import sys

import poe2db
import world_rewards
from poe2db import text

PATH = poe2db.ROOT / "data" / "world.json"
RE_OBJ = re.compile(r'<img[^>]*src="[^"]*/(WorldMapContent\w+)\.webp"[^>]*></div><div class="flex-grow-1 ms-2">(.*?)'
                    r'(?=<div class="col"><div class="d-flex border-top|</div>\s*</div><div\s+class="card)', re.S)
RE_ROW = re.compile(r'<tr><td><a class="WorldAreas"[^>]*href="([^"]+)">(.*?)(?=<tr>|</tbody>)', re.S)
RE_BOSS = re.compile(r'(WorldMapContent\w+)\.webp"[^>]*>\s*<span class="UniqueItem">([^<]+)</span></span>'
                     r'(?:\s*<span class="explicitMod">\((.*?)\)</span></div>)?', re.S)
CYR = re.compile("[А-Яа-яЁё]")


def objectives(h):
    """[(значок, имя, [награды])] по порядку страницы."""
    i = h.find("Objectives /")
    out = []
    for icon, body in RE_OBJ.findall(h[i:]) if i >= 0 else []:
        m = re.match(r"<div>(.*?)</div>", body, re.S)
        gifts = [re.split(r"(?:^|\s)(?:Даёт|Grants) ", text(x), maxsplit=1)[-1] for x in re.findall(r"<li>(.*?)</li>", body, re.S)]
        out.append((icon, text(m.group(1)) if m else "", gifts))
    return out


def rows(h):
    """{адрес зоны: [(значок, босс, награда в скобках)]} из таблицы акта."""
    h = h[h.find('Area" class="tab-pane'):]
    out = {}
    for slug, row in RE_ROW.findall(h[:h.find("</tbody>") + 8]):
        out[slug.split("/")[-1]] = [(a, text(b), [text(c)] if c else []) for a, b, c in RE_BOSS.findall(row)]
    return out


def pair(ru, us, names, gifts):
    """Дописывает соответствия, если списки совпали по длине и значкам."""
    if [x[0] for x in ru] != [x[0] for x in us]:
        return False
    for (_, a, ga), (_, b, gb) in zip(ru, us):
        if a and b and not CYR.search(b):
            names.setdefault(a, b)
        if len(ga) == len(gb):
            for x, y in zip(ga, gb):
                if x and y and not CYR.search(y):
                    gifts.setdefault((a, x), y)
    return True


def fill(z, names, gifts, common):
    """Поля be, e, re в зону. Возвращает имена и награды, для которых английского не нашлось."""
    lost = []
    pick = lambda n: names.get(n) or common.get(n)
    z.pop("be", None)
    if z["b"] and all(pick(n) for n in z["b"]):
        z["be"] = [pick(n) for n in z["b"]]
    lost += [n for n in z["b"] if not pick(n)]
    for o in z["o"]:
        o.pop("e", None)
        o.pop("re", None)
        if pick(o["n"]):
            o["e"] = pick(o["n"])
        else:
            lost.append(o["n"])
        got = [gifts.get((o["n"], r)) or common.get(r) for r in o["r"]]
        if o["r"] and all(got):
            o["re"] = got
        lost += [r for r, g in zip(o["r"], got) if not g]
    return lost


def main():
    w = json.loads(PATH.read_text(encoding="utf-8"))
    table = {l: {} for l in ("ru", "us")}
    for l in table:
        for a in range(1, 7):
            table[l].update(rows(poe2db.page(l, "Act_%d" % a) or ""))
    found, seen, shifted = {}, {}, []
    for zid, z in w["zones"].items():
        if not z["o"] and not z["b"] and zid not in world_rewards.EXTRA:
            continue
        names, gifts = {}, {}
        ru, us = poe2db.page("ru", z["s"]) or "", poe2db.page("us", z["s"]) or ""
        ok = pair(objectives(ru), objectives(us), names, gifts)
        ok = pair(table["ru"].get(z["s"], []), table["us"].get(z["s"], []), names, gifts) and ok
        world_rewards.add(zid, z, RE_OBJ, ru, us, names, gifts)
        if not ok:
            shifted.append(z["s"])
        found[zid] = names, gifts
        for k, v in list(names.items()) + [(r, e) for (_, r), e in gifts.items()]:
            seen.setdefault(k, set()).add(v)
    common = {k: next(iter(v)) for k, v in seen.items() if len(v) == 1}  # одинаково во всех зонах
    lost = {zid: fill(w["zones"][zid], *found[zid], common) for zid in found}
    PATH.write_text(json.dumps(w, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for zid, l in lost.items():
        if l:
            print("нет пары:", w["zones"][zid]["s"], l)
    print(f"зон {len(found)}, не сошлись по порядку {shifted}, без английского {sum(map(len, lost.values()))}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
