"""Автообновление данных: берёт свежий пакет из GitHub Releases, при любой ошибке молча остаётся на прежнем.
Рабочий набор: сначала скачанный (кэш), если он новее и целый; иначе данные из сборки."""
import hashlib
import io
import json
import os
import shutil
import time
import urllib.request
import zipfile

import datacheck
from config import DATA, ROOT, say

BASE = os.environ.get("POE2_DATA_URL") or "https://github.com/RockyRoketto/PoE2-leveling-companion/releases/download/data-latest/"
CACHE = os.environ.get("POE2_CACHE") or os.path.join(
    os.environ.get("LOCALAPPDATA") or os.path.join(os.path.expanduser("~"), ".cache"), "poe-leveling-companion", "data")
SCHEMA = 2
MAX_ZIP = 20 * 1024 * 1024
MAX_FILE = 60 * 1024 * 1024
STALE_DAYS = 28
ACTIVE = {"dir": DATA, "source": "bundled"}


def read_manifest(folder):
    try:
        with open(os.path.join(folder, "manifest.json"), encoding="utf-8") as f:
            m = json.load(f)
        return m if isinstance(m, dict) and isinstance(m.get("version"), str) else None
    except (OSError, ValueError):
        return None


def vkey(m):
    try:
        return tuple(int(x) for x in (m or {}).get("version", "").split("."))
    except ValueError:
        return ()


def pick():
    """Выбирает рабочую папку данных. Вызывается при старте и после обновления."""
    own, cached = read_manifest(DATA), read_manifest(CACHE)
    use_cache = (cached and cached.get("schema") == SCHEMA and vkey(cached) > vkey(own)
                 and not datacheck.validate(CACHE))
    ACTIVE["dir"], ACTIVE["source"] = (CACHE, "downloaded") if use_cache else (DATA, "bundled")
    return ACTIVE["dir"]


def info():
    m = read_manifest(ACTIVE["dir"]) or {}
    age = None
    try:
        age = (time.time() - time.mktime(time.strptime(m["date"], "%Y-%m-%d"))) // 86400
    except (KeyError, ValueError):
        pass
    return {"version": m.get("version"), "date": m.get("date"), "source": ACTIVE["source"],
            "stale": age is None or age > STALE_DAYS}


def fetch(name, limit):
    req = urllib.request.Request(BASE + name, headers={"User-Agent": "poe-leveling-companion"})
    with urllib.request.urlopen(req, timeout=10) as r:
        raw = r.read(limit + 1)
    if len(raw) > limit:
        raise ValueError("слишком большой файл " + name)
    return raw


def install(raw_zip, manifest):
    """Проверяет пакет и подменяет кэш одним переименованием. Бросает исключение, если что-то не так."""
    z = manifest["zip"]
    if hashlib.sha256(raw_zip).hexdigest() != z["sha256"]:
        raise ValueError("не сошлась контрольная сумма пакета")
    tmp = CACHE + ".new"
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    try:
        with zipfile.ZipFile(io.BytesIO(raw_zip)) as zf:
            for name in zf.namelist():
                if name not in datacheck.SPEC:
                    raise ValueError("лишний файл в пакете: " + name)
            for name, meta in manifest["files"].items():
                if name not in datacheck.SPEC or zf.getinfo(name).file_size > MAX_FILE:
                    raise ValueError("неверный файл " + name)
                raw = zf.read(name)
                if hashlib.sha256(raw).hexdigest() != meta["sha256"]:
                    raise ValueError("не сошлась сумма " + name)
                with open(os.path.join(tmp, name), "wb") as f:
                    f.write(raw)
        errs = datacheck.validate(tmp, (read_manifest(DATA) or {}).get("counts"))
        if errs:
            raise ValueError("; ".join(errs[:3]))
        with open(os.path.join(tmp, "manifest.json"), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False)
        old = CACHE + ".old"
        shutil.rmtree(old, ignore_errors=True)
        if os.path.isdir(CACHE):
            os.replace(CACHE, old)
        os.replace(tmp, CACHE)
        shutil.rmtree(old, ignore_errors=True)
    except Exception:
        shutil.rmtree(tmp, ignore_errors=True)
        raise


def check_update():
    """Один проход: сверить версию, при необходимости скачать и поставить. Никогда не падает."""
    try:
        manifest = json.loads(fetch("manifest.json", 1 << 20))
        if manifest.get("schema") != SCHEMA:
            return False
        if vkey(manifest) <= max(vkey(read_manifest(DATA)), vkey(read_manifest(CACHE))):
            return False
        install(fetch(manifest["zip"]["name"], MAX_ZIP), manifest)
        pick()
        say("Данные обновлены до версии %s." % manifest["version"])
        return True
    except Exception as e:
        say("Данные не обновились (%s), работаю на сохранённых." % type(e).__name__)
        return False


def start():
    pick()
    import threading
    threading.Thread(target=check_update, daemon=True).start()
