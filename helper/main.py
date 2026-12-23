"""
PoE2 Assistant — локальный помощник.

Что делает (всё только на твоём компьютере, наружу ничего не уходит):
  1. Сам находит Client.txt и следит за ним: уровень, зона, смерти.
  2. Следит за буфером обмена: когда ты жмёшь Ctrl+C на предмете в игре,
     текст предмета уходит на страницу (читаются только тексты, начинающиеся с "Item Class:").
  3. Отдаёт страницу на http://127.0.0.1:8765 (доступна только с этого компьютера).

Запуск: двойной клик по start.bat.
"""
import os
import threading
import webbrowser
from http.server import ThreadingHTTPServer

from clipboard import clipboard_loop
import dataupdate
import found
from config import PORT, ROOT, say
from server import Handler
from tail import tail_loop


def main():
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        say("Порт %d занят — похоже, помощник уже запущен. Открываю страницу." % PORT)
        if not os.environ.get("POE2_NOBROWSER"):
            webbrowser.open("http://127.0.0.1:%d" % PORT)
        return
    server.daemon_threads = True
    dataupdate.start()
    found.start(ROOT)
    for fn in (tail_loop, clipboard_loop):  # хоткеев больше нет: только Ctrl+C в игре
        threading.Thread(target=fn, daemon=True).start()
    say("Помощник запущен: http://127.0.0.1:%d  (закрой это окно, чтобы остановить)" % PORT)
    say("Жду игру. Лог найдётся сам, как только она запустится.")
    if not os.environ.get("POE2_NOBROWSER"):
        threading.Timer(1.0, lambda: webbrowser.open("http://127.0.0.1:%d" % PORT)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
