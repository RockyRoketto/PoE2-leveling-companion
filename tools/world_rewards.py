"""Постоянные награды актов 4-6, которых нет списком <li> на страницах зон. Вызывается из world_en.py.
Два источника, оба с poe2db:
1. строки в {фигурных скобках} в описании цели; берутся, только если есть и на русской, и на английской странице;
2. таблица Community Wiki (страница Quest) называет награды, которых на страницах зон нет: они записаны в EXTRA
   игровыми строками poe2db.
Несколько разных описаний у одной цели значат выбор одного из них: варианты через « / »."""
import re

from poe2db import text

ACTS = (4, 5, 6)  # в актах 1-3 награды уже стоят списком
RE_BRACES = re.compile(r"<white>\{(.*?)\}", re.S)
RE_VERB = re.compile(r"^(?:Дарует|Grants) (?=\d|[Tt]wo )")
# в таблице Community Wiki эта книга записана за «Испытанием предков» (в EXTRA): второй раз не считаем
SKIP = {("G4_4_2", "Белый Яма")}

SET_POINTS = ("2 очка пассивных умений для набора оружия", "Two Weapon Set Passive Skill Points")
LIFE = ("5% увеличение максимума здоровья", "5% increased maximum Life")
# зона: (цель по-русски, по-английски, значок, награда)
EXTRA = {
    "G4_2_2": ("Омнифобия, Воплощение страха", "Omniphobia, Fear Manifest", "Boss", SET_POINTS),
    "G4_4_3": ("Испытание предков", "Trial of the Ancestors", "QuestionMark", SET_POINTS),
    "G5_3_1": ("Повелитель грызунов", "The Vermin Lord", "Boss", LIFE),
    "G6_6_2": ("Зверь", "The Beast", "ActBoss", SET_POINTS),
}


def braces(found, page):
    """[строка из скобок описания или ""] для каждой цели, в порядке world_en.objectives."""
    i = page.find("Objectives /")
    return [", ".join(RE_VERB.sub("", text(x)) for x in RE_BRACES.findall(body)) for _, body in found.findall(page[i:])] \
        if i >= 0 else []


def add(zid, zone, found, ru, us, names, gifts):
    """Дописывает награды в r целей зоны, а английские пары в names и gifts."""
    if zone["a"] not in ACTS:
        return
    a, b = braces(found, ru), braces(found, us)
    titles = [text(m.group(1)) if (m := re.match(r"<div>(.*?)</div>", body, re.S)) else ""
              for _, body in found.findall(ru[max(ru.find("Objectives /"), 0):])]
    pairs = {}
    if len(a) == len(b):
        for name, x, y in zip(titles, a, b):
            if x and y and (zid, name) not in SKIP and (x, y) not in pairs.setdefault(name, []):
                pairs[name].append((x, y))
    rewards = [(name, " / ".join(x for x, _ in v), " / ".join(y for _, y in v)) for name, v in pairs.items() if v]
    if zid in EXTRA:
        name, en, kind, gift = EXTRA[zid]
        if not any(o["n"] == name for o in zone["o"]):
            zone["o"].append({"n": name, "k": kind, "r": []})
        names[name] = en
        rewards.append((name, *gift))
    for name, x, y in rewards:
        for o in zone["o"]:
            if o["n"] == name:
                o["r"] += [x] if x not in o["r"] else []
                gifts[name, x] = y
