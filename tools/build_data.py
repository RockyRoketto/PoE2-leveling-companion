"""Полное обновление данных: исходники -> data/ -> проверка -> пакет в dist/.
Запуск: python tools/build_data.py [--prev manifest.json] [--icons-since метка_git] [--offline]
--offline: не качать исходники, только проверить и упаковать то, что лежит в data/.
Имена и иконки гемов, новые предметы и изменившиеся локации добираются с poe2db (около 45 страниц и только недостающие
картинки, с паузами). Не вышло: остаются прежние. Руками правится только skills.json (умения встроенных билдов)."""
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


def soft(*a):
    """Шаг, без которого пакет всё равно годен: сайт недоступен или отказал."""
    r = subprocess.run([PY, *a], cwd=ROOT)
    if r.returncode:
        print("пропущено:", os.path.basename(a[0]))


def main():
    args = sys.argv[1:]
    if "--offline" in args:
        args.remove("--offline")
    else:
        ggg = os.path.join(ROOT, "vendor", "ggg")
        run("tools/fetch_sources.py", ggg)
        run("tools/pob_gems.py")
        run("tools/ggg_tree.py", os.path.join(ggg, "data.json"), "data/tree.json")
        soft("tools/asc_data.py")
        run("tools/pro_data.py")
        soft("tools/gem_ru.py")
        soft("tools/gem_icons.py")
        soft("tools/items_sync.py", "--fresh")
        soft("tools/world_sync.py", "--fresh")
        soft("tools/endgame_data.py")
    run("tools/names.py")
    run("tools/data_pack.py", "dist", *args)
    shutil.copyfile(os.path.join(ROOT, "dist", "manifest.json"), os.path.join(ROOT, "data", "manifest.json"))


if __name__ == "__main__":
    main()
