"""Начинает сборку с прошлого опубликованного пакета: python tools/seed_data.py prev.json data-pack.zip хэш_папки_data
Так всё, что накопилось за прошлые запуски (новые предметы, имена, локации), не теряется, если сайт сегодня недоступен.
Если data/ в репозитории с тех пор правили (хэш другой) или пакет не проходит проверку, остаётся data/ из репозитория."""
import hashlib
import json
import os
import sys
import tempfile
import zipfile

from data_pack import DATA, SCHEMA, datacheck


def seed(manifest, pack, base, data=DATA):
    """Причина отказа или None, если файлы из пакета легли в data."""
    if manifest.get("schema") != SCHEMA:
        return "другой формат данных"
    if manifest.get("base") != base:
        return "data/ в репозитории изменилась"
    if hashlib.sha256(pack).hexdigest() != manifest.get("zip", {}).get("sha256"):
        return "пакет не совпал с манифестом"
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "p.zip")
        with open(path, "wb") as f:
            f.write(pack)
        files = {}
        with zipfile.ZipFile(path) as z:
            for name in datacheck.SPEC:
                if name in datacheck.OPTIONAL and name not in z.namelist():
                    continue  # старый пакет: остаётся файл из репозитория
                files[name] = z.read(name)
        for name, raw in files.items():
            with open(os.path.join(tmp, name), "wb") as f:
                f.write(raw)
        errs = datacheck.validate(tmp, None)
        if errs:
            return "; ".join(errs[:3])
    for name, raw in files.items():
        with open(os.path.join(data, name), "wb") as f:
            f.write(raw)
    return None


def main(argv):
    try:
        with open(argv[0], encoding="utf-8") as f:
            manifest = json.load(f)
        with open(argv[1], "rb") as f:
            pack = f.read()
        why = seed(manifest, pack, argv[2])
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as e:
        why = repr(e)
    print("начинаю с data/ репозитория: " + why if why else "начинаю с пакета " + manifest["version"])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
