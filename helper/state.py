"""Общее состояние помощника и рассылка событий странице."""
import json
import threading

STATE = {"log": None, "online": False, "level": None, "zone": None,
         "area_level": None, "area_id": None, "seen": [], "cls": None, "name": None, "deaths": 0,
         "alloc": [], "fresh": 0}  # alloc: вкачанные таланты, fresh: сколько вложено с последнего уровня
CHARS = {}  # прогресс остальных персонажей, чтобы не терять при переключении
LOCK = threading.Lock()
CLIENTS = []


def push(event, data):
    msg = "event: %s\ndata: %s\n\n" % (event, json.dumps(data, ensure_ascii=False))
    with LOCK:
        for q in list(CLIENTS):
            q.put(msg)


def push_state():
    push("state", STATE)
