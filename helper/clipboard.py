"""Слежение за буфером обмена: тексты предметов уходят на страницу."""
import ctypes
import os
import time

import found
from config import ROOT, say
from state import push
from winapi import kernel32, user32


def read_clipboard():
    for _ in range(5):
        if user32.OpenClipboard(None):
            try:
                h = user32.GetClipboardData(13)  # CF_UNICODETEXT
                if not h:
                    return None
                p = kernel32.GlobalLock(h)
                if not p:
                    return None
                try:
                    return ctypes.wstring_at(p)
                finally:
                    kernel32.GlobalUnlock(h)
            finally:
                user32.CloseClipboard()
        time.sleep(0.02)
    return None


def save_item(text):
    """Копии предметов целиком — чтобы потом проверить, как игра реально пишет предметы и моды."""
    path = os.path.join(ROOT, "items.log")
    try:
        if os.path.isfile(path) and os.path.getsize(path) > 300000:
            with open(path, "r", encoding="utf-8", errors="replace") as f:
                tail = f.read()[-150000:]
            with open(path, "w", encoding="utf-8") as f:
                f.write(tail)
        with open(path, "a", encoding="utf-8") as f:
            f.write(text.strip() + "\n==========\n")
    except OSError:
        pass


def clipboard_loop():
    seq = user32.GetClipboardSequenceNumber()
    while True:
        time.sleep(0.3)
        try:
            now = user32.GetClipboardSequenceNumber()
            if now == seq:
                continue
            seq = now
            text = read_clipboard()
            if text and text.lstrip().startswith(("Item Class:", "Класс предмета:")) and len(text) < 20000:
                say("Предмет из буфера обмена")
                save_item(text)
                found.item(text, only_special=True)
                push("item", {"text": text})
        except Exception as e:
            say("Ошибка буфера обмена: %r" % (e,))
