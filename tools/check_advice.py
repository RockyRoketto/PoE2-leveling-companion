"""Сверяет числа общих советов (app/src/core/advice-data.js) с данными Path of Building и страницами poe2db.
Запуск: python tools/check_advice.py   (нужны vendor/pob/ModItem.lua из fetch_sources.py и кэш или сеть для poe2db)"""
import json
import re
import sys
from pathlib import Path

import poe2db

ROOT = Path(__file__).resolve().parents[1]
MODS = ROOT / "vendor" / "pob" / "ModItem.lua"
# наш ключ: (группа PoB, на чём свойство встречается, текст свойства)
TIERS = {
    "ms": ("MovementVelocity", "boots", "increased Movement Speed"),
    "res": ("FireResistance", "armour", "to Fire Resistance"),
    "life": ("IncreasedLife", "helmet", "to maximum Life"),
    "es": ("LocalEnergyShield", "int_armour", "to maximum Energy Shield"),
    "phys": ("LocalPhysicalDamagePercent", "weapon", "increased Physical Damage"),
    "wand": ("WandMoreSpellDamage", "wand", "more Spell Damage"),
    "staff": ("StaffMoreSpellDamage", "staff", "more Spell Damage"),
    "sceptre": ("AlliesInPresenceAllDamage", "sceptre", "Allies in your Presence deal"),
    "spirit": ("BaseSpirit", "body_armour", "to Spirit"),
    "lvlMelee": ("GlobalIncreaseMeleeSkillGemLevel", "amulet", "all Melee Skills"),
    "lvlRanged": ("GlobalIncreaseProjectileSkillGemLevel", "amulet", "all Projectile Skills"),
    "lvlSpell": ("GlobalIncreaseSpellSkillGemLevel", "amulet", "all Spell Skills"),
    "lvlMinion": ("GlobalIncreaseMinionSpellSkillGemLevel", "amulet", "all Minion Skills"),
}
RE_MOD = re.compile(r'\["[^"]+"\] = \{ type = "\w+", affix = "[^"]*", "([^"]+)".*?level = (\d+), group = "([^"]+)", weightKey = \{([^}]*)\}, weightVal = \{([^}]*)\}')


def pob_tiers(text):
    """{(группа, на чём): {уровень: (лучшее значение, текст)}}; берётся первый подходящий вес, как в игре."""
    out = {}
    for line, lvl, group, keys, vals in RE_MOD.findall(text):
        nums = [int(x) for x in re.findall(r"\d+", line.replace("-", " "))]
        for key, val in zip(re.findall(r'"([^"]+)"', keys), re.findall(r"\d+", vals)):
            if val != "0" and nums:
                out.setdefault((group, key), {})[int(lvl)] = (max(nums), line)
    return out


def check_tiers(tiers, text, errors):
    mods = pob_tiers(text)
    for key, rows in tiers.items():
        group, on, words = TIERS[key]
        want = [[l, v] for l, (v, t) in sorted(mods.get((group, on), {}).items()) if l <= 65 and words in t]
        # для советов кампании ступени 65+ не обязательны
        if [r for r in rows if r[0] < 65] != [r for r in want if r[0] < 65]:
            errors.append("%s: у нас %s, в PoB %s" % (key, rows, want))


def lines(lang, slug):
    page = re.sub(r"(?s)<(script|style).*?</\1>", "", poe2db.page(lang, slug) or "")
    return poe2db.text(re.sub(r"</(tr|div|td|th|h\d|li)>|<br ?/?>", " ; ", page))


def check_items(data, errors):
    for key, slug, word in (("life", "Life_Flasks", "Life"), ("mana", "Mana_Flasks", "Mana")):
        en, ru = lines("us", slug), lines("ru", slug)
        for lvl, amount, name, ru_name in data[key]:
            m = re.search(re.escape(name) + r"Recovers (\d+) " + word + r"(.*?)(?:Recovers|$)", en)
            req = re.search(r"Requires: Level (\d+)", m[2]) if m else None
            if not m or int(m[1]) != amount or int(req[1] if req else 1) != lvl:
                errors.append("%s: не совпало с poe2db" % name)
            if ru_name not in ru:
                errors.append("%s: нет на русской странице" % ru_name)
    en, ru = lines("us", "Charms"), lines("ru", "Charms")
    for lvl, _, name, ru_name in data["charms"]:
        m = re.search(re.escape(name) + r"Lasts.*?Requires: Level (\d+)", en)
        if not m or int(m[1]) != lvl:
            errors.append("%s: не совпало с poe2db" % name)
        if ru_name + "Длится" not in ru:
            errors.append("%s: нет на русской странице" % ru_name)


def main():
    js = (ROOT / "app/src/core/advice-data.js").read_text(encoding="utf-8")
    data, errors = json.loads(js[js.index("{"):js.rindex("}") + 1]), []
    check_tiers(data["tiers"], MODS.read_text(encoding="utf-8"), errors)
    check_items(data, errors)
    print("\n".join(errors) or "советы сходятся с источниками")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
