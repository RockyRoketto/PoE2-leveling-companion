"""Player report of the Python helper: python -m unittest discover tests"""
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "helper"))

import found  # noqa: E402
import report  # noqa: E402
from scrub import Scrubber  # noqa: E402

PRE = "2026/01/01 10:00:00 100 3ef [INFO Client 10] "


class ReportTest(unittest.TestCase):
    def test_text(self):
        with mock.patch.dict(os.environ, {"USERNAME": "Ivan Petrov"}):
            s = Scrubber(["Ferret_Run", "Лучница"])
        got = s.text("ferret_run ЛУЧНИЦА ivan D:\\Games\\Ivan Petrov\\x y\\a.txt\n"
                     "a.b@example.com https://example.org/q pobb.in/abc 192.168.0.5 fe80::1ff:fe23 \\\\srv\\share /home/bob/x")
        for bad in ("erret", "ЛУЧНИЦА", "ivan", "Petrov", "Users", "example", "pobb", "192.168", "fe80", "srv", "bob"):
            self.assertNotIn(bad, got)

    def test_log_lines(self):
        s = Scrubber(["Ferret"])
        for line, want in {": Ferret has joined the area.": "<name> has joined the area.",
                           ": Zorro has left the area.": "… has left the area.",
                           ": Вася покинул область.": "… покинул область.",
                           ": Вы получили очко от Zorro.": "Вы получили очко от ….",
                           ": Zorro has invited you to a party.": "",
                           "#Zorro: гильдия на уровне": "",
                           "Вася: я уже достиг 5 уровня": ""}.items():
            self.assertEqual(s.log_line(PRE + line), want, line)

    def test_long_link(self):
        with tempfile.TemporaryDirectory() as tmp:
            lines = [PRE + ": Вы получили %s%s." % ("длинное " * 12, "я" * i) for i in range(1, 61)]
            Path(tmp, "learn.log").write_text("\n".join(lines), encoding="utf-8")
            r = report.build({"note": "очень долго " * 200}, folder=tmp)
        self.assertTrue(r["long"])
        self.assertLessEqual(len(r["url"]), report.MAX_URL)
        self.assertIn(report.FILE, parse_qs(urlsplit(r["url"]).query)["body"][0])
        self.assertTrue(r["text"].startswith("PoE 2 Leveling Companion report"))

    def test_only_the_issue_form_opens(self):
        with mock.patch.object(report, "open_browser") as browser:
            for bad in ("https://evil.example/", report.ISSUE_URL + ".evil.example/?a", "file:///c:/x"):
                with self.assertRaises(ValueError):
                    report.open_issue(bad)
            browser.assert_not_called()

    def test_same_address_in_both_helpers(self):
        go = (ROOT / "internal" / "helper" / "report.go").read_text(encoding="utf-8")
        self.assertEqual(re.search(r'IssueURL = "([^"]+)"', go).group(1), report.ISSUE_URL)


AREA = "2026/01/01 10:00:00 100 3ef [DEBUG Client 10] Generating level "


def item(head, *more):
    return "\r\n".join(["Item Class: " + head, "Rarity: Rare", "Name", "--------", *more])


class FoundTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = tmp.name
        found.start(self.dir)
        self.addCleanup(setattr, found, "FOLDER", None)
        data = mock.patch.object(found, "known", return_value=({"G1_2": {"l": 2}, "G2_13": {"l": 22}}, {"MapCrypt"}, {"a1"}))
        self.known = data.start()
        self.addCleanup(data.stop)

    def text(self):
        return report.build({}, folder=self.dir)["text"]

    def test_areas_levels_passives(self):
        for _ in range(2):
            for line in (AREA + '12 area "G9_new" with seed 1', PRE + "[SCENE] Set Source [Новое место]",
                         AREA + '3 area "G1_2" with seed 1', AREA + '79 area "MapCrypt" with seed 1',
                         AREA + '60 area "G2_13" with seed 1', AREA + '70 area "Hideout_x" with seed 1',
                         PRE + '#Zorro: Generating level 1 area "G9_chat"',
                         PRE + ": Successfully allocated passive skill id: atlas_7, name: Atlas Thing"):
                found.line(line)
        got = self.text()
        for want in ("G9_new (12) Новое место", "G1_2: data 2, log 3", "atlas_7 Atlas Thing"):
            self.assertEqual(got.count(want), 1, want)
        for bad in ("MapCrypt", "G2_13", "Hideout", "G9_chat"):
            self.assertNotIn(bad, got)

    def test_no_data(self):
        self.known.return_value = None
        found.line(AREA + '3 area "G9_new" with seed 1')
        self.assertNotIn("Unknown", self.text())

    def test_items(self):
        way = item("Waystones", "Waystone (Tier 1)", "--------", "Note: ~price 1 exalted")
        found.item(way, only_special=True)
        found.item(way)
        found.item(item("Boots", "+10 to Life"), only_special=True)
        found.item(item("Jewels", "+10 to Life"))
        found.item(item("Jewels", "+12 to Life"))
        for other in ("my password is hunter2", "Item Class: x\nhunter2", "hunter2\n" + way):
            found.item(other)
        found.start(self.dir)  # переживает перезапуск
        got = self.text()
        self.assertEqual(got.count("Waystone (Tier 1)"), 1)
        self.assertEqual(got.count("Item Class: Jewels"), 1)
        for bad in ("hunter2", "exalted", "Boots"):
            self.assertNotIn(bad, got)


if __name__ == "__main__":
    unittest.main()
