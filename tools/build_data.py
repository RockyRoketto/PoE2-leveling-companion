"""Полное обновление данных: исходники -> data/ -> проверка -> пакет в dist/.
Запуск: python tools/build_data.py [--prev manifest.json] [--offline]
--offline: не качать исходники, только проверить и упаковать то, что лежит в data/.
Имена с poe2db (items, skills, world, pro) обновляются отдельно локальными скриптами: им нужен кэш страниц."""
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PY = sys.executable


def run(*a):
    r = subprocess.run([PY, *a], cwd=ROOT)
    if r.returncode:
        raise SystemExit("шаг упал: " + " ".join(os.path.basename(x) for x in a))


def main():
    args = sys.argv[1:]
    if "--offline" in args:
        args.remove("--offline")
    else:
        ggg = os.path.join(ROOT, "vendor", "ggg")
        run("tools/fetch_sources.py", ggg)
        run("tools/pob_gems.py")
        run("tools/ggg_tree.py", os.path.join(ggg, "data.json"), "data/tree.json")
    run("tools/names.py")
    run("tools/data_pack.py", "dist", *args)
    shutil.copyfile(os.path.join(ROOT, "dist", "manifest.json"), os.path.join(ROOT, "data", "manifest.json"))


if __name__ == "__main__":
    main()
