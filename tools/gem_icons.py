"""Иконки гемов: python tools/gem_icons.py [папка_кэша] [--dry]
Берёт списки Skill_Gems, Support_Gems, Spirit_Gems с poe2db (3 запроса, кэш в папке), находит иконку
каждого гема из data/pro.json, докачивает недостающие файлы в data/icons (по одному, пауза 1.5 с,
не перезаписывает) и прописывает поле i в pro.json. Запускать после pro_data.py."""
import html
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / "data" / "icons"
PAGES = ("Skill_Gems", "Support_Gems", "Spirit_Gems")
UA = "poe2-companion-data-audit (personal tool; 1 request per 1.5 s)"
RE_CELL = re.compile(r'<img[^>]*src="(https://cdn\.poe2db\.tw/image/[^"]+\.webp)"[^>]*></a></div><figcaption[^>]*><a[^>]*>([^<]+)</a>')
PAUSE = 1.5


def get(url):
    time.sleep(PAUSE)
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40).read()


def stem(url):
    return re.sub(r"[^A-Za-z0-9_-]", "", url.rsplit("/", 1)[-1].rsplit(".", 1)[0]).lower()


def page(cache, name):
    p = cache / f"{name}.html"
    if not p.exists():
        p.write_bytes(get(f"https://poe2db.tw/us/{name}"))
    return p.read_text(encoding="utf-8")


def main(argv):
    dry = "--dry" in argv
    args = [a for a in argv if a != "--dry"]
    cache = Path(args[0]) if args else ROOT / "tools" / ".gem_cache"
    cache.mkdir(parents=True, exist_ok=True)
    found = {}
    for name in PAGES:
        for url, gem in RE_CELL.findall(page(cache, name)):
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
                b = get(u)
            except Exception as e:  # noqa: BLE001
                failed.append((en, str(e)))
                if "403" in str(e) or "429" in str(e):
                    print("сайт отказывает, останавливаюсь:", e)
                    break
                continue
            if b[:4] != b"RIFF":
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
