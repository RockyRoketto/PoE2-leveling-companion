"""Билды из папки builds: один файл .json = один билд, id берётся из имени файла."""
import json
import os

from config import BUILDS, say

MAX_SIZE = 1 << 20


def load_builds(folder=BUILDS):
    out = []
    try:
        names = sorted(os.listdir(folder))
    except OSError:
        return out
    for name in names:
        if not name.lower().endswith(".json"):
            continue
        path = os.path.join(folder, name)
        try:
            if os.path.getsize(path) > MAX_SIZE:
                raise ValueError("слишком большой файл")
            with open(path, encoding="utf-8-sig") as f:
                build = json.load(f)
            if not isinstance(build, dict):
                raise ValueError("это не билд")
        except (OSError, ValueError, RecursionError) as e:
            say("Билд %s пропущен: %s" % (name, e))
            continue
        build["id"] = os.path.splitext(name)[0]
        out.append(build)
    return out
