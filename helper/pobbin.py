"""Import by link, pobb.in only: one GET of a build page per pasted link, cached on disk.
Never requested: /raw, /json, /xml, /api, /pob, /login (closed by the site's robots.txt)."""
import html
import os
import re
import urllib.error
import urllib.parse
import urllib.request

VERSION = "0.1.0"
REPO = "https://github.com/RockyRoketto/PoE2-leveling-companion"
HOST = "pobb.in"
MAX_BYTES = 1 << 20
TIMEOUT = 10
RE_ID = re.compile(r"^[A-Za-z0-9_-]{4,40}$")
RE_AREA = re.compile(r'<textarea[^>]*aria-label="Path of Building buildcode"[^>]*>(.*?)</textarea>', re.I | re.S)
RE_FALLBACK = re.compile(r"eNr[A-Za-z0-9_+/=-]{200,}")
RE_TITLE = re.compile(r"<title[^>]*>(.*?)</title>", re.I | re.S)
RE_CHALLENGE = re.compile(r"just a moment|cf-chl|challenge-platform|attention required", re.I)
RESERVED = {"raw", "json", "xml", "api", "pob", "login", "oauth2"}


class LinkError(Exception):
    """args[0] is a short code the page turns into text."""


def parse_url(raw):
    """-> (id, canonical url); only https://pobb.in/<id>."""
    try:
        u = urllib.parse.urlsplit(raw.strip())
        ok = u.scheme == "https" and u.netloc == HOST and not u.query and not u.fragment
    except ValueError:
        ok = False
    path = u.path.rstrip("/") if ok else ""
    pid = path[1:]
    if not ok or not path.startswith("/") or not RE_ID.match(pid) or pid.lower() in RESERVED:
        raise LinkError("badlink")
    return pid, "https://%s/%s" % (HOST, pid)


def extract(page):
    """-> (code, title) or None."""
    m = RE_AREA.search(page)
    raw = m.group(1) if m else (RE_FALLBACK.search(page) or [""])[0]
    code = "".join(html.unescape(raw).split())
    if len(code) < 50 or len(code) > 2 << 20 or not code.startswith("eN"):
        return None
    t = RE_TITLE.search(page)
    return code, (html.unescape(t.group(1)).strip()[:120] if t else "")


class _NoOffsite(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise LinkError("refused")  # any redirect is treated as a refusal


def fetch(raw, cache_dir, base=None):
    pid, canon = parse_url(raw)
    path = os.path.join(cache_dir, pid + ".txt")
    try:
        with open(path, encoding="utf-8") as f:
            title, _, code = f.read().partition("\n")
        if code.startswith("eN"):
            return {"code": code, "url": canon, "id": pid, "title": title, "cached": True}
    except OSError:
        pass
    req = urllib.request.Request((base or "https://" + HOST) + "/" + pid, headers={
        "User-Agent": "poe-leveling-companion/%s (+%s)" % (VERSION, REPO), "Accept": "text/html"})
    try:
        with urllib.request.build_opener(_NoOffsite).open(req, timeout=TIMEOUT) as r:
            body = r.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as e:
        raise LinkError({404: "notfound", 429: "ratelimit", 401: "refused", 403: "refused", 503: "refused"}.get(e.code, "network"))
    except TimeoutError:
        raise LinkError("timeout")
    except (urllib.error.URLError, OSError):
        raise LinkError("network")
    if len(body) > MAX_BYTES:
        raise LinkError("toolarge")
    page = body.decode("utf-8", "replace")
    got = extract(page)
    if not got:
        raise LinkError("refused" if RE_CHALLENGE.search(page) else "nocode")
    try:
        os.makedirs(cache_dir, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(got[1] + "\n" + got[0])
    except OSError:
        pass
    return {"code": got[0], "url": canon, "id": pid, "title": got[1]}
