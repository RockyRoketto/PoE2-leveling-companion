"""Общее состояние помощника и рассылка событий странице."""
import json
import threading

STATE = {"log": None, "online": False, "level": None, "zone": None,
         "area_level": None, "area_id": None, "seen": [], "cls": None, "name": None, "deaths": 0,
         "alloc": [], "fresh": 0, "new": False, "chars": [],
         # эндгейм отдельно от seen: последние карты (текущая в конце), виды карт и новые карты с запуска игры
         "maps": [], "map_ids": [], "map_count": 0}  # alloc: вкачанные таланты, fresh: сколько вложено с последнего уровня
CHARS = {}  # прогресс остальных персонажей, чтобы не терять при переключении
LOCK = threading.Lock()
CLIENTS = []
RECENT = []  # только для отчёта: области по порядку входа
NAMES = set()  # и все имена из строк уровня и смерти, чтобы вырезать их


def push(event, data):
    msg = "event: %s\ndata: %s\n\n" % (event, json.dumps(data, ensure_ascii=False))
    with LOCK:
        for q in list(CLIENTS):
            q.put(msg)


def snapshot():
    """Состояние для страницы вместе со списком известных персонажей."""
    chars = {n: {"name": n, "level": c["level"], "cls": c["cls"]} for n, c in CHARS.items()}
    if STATE["name"]:
        chars[STATE["name"]] = {"name": STATE["name"], "level": STATE["level"], "cls": STATE["cls"]}
    return dict(STATE, chars=[chars[n] for n in sorted(chars)])


def push_state():
    push("state", snapshot())
