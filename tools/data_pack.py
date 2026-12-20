"""Собирает пакет данных: data-pack.zip + manifest.json.
Запуск: python tools/data_pack.py [папка_вывода] [--prev manifest_прошлого.json]
Версия: ГГГГ.ММ.ДД; если такая уже была, прибавляется .N."""
import hashlib
import json
import os
import sys
import time
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "helper"))
import datacheck  # noqa: E402

DATA = os.path.join(ROOT, "data")
SCHEMA = 1  # менять, когда формат данных ломает старые версии программы


def next_version(prev):
    base = time.strftime("%Y.%m.%d", time.gmtime())
    pv = (prev or {}).get("version", "")
    if pv.split(".")[:3] == base.split("."):
        n = int(pv.split(".")[3]) + 1 if pv.count(".") >= 3 else 1
        return "%s.%d" % (base, n)
    return base


def main():
    args = sys.argv[1:]
    prev = None
    if "--prev" in args:
        i = args.index("--prev")
        try:
            with open(args[i + 1], encoding="utf-8") as f:
                prev = json.load(f)
        except (OSError, ValueError):
            print("прошлый манифест недоступен, сверка с ним пропущена")
        del args[i:i + 2]
    out = args[0] if args else os.path.join(ROOT, "dist")
    errs = datacheck.validate(DATA, (prev or {}).get("counts"))
    if errs:
        print("ПАКЕТ НЕ ПРОШЁЛ ПРОВЕРКУ:")
        for e in errs:
            print(" -", e)
        return 1
    os.makedirs(out, exist_ok=True)
    zpath = os.path.join(out, "data-pack.zip")
    files = {}
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for name in sorted(datacheck.SPEC):
            with open(os.path.join(DATA, name), "rb") as f:
                raw = f.read()
            files[name] = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            z.writestr(zipfile.ZipInfo(name, (2020, 1, 1, 0, 0, 0)), raw, zipfile.ZIP_DEFLATED)
    data, _ = datacheck.load_all(DATA)
    with open(zpath, "rb") as f:
        zraw = f.read()
    manifest = {
        "schema": SCHEMA,
        "version": next_version(prev),
        "date": time.strftime("%Y-%m-%d", time.gmtime()),
        "zip": {"name": "data-pack.zip", "size": len(zraw), "sha256": hashlib.sha256(zraw).hexdigest()},
        "files": files,
        "counts": datacheck.counts(data),
    }
    with open(os.path.join(out, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print("пакет", manifest["version"], manifest["counts"], "->", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
