"""Отчёт игрока: собрать, очистить, открыть форму issue или сохранить файл. Пара internal/helper/report.go."""
import os
import re
import subprocess
import webbrowser
from urllib.parse import urlencode

import dataupdate
import found
from config import ROOT
from scrub import Scrubber
from state import CHARS, LOCK, NAMES, RECENT, STATE

# единственный адрес, который открывается для отчёта
ISSUE_URL = "https://github.com/RockyRoketto/PoE2-leveling-companion/issues/new"
MAX_URL = 5000
FILE = "poe2-report.txt"
FOLDER = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~/.cache"), "poe-leveling-companion")
LAST = {}  # последний показанный отчёт: отправить и сохранить можно только его


def code(s):
    return s if re.fullmatch(r"[A-Za-z0-9_]{1,64}", str(s)) else "-"


def tail(path):
    try:
        with open(path, "rb") as f:
            size = f.seek(0, os.SEEK_END)
            f.seek(max(0, size - 65536))
            lines = f.read().decode("utf-8", errors="replace").splitlines()
        return lines[1:] if size > 65536 else lines
    except OSError:
        return []


def last_unique(lines, n, clean):
    seen, out = set(), []
    for line in reversed(lines):
        s = clean(line)
        key = re.sub(r"\d+", "#", s)
        if s and key not in seen:
            seen.add(key)
            out.append(s)
            if len(out) >= n:
                break
    return out[::-1]


def section(head, lines):
    if not lines:
        return ""
    return "\n### %s\n```\n%s\n```\n" % (head, "\n".join(lines).replace("```", "'''"))


def link(title, body):
    return ISSUE_URL + "?" + urlencode({"title": title, "body": body})


def build(req, folder=ROOT, version="dev"):
    with LOCK:
        names = [str(x) for x in req.get("names") or []] + list(CHARS) + list(NAMES) + [STATE["name"] or ""]
        area, level = STATE["area_id"] or "", STATE["area_level"] or 0
        recent = list(RECENT)
        maps = ["%s (%d)" % (code(m["id"]), m["level"]) for m in STATE["maps"]]
    s = Scrubber(names)
    data = str(dataupdate.info().get("version") or "")
    head = "PoE 2 Leveling Companion report\nApp: %s\nData: %s\nLanguage: %s\nArea: %s, %s, level %d\n" % (
        version, data if re.fullmatch(r"[0-9.]{1,32}", data) else "-", "ru" if req.get("lang") == "ru" else "en",
        code(area), code(req.get("kind") or ""), level)
    note = s.text(str(req.get("note") or "")).strip()[:2000]
    errors = [str(x) for x in (req.get("errors") or [])][-10:]
    # порядок важности: что короткая ссылка берёт первым
    main = [section("Page errors", last_unique(errors, 10, lambda x: " ".join(s.text(x).split())[:300]))]
    main += [section(h, lines) for h, lines in found.blocks(s)]
    rest = section("Recent areas", recent) + section("Recent maps", maps)
    rest += section("Unrecognised log lines", last_unique(tail(os.path.join(folder, "learn.log")), 60, s.log_line))

    def item(x):
        x = x.strip()
        return "" if found.RE_PRIVATE.search(x) else s.text(x)[:200]

    rest += section("Unrecognised item lines", last_unique(tail(os.path.join(folder, "learn_mods.log")), 40, item))

    def what(n):
        return "\n### What happened\n%s\n" % note[:n] if n else ""

    title = "Report %s: %s" % (version, code(area))
    text = head + what(len(note)) + "".join(main) + rest
    out = {"title": title, "text": text, "url": link(title, text), "long": False}
    if len(out["url"]) <= MAX_URL:
        return out
    short = head + "\nFull report: attach %s\n" % FILE
    n = len(note)
    while n and len(link(title, short + what(n))) > MAX_URL:
        n = n * 3 // 4
    short += what(n)
    for x in main:
        if len(link(title, short + x)) <= MAX_URL:
            short += x
    out.update(url=link(title, short), long=True)
    return out


def open_browser(url):
    webbrowser.open(url)


def open_issue(url):
    if not url.startswith(ISSUE_URL + "?"):
        raise ValueError("refused")
    open_browser(url)


def save(text):
    os.makedirs(FOLDER, exist_ok=True)
    path = os.path.join(FOLDER, FILE)
    with open(path, "w", encoding="utf-8-sig", newline="\r\n") as f:
        f.write(text)
    reveal(path)


def reveal(path):
    subprocess.Popen('explorer.exe /select,"%s"' % path)
