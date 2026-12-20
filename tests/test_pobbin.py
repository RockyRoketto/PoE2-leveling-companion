"""Import by pobb.in link, no network: python -m unittest discover tests"""
import http.server
import os
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "helper"))

import pobbin  # noqa: E402

CODE = "eNr" + "AbC_-1" * 40


def page(body):
    return '<html><head><title data-xx="1">Level 75 Test &amp; Co [PoE 2]</title></head><body>%s</body></html>' % body


class ParseTest(unittest.TestCase):
    def test_good(self):
        for raw in ("https://pobb.in/aUN3tW89p-c6", " https://pobb.in/aUN3tW89p-c6/ "):
            self.assertEqual(pobbin.parse_url(raw), ("aUN3tW89p-c6", "https://pobb.in/aUN3tW89p-c6"))

    def test_bad(self):
        for raw in ("", "pobb.in/abcd1234", "http://pobb.in/abcd1234", "https://evil.com/abcd1234",
                    "https://pobb.in.evil.com/abcd1234", "https://pobb.in@evil.com/abcd1234",
                    "https://user@pobb.in/abcd1234", "https://pobb.in:8443/abcd1234", "https://pobb.in/",
                    "https://pobb.in/abcd1234/raw", "https://pobb.in/raw", "https://pobb.in/api/x",
                    "https://pobb.in/login", "https://pobb.in/abcd1234/json", "https://www.pobb.in/abcd1234",
                    "https://pobb.in/abcd1234?x=1", "https://mobalytics.gg/poe-2/builds/x"):
            with self.assertRaises(pobbin.LinkError, msg=raw):
                pobbin.parse_url(raw)

    def test_extract(self):
        area = '<textarea class="x" aria-label="Path of Building buildcode" readonly="">%s\n%s</textarea>' % (CODE[:60], CODE[60:])
        self.assertEqual(pobbin.extract(page(area)), (CODE, "Level 75 Test & Co [PoE 2]"))
        self.assertEqual(pobbin.extract(page("<p>%s</p>" % CODE))[0], CODE)
        self.assertIsNone(pobbin.extract(page("<p>nothing</p>")))
        self.assertIsNone(pobbin.extract(page('<textarea aria-label="Path of Building buildcode">short</textarea>')))


class FetchTest(unittest.TestCase):
    def serve(self, status, body, location=None):
        seen = []

        class H(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                seen.append((self.path, self.headers.get("User-Agent")))
                self.send_response(status)
                if location:
                    self.send_header("Location", location)
                self.end_headers()
                self.wfile.write(body.encode())

            def log_message(self, *a):
                pass

        srv = http.server.HTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        return "http://127.0.0.1:%d" % srv.server_port, seen

    def run_fetch(self, status, body, location=None):
        base, seen = self.serve(status, body, location)
        with tempfile.TemporaryDirectory() as tmp:
            try:
                r = pobbin.fetch("https://pobb.in/abcd1234", tmp, base)
                again = pobbin.fetch("https://pobb.in/abcd1234", tmp, base)  # from the disk cache
                self.assertTrue(again["cached"])
                return r, seen
            except pobbin.LinkError as e:
                return e.args[0], seen

    def test_ok(self):
        r, seen = self.run_fetch(200, page('<textarea aria-label="Path of Building buildcode">%s</textarea>' % CODE))
        self.assertEqual(r["code"], CODE)
        self.assertEqual(len(seen), 1)
        self.assertTrue(seen[0][1].startswith("poe-leveling-companion/"))

    def test_refusals(self):
        for status, body, loc, want in ((403, "", None, "refused"), (429, "", None, "ratelimit"), (404, "", None, "notfound"),
                                        (200, page("hi"), None, "nocode"), (200, page("Just a moment..."), None, "refused"),
                                        (302, "", "https://evil.example/x", "refused")):
            r, seen = self.run_fetch(status, body, loc)
            self.assertEqual((r, len(seen)), (want, 1), (status, body))

    def test_too_large(self):
        r, _ = self.run_fetch(200, "x" * (pobbin.MAX_BYTES + 10))
        self.assertEqual(r, "toolarge")


if __name__ == "__main__":
    unittest.main()
