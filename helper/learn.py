"""Копим строки, которые не распознались, чтобы подогнать шаблоны."""
import os
import re

from config import ROOT
from parsers.ru import RE_CYR_INTEREST

LEARN = set()
LEARN_MODS = set()


def learn_mod(line):
    """Строки предметов, которые страница не поняла — копим в learn_mods.log (без чисел, без дублей)."""
    line = line.strip()
    key = re.sub(r"\d+", "#", line)
    if not line or key in LEARN_MODS or len(LEARN_MODS) > 500:
        return
    LEARN_MODS.add(key)
    try:
        with open(os.path.join(ROOT, "learn_mods.log"), "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except OSError:
        pass


def learn(line):
    """Русские строки лога, которые не распознались — пишем в learn.log, чтобы подогнать шаблоны."""
    if "[INFO Client" not in line or re.search(r"\] [#$%&@]", line):
        return  # чат (#, $, %, &, @) не сохраняем
    system = "] : " in line
    if not system and not (re.search("[А-Яа-я]", line) and RE_CYR_INTEREST.search(line)):
        return
    key = re.sub(r"\d+", "#", line.split("] : ", 1)[-1])
    if key in LEARN or len(LEARN) > 300:
        return
    LEARN.add(key)
    try:
        with open(os.path.join(ROOT, "learn.log"), "a", encoding="utf-8") as f:
            f.write(line.strip() + "\n")
    except OSError:
        pass
