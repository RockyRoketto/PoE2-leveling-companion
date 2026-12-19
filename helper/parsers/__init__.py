"""Разбор строк Client.txt по локалям. Незнакомая строка просто не совпадает."""
from . import common, en, ru

OLD_KEYS = [k.encode("utf-8") for k in common.OLD_KEYS + en.OLD_KEYS + ru.OLD_KEYS]


def match_level(line):
    m = en.RE_LEVEL.search(line)
    if not m:
        m = ru.RE_LEVEL_A.search(line) or ru.RE_LEVEL_B.search(line)
    return (m.group(1), m.group(2), int(m.group(3))) if m else None


def match_zone(line):
    m = en.RE_ZONE.search(line) or ru.RE_ZONE.search(line)
    return m.group(1).strip() if m else None


def match_death(line):
    m = en.RE_DEATH.search(line) or ru.RE_DEATH.search(line)
    return m.group(1) if m else None
