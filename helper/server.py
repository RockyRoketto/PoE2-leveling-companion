"""Локальный HTTP-сервер: страница, данные, поток событий."""
import json
import os
import queue
import re
from http.server import BaseHTTPRequestHandler

from builds import load_builds
import dataupdate
import found
import pobbin
import report
from config import DATA, PORT, POBBIN_CACHE, WEB
from learn import learn_mod
from logparse import pick_char
from state import CLIENTS, LOCK, snapshot

RE_DATA = re.compile(r"^/data/(?:icons/)?[A-Za-z0-9_-]+\.(?:webp|json)$")
# только исходники страницы из app/src, без ".." (точка допустима лишь в расширении)
RE_ASSET = re.compile(r"^/app/src/(?:[a-z0-9_-]+/)*[a-z0-9_-]+\.(?:js|css|json)$")
ASSET_TYPES = {".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8"}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def host_ok(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        return host in ("127.0.0.1", "localhost")

    def send_body(self, body, ctype, cache):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, path, ctype, cache):
        try:
            with open(path, "rb") as f:
                body = f.read()
        except OSError:
            self.send_error(404)
            return
        self.send_body(body, ctype, cache)

    def do_POST(self):
        origins = ("http://127.0.0.1:%d" % PORT, "http://localhost:%d" % PORT)
        if not self.host_ok() or self.headers.get("Origin") not in origins:
            self.close_connection = True
            self.send_error(403)
            return
        if self.path.split("?")[0] == "/import-link":
            self.import_link()
            return
        if self.path.split("?")[0] == "/char":
            self.pick()
            return
        if self.path.startswith("/report"):
            self.report()
            return
        if self.path.split("?")[0] != "/learn":
            self.close_connection = True
            self.send_error(404)
            return
        n = int(self.headers.get("Content-Length") or 0)
        if n > 8192:
            self.close_connection = True
            self.send_error(413)
            return
        try:
            data = json.loads(self.rfile.read(n).decode("utf-8"))
            for line in list(data.get("lines", []))[:40]:
                learn_mod(str(line)[:200])
        except Exception:
            self.close_connection = True
            self.send_error(400)
            return
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def report(self):
        """/report строит и отдаёт текст; open и save берут только его, из запроса ничего."""
        path = self.path.split("?")[0]
        n = int(self.headers.get("Content-Length") or 0)
        if n > 65536 or path not in ("/report", "/report/item", "/report/open", "/report/save"):
            self.close_connection = True
            self.send_error(400)
            return
        raw = self.rfile.read(n)
        try:
            if path == "/report/item":  # предмет, который страница поняла не целиком
                found.item(str(json.loads(raw.decode("utf-8")).get("text") or ""))
                self.send_response(204)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            if path == "/report":
                report.LAST.update(report.build(json.loads(raw.decode("utf-8"))))
                self.send_body(json.dumps(report.LAST, ensure_ascii=False).encode("utf-8"),
                               "application/json; charset=utf-8", "no-store")
                return
            if not report.LAST:
                self.send_error(409)
                return
            if path == "/report/open":
                report.open_issue(report.LAST["url"])
            else:
                report.save(report.LAST["text"])
        except (ValueError, TypeError, AttributeError, OSError):
            self.close_connection = True
            self.send_error(400)
            return
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def pick(self):
        try:
            n = min(int(self.headers.get("Content-Length") or 0), 16384)
            d = json.loads(self.rfile.read(n))
            ok = pick_char(str(d["name"]), int(d.get("level") or 0), str(d.get("cls") or ""),
                           list(d.get("alloc") or []), int(d.get("deaths") or 0))
        except (ValueError, KeyError, TypeError):
            ok = False
        if not ok:
            self.close_connection = True
            self.send_error(400)
            return
        self.send_response(204)
        self.end_headers()

    def import_link(self):
        n = int(self.headers.get("Content-Length") or 0)
        try:
            if n > 2048:
                raise ValueError
            url = str(json.loads(self.rfile.read(n).decode("utf-8")).get("url", ""))
        except Exception:
            self.close_connection = True
            self.send_error(400)
            return
        try:
            out = pobbin.fetch(url, POBBIN_CACHE)
        except pobbin.LinkError as e:
            out = {"error": e.args[0]}
        self.send_body(json.dumps(out).encode("utf-8"), "application/json; charset=utf-8", "no-store")

    def do_GET(self):
        if not self.host_ok():
            self.send_error(403)
            return
        path = self.path.split("?")[0]
        if path in ("/", "/index.html"):
            self.send_file(os.path.join(WEB, "index.html"), "text/html; charset=utf-8", "no-cache")
        elif path == "/favicon.ico":
            self.send_file(os.path.join(WEB, "favicon.ico"), "image/x-icon", "max-age=604800")
        elif RE_ASSET.match(path):
            rel = path[len("/app/"):]
            ext = os.path.splitext(rel)[1]
            self.send_file(os.path.join(WEB, *rel.split("/")), ASSET_TYPES[ext], "no-cache")
        elif RE_DATA.match(path):
            # только свои картинки и базы из папки data, без подпапок и ".."
            name = path[len("/data/"):]
            js = name.endswith(".json")
            # базы из свежего пакета, если он есть; картинки всегда из сборки
            folder = dataupdate.ACTIVE["dir"] if js and name != "manifest.json" else DATA
            if name == "endgame.json" and not os.path.isfile(os.path.join(folder, name)):
                folder = DATA  # в старом пакете этого файла нет
            self.send_file(os.path.join(folder, *name.split("/")),
                           "application/json; charset=utf-8" if js else "image/webp",
                           "no-cache" if js else "max-age=604800")
        elif path == "/data-info":
            self.send_body(json.dumps(dataupdate.info()).encode("utf-8"), "application/json", "no-cache")
        elif path == "/builds":
            body = json.dumps(load_builds(), ensure_ascii=False).encode("utf-8")
            self.send_body(body, "application/json; charset=utf-8", "no-cache")
        elif path == "/events":
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            q = queue.Queue()
            with LOCK:
                CLIENTS.append(q)
            try:
                self.wfile.write(("event: state\ndata: %s\n\n" % json.dumps(snapshot(), ensure_ascii=False)).encode("utf-8"))
                self.wfile.flush()
                while True:
                    try:
                        msg = q.get(timeout=15)
                    except queue.Empty:
                        msg = ": ping\n\n"
                    self.wfile.write(msg.encode("utf-8"))
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
                pass
            finally:
                with LOCK:
                    if q in CLIENTS:
                        CLIENTS.remove(q)
        else:
            self.send_error(404)
