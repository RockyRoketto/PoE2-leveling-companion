"""Слежение за Client.txt."""
import os
import time

from config import say
from logfind import find_log
from logparse import process_lines
from parsers import OLD_KEYS
from state import CHARS, NAMES, RECENT, STATE, push_state


def tail_loop():
    path, pos, buf = None, 0, b""
    while True:
        try:
            if path is None or not os.path.isfile(path):
                path = find_log()
                if path is None:
                    if STATE["online"]:
                        STATE["online"], STATE["log"] = False, None
                        push_state()
                    time.sleep(5)
                    continue
                size = os.path.getsize(path)
                start = max(0, size - 800000)
                # прогресс собираем с нуля по всему логу: таланты могли быть вложены давно
                CHARS.clear()
                RECENT.clear()
                NAMES.clear()
                STATE.update(level=None, cls=None, name=None, deaths=0, seen=[], alloc=[], fresh=0, new=False,
                             maps=[], map_ids=[], map_count=0)
                old = []
                with open(path, "rb") as f:
                    while start and f.tell() < start:
                        raw = f.readline()
                        if any(k in raw for k in OLD_KEYS):
                            old.append(raw.decode("utf-8", errors="replace"))
                    start = f.tell()
                    data = f.read(size - start)
                process_lines(old, silent=True)
                lines = data.decode("utf-8", errors="replace").splitlines()
                process_lines(lines, silent=True)
                pos, buf = size, b""
                STATE["log"], STATE["online"] = path, True
                say("Лог найден: %s (ур. %s, зона %s)" % (path, STATE["level"], STATE["zone"]))
                push_state()
            size = os.path.getsize(path)
            if size < pos:
                pos, buf = 0, b""
            if size > pos:
                with open(path, "rb") as f:
                    f.seek(pos)
                    data = f.read(size - pos)
                pos = size
                buf += data
                cut = buf.rfind(b"\n")
                if cut >= 0:
                    chunk, buf = buf[:cut], buf[cut + 1:]
                    process_lines(chunk.decode("utf-8", errors="replace").splitlines(), silent=False)
        except Exception as e:
            say("Ошибка чтения лога: %r" % (e,))
            path = None
        time.sleep(0.5)
