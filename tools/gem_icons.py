"""Иконки гемов: python tools/gem_icons.py [--dry]
Берёт английские списки Skill_Gems, Support_Gems, Spirit_Gems с poe2db (кэш pg/), находит иконку каждого гема из
data/pro.json, у которого её нет, докачивает недостающие файлы в data/icons (по одному, с паузой, не перезаписывает)
и прописывает поле i в pro.json. Запускать после pro_data.py."""
import html
import json
import re
import sys

import poe2db

ROOT = poe2db.ROOT
ICONS = ROOT / "data" / "icons"
PAGES = ("Skill_Gems", "Support_Gems", "Spirit_Gems")
RE_CELL = re.compile(r'<img[^>]*src="(https://cdn\.poe2db\.tw/image/[^"]+\.webp)"[^>]*></a></div><figcaption[^>]*><a[^>]*>([^<]+)</a>')


def stem(url):
    return re.sub(r"[^A-Za-z0-9_-]", "", url.rsplit("/", 1)[-1].rsplit(".", 1)[0]).lower()


def main(argv):
    dry = "--dry" in argv
    found = {}
    for name in PAGES:
        for url, gem in RE_CELL.findall(poe2db.page("us", name) or ""):
            found.setdefault(html.unescape(gem).strip(), url)
    path = ROOT / "data" / "pro.json"
    pro = json.loads(path.read_text(encoding="utf-8"))
    urls, missing = {}, []
    for g in pro["gems"]:
        u = found.get(g["en"])
        if not u:
            missing.append(g["en"])
        elif not g.get("i"):
            urls[g["en"]] = u
    print(f"гемов {len(pro['gems'])}, иконка найдена для {len(urls)} без иконки, не найдена: {len(missing)}")
    failed, done = [], 0
    for en, u in urls.items():
        s = stem(u)
        f = ICONS / f"{s}.webp"
        if not f.exists() and not dry:
            try:
                b = poe2db.get(u)
            except poe2db.Refused as e:
                print("останавливаюсь:", e)
                break
            if not b or b[:4] != b"RIFF":
                failed.append((en, "не webp"))
                continue
            f.write_bytes(b)
            done += 1
        if f.exists():
            next(g for g in pro["gems"] if g["en"] == en)["i"] = s
    if not dry:
        path.write_text(json.dumps(pro, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"скачано: {done}, не удалось: {len(failed)}, без иконки на сайте: {len(missing)}")
    for en, e in failed:
        print("  fail:", en, e)
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:]))
