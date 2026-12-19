"""Горячая клавиша Ctrl+Alt+E. Сейчас не запускается (в main только лог и буфер)."""
import ctypes
from ctypes import wintypes

from config import say
from state import push
from winapi import user32


def hotkey_loop():
    # Ctrl+Alt+E = "надел последний проверенный предмет"
    if not user32.RegisterHotKey(None, 1, 0x0001 | 0x0002 | 0x4000, 0x45):
        say("Горячая клавиша Ctrl+Alt+E занята — отмечай «надел» кнопкой на странице")
        return
    msg = wintypes.MSG()
    while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) != 0:
        if msg.message == 0x0312:
            push("equip", {})
