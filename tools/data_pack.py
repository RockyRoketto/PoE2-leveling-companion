"""Собирает пакет данных: data-pack.zip + manifest.json.
Запуск: python tools/data_pack.py [папка_вывода] [--prev manifest_прошлого.json] [--icons-since метка_git] [--base хэш]
--base: из какой версии папки data/ в репозитории собран пакет (tools/seed_data.py решает по ней, с чего начинать).
--icons-since: иконки, которых не было в этой версии программы, сложить в icons-extra.zip рядом (программа докачает их сама).
Версия: ГГГГ.ММ.ДД; если такая уже была, прибавляется .N."""
import hashlib
import json
import os
import subprocess
import sys
import time
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "helper"))
import datacheck  # noqa: E402

DATA = os.path.join(ROOT, "data")
SCHEMA = 2  # менять, когда формат данных ломает старые версии программы


def next_version(prev):
    base = time.strftime("%Y.%m.%d", time.gmtime())
    pv = (prev or {}).get("version", "")
    if pv.split(".")[:3] == base.split("."):
        n = int(pv.split(".")[3]) + 1 if pv.count(".") >= 3 else 1
        return "%s.%d" % (base, n)
    return base


def extra_icons(out, tag):
    """icons-extra.zip с иконками, которых нет в версии tag. Возвращает запись для манифеста или None."""
    r = subprocess.run(["git", "ls-tree", "-r", "--name-only", tag, "data/icons"], cwd=ROOT, capture_output=True, text=True)
    if r.returncode or not r.stdout.strip():
        raise SystemExit("не прочитать список иконок версии " + tag)
    old = {os.path.basename(x) for x in r.stdout.split()}
    new = sorted(f for f in os.listdir(os.path.join(DATA, "icons")) if f.endswith(".webp") and f not in old)
    if not new:
        return None
    path = os.path.join(out, "icons-extra.zip")
    with zipfile.ZipFile(path, "w", zipfile.ZIP_STORED) as z:
        for n in new:
            with open(os.path.join(DATA, "icons", n), "rb") as f:
                z.writestr(zipfile.ZipInfo(n, (2020, 1, 1, 0, 0, 0)), f.read())
    with open(path, "rb") as f:
        return {"name": "icons-extra.zip", "sha256": hashlib.sha256(f.read()).hexdigest(), "files": new}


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
    since = None
    if "--icons-since" in args:
        i = args.index("--icons-since")
        since = args[i + 1]
        del args[i:i + 2]
    base = None
    if "--base" in args:
        i = args.index("--base")
        base = args[i + 1]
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
            if name in datacheck.OPTIONAL and not os.path.exists(os.path.join(DATA, name)):
                continue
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
    if base:
        manifest["base"] = base
    icons = since and extra_icons(out, since)
    if icons:
        manifest["icons"] = icons
    with open(os.path.join(out, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print("пакет", manifest["version"], manifest["counts"], "->", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
