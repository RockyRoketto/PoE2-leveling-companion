"""Вежливая загрузка страниц poe2db: одна за другой, с паузой, честным User-Agent и кэшем в pg/ (в репо не попадает).
На 403 и 429 останавливается и ничего не обходит. robots.txt сайта закрывает только /*/marked и /*/markdown_history."""
import html
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "pg"
UA = "poe-leveling-companion (+https://github.com/RockyRoketto/PoE2-leveling-companion)"
PAUSE = 1.0


class Refused(SystemExit):
    """Сайт отказал: дальше не идём."""


def text(t):
    """HTML -> строка, как в build.py."""
    t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", t)))
    return re.sub(r"\s+([.,:;%)])", r"\1", t).strip()


def get(url):
    """Байты по адресу или None, если такого нет. Пауза перед каждым запросом."""
    for attempt in range(3):
        time.sleep(PAUSE * (attempt * 3 + 1))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):
                raise Refused("сайт отказал (%d): %s" % (e.code, url))
            if e.code == 404:
                return None
        except OSError:
            pass
    raise Refused("не скачалось: " + url)


def page(lang, slug):
    """Страница https://poe2db.tw/<lang>/<slug> или None, если её нет (это тоже запоминается)."""
    p = CACHE / lang / (re.sub(r"[^A-Za-z0-9_-]", "_", slug) + ".html")
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        body = get("https://poe2db.tw/%s/%s" % (lang, urllib.parse.quote(slug, safe="%")))
        p.write_text((body or b"").decode("utf-8", "replace"), encoding="utf-8")
    return p.read_text(encoding="utf-8") or None
