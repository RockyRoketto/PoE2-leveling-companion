"""Items, zones and package continuity: python -m unittest discover tests"""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tests")]

import items_sync  # noqa: E402
import poe2db  # noqa: E402
import seed_data  # noqa: E402
import world_sync  # noqa: E402
from test_dataupdate import make_pack  # noqa: E402

WEBP = b"RIFF\0\0\0\0WEBPVP8 "
CARD = ('<a><img src="https://cdn.poe2db.tw/image/%s.webp"/></a></div><div class="flex-grow-1 ms-2">'
        '<a class="whiteitem x" href="y">%s</a>')


def act(*rows):
    return 'Area" class="tab-pane <tbody>' + "".join(
        '<tr><td><a class="WorldAreas" href="/ru/%s">%s</a></td><td>%d</td></tr>' % r for r in rows) + "</tbody>"


class ItemsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        (self.tmp / "icons").mkdir()
        (self.tmp / "icons" / "ring1.webp").write_bytes(WEBP + b"old")
        (self.tmp / "items.json").write_text('{"Старое кольцо":"ring1"}', encoding="utf-8")
        for k, v in {"DATA": self.tmp, "ICONS": self.tmp / "icons", "MIN_FOUND": 1, "PAGES": ("Rings",)}.items():
            p = mock.patch.object(items_sync, k, v)
            p.start()
            self.addCleanup(p.stop)

    def run_sync(self, page, get):
        with mock.patch.object(poe2db, "page", lambda *a: page), mock.patch.object(poe2db, "get", get), mock.patch("builtins.print"):
            code = items_sync.main([])
        return code, json.loads((self.tmp / "items.json").read_text(encoding="utf-8"))

    def test_only_new_items_are_added(self):
        page = CARD % ("a/Other", "Старое кольцо") + CARD % ("b/Ring1", "Новое кольцо")
        code, items = self.run_sync(page, lambda u: WEBP + b"new")
        self.assertEqual((code, items), (0, {"Старое кольцо": "ring1", "Новое кольцо": "ring1_"}))
        self.assertEqual((self.tmp / "icons" / "ring1.webp").read_bytes(), WEBP + b"old")

    def test_refusal_keeps_what_was_done(self):
        def get(url):
            if "Two" in url:
                raise poe2db.Refused("403")
            return WEBP
        code, items = self.run_sync(CARD % ("One", "Первое") + CARD % ("Two", "Второе"), get)
        self.assertEqual((code, sorted(items)), (1, ["Первое", "Старое кольцо"]))

    def test_changed_layout_changes_nothing(self):
        with mock.patch.object(items_sync, "MIN_FOUND", 5):
            code, items = self.run_sync("<html>", None)
        self.assertEqual((code, len(items)), (1, 1))


class WorldTest(unittest.TestCase):
    OLD = {"acts": [{"n": 1, "z": ["G1_1"], "g": []}],
           "zones": {"G1_1": {"n": "Берег", "s": "Shore", "a": 1, "l": 1, "t": 0, "w": 0, "b": [], "o": [], "c": []}}}

    def test_nothing_changed(self):
        new, changed = world_sync.sync(self.OLD, {1: act(("Shore", "Берег", 1))}, None)
        self.assertEqual((new, changed), (self.OLD, []))

    def test_new_zone_and_new_act(self):
        page = '>Id: <span>%s</span> >Act: <span>%d</span> Connections:<a href="/ru/Shore">x</a></div>'
        pages = {1: act(("Shore", "Берег", 1), ("Cave", "Пещера", 2)), 2: act(("Port", "Порт", 9))}
        new, changed = world_sync.sync(self.OLD, pages, lambda s: page % (("G1_2", 1) if s == "Cave" else ("G2_1", 2)))
        self.assertEqual(changed, ["G1_2", "G2_1"])
        self.assertEqual([a["z"] for a in new["acts"]], [["G1_1", "G1_2"], ["G2_1"]])
        self.assertEqual(new["zones"]["G1_2"]["c"], ["G1_1"])


class SeedTest(unittest.TestCase):
    def seed(self, base, mutate=None):
        out = Path(tempfile.mkdtemp())
        raw, m = make_pack(ROOT / "data", mutate)
        m["base"] = "abc"
        return seed_data.seed(m, raw, base, out), len(list(out.iterdir()))

    def test_previous_pack_is_continued(self):
        self.assertEqual(self.seed("abc"), (None, 7))

    def test_repository_edit_wins(self):
        why, files = self.seed("def")
        self.assertTrue(why)
        self.assertEqual(files, 0)

    def test_broken_pack_is_not_used(self):
        why, files = self.seed("abc", ("items.json", lambda raw: b"{}"))
        self.assertTrue(why)
        self.assertEqual(files, 0)


if __name__ == "__main__":
    unittest.main()
