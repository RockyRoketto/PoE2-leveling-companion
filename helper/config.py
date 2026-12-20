"""Пути, порт и общий вывод в консоль."""
import os
import sys
import time

try:
    sys.stdout.reconfigure(errors="replace")
except Exception:
    pass

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
WEB = os.path.join(ROOT, "app")
DATA = os.path.join(ROOT, "data")
BUILDS = os.path.join(ROOT, "builds")
POBBIN_CACHE = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~/.cache"), "poe-leveling-companion", "pobbin")
PORT = int(os.environ.get("POE2_PORT") or 8765)


def say(msg):
    print(time.strftime("%H:%M:%S"), msg, flush=True)
