"""Очистка всего, что идёт в публичный отчёт. Держать в паре с internal/helper/scrub.go."""
import os
import re

RE_LOCAL = re.compile(r"https?://(?:127\.0\.0\.1|localhost):\d+/")
RULES = [(re.compile(p, re.I), to) for p, to in (
    (r"[^\s<>()\"',;]+@[^\s<>()\"',;]+\.[^\s<>()\"',;]+", "<mail>"),
    (r"(?:\b(?:https?|wss?|ftp)://|\bwww\.)[^\s\"'<>)]+", "<link>"),
    # в пути бывают пробелы, поэтому он забирает остаток строки
    (r"(?:file:/+|\b[a-z]:[\\/]|\\\\|%[a-z]+%|/(?:users|home)/)[^\"<>|\r\n]*", "<path>"),
    (r"\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b", "<ip>"),
    (r"\b(?:[0-9a-f]{1,4}:){3,7}[0-9a-f]{1,4}\b|(?:\b(?:[0-9a-f]{1,4}:)*[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?", "<ip>"),
    (r"\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|ru|gg|io|in|tw|me|tv)\b(?:/[^\s\"'<>)]*)?", "<link>"),
)]
RE_WORD = re.compile(r"\w+")
# системное сообщение про других людей: имя может стоять где угодно
RE_SOCIAL = re.compile(r"party|invit|trade|friend|guild|afk|dnd|auto-?reply|whisper|online|offline|ignor|"
                       r"групп|отряд|приглаш|обмен|торг|друг|друз|гильди|ответ|в сети|игнор|player|игрок|duel|дуэл", re.I)
RE_SYSTEM = re.compile(r"^(?:\S+ \S+ \d+ \S+ )?\[[A-Z]+ Client \d+\] : (.*)$")
# первые слова игровых сообщений, которые не могут быть именем
SAFE_START = set((
    "you your the a an this that there these not cannot can failed item items no trial waystone map atlas passive skill gem "
    "вы вам ваш ваша ваше ваши не нельзя невозможно этот эта это эти предмет умение испытание карта путевой атлас пассивное "
    "камень получено получен получена ошибка для недостаточно").split())


class Scrubber:
    def __init__(self, names):
        all_names = list(names) + [os.environ.get("USERNAME") or "", os.environ.get("COMPUTERNAME") or ""]
        self.names = {w.lower() for n in all_names for w in RE_WORD.findall(str(n)) if len(w) >= 3}

    def text(self, t):
        t = RE_LOCAL.sub("", t)
        for rx, to in RULES:
            t = rx.sub(to, t)
        return RE_WORD.sub(lambda m: "<name>" if m.group().lower() in self.names else m.group(), t)

    def log_line(self, line):
        """Только системные сообщения; всё, что может быть именем, закрыто."""
        m = RE_SYSTEM.match(line.strip())
        msg = m.group(1).strip() if m else ""
        if not msg or len(msg) > 200 or any(c in msg for c in '"«»“”@') or RE_SOCIAL.search(msg):
            return ""
        msg = self.text(msg)
        cyr = bool(re.search("[а-яё]", msg, re.I))
        out, last, first, kept = [], 0, True, 0
        for m in RE_WORD.finditer(msg):
            w, a, b = m.group(), m.start(), m.end()
            out.append(msg[last:a])
            last = b
            tag = a > 0 and msg[a - 1] == "<" and msg[b:b + 1] == ">"
            start = first or msg[:a].rstrip(" ").endswith((".", ":"))
            first = False
            if tag or (w.isdigit() and len(w) < 6):
                out.append(w)
            elif w.lower() in SAFE_START if start else not suspicious(w, cyr):
                out.append(w)
                kept += 1
            else:
                out.append("…")
        out.append(msg[last:])
        return "".join(out) if kept else ""


def suspicious(w, cyr_line):
    """Слово в середине фразы, которое может быть именем."""
    if any(c.isupper() or c.isdigit() or c == "_" for c in w):
        return True
    latin = bool(re.search("[a-z]", w))
    cyr = bool(re.search("[а-яё]", w))
    if re.sub("[a-zа-яё]", "", w):
        return True
    return latin and (cyr or cyr_line)
