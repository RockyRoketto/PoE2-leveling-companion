"""Разбор лога: python -m unittest discover tests"""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "helper"))

import logparse  # noqa: E402
from state import CHARS, STATE  # noqa: E402

P = "2025/01/01 10:00:00 1 a [INFO Client 1] "


def reset():
    CHARS.clear()
    STATE.update(level=None, cls=None, name=None, deaths=0, seen=[], alloc=[], fresh=0,
                 zone=None, area_level=None, area_id=None)


class ParseTest(unittest.TestCase):
    def setUp(self):
        reset()
        logparse.learn = lambda line: None

    def feed(self, *lines):
        logparse.process_lines([P + x for x in lines], silent=True)

    def test_level_en_and_ru(self):
        self.feed(": Hero (Ranger) is now level 5")
        self.assertEqual((STATE["name"], STATE["cls"], STATE["level"]), ("Hero", "Ranger", 5))
        self.feed(": Hero (Следопыт) достигает 7 уровня")
        self.assertEqual(STATE["level"], 7)

    def test_zone_scene_area(self):
        self.feed(": You have entered Clearfell.")
        self.assertEqual(STATE["zone"], "Clearfell")
        self.feed(": Вы вошли в область Клирфелл.")
        self.assertEqual(STATE["zone"], "Клирфелл")
        self.feed("[SCENE] Set Source [Акт 2]")
        self.assertEqual(STATE["zone"], "Клирфелл")
        self.feed('Generating level 6 area "G1_2"')
        self.assertEqual((STATE["area_level"], STATE["area_id"], STATE["seen"]), (6, "G1_2", ["G1_2"]))

    def test_alloc_and_death(self):
        self.feed(": Hero (Ranger) is now level 3",
                  "Successfully allocated passive skill id: a1, x",
                  "Successfully allocated passive skill id: b2, x",
                  "Successfully unallocated passive skill id: a1, x",
                  ": Hero has been slain.", ": Other has been slain.")
        self.assertEqual((STATE["alloc"], STATE["fresh"], STATE["deaths"]), (["b2"], 2, 1))

    def test_unknown_line_ignored(self):
        self.feed(": something unexpected")
        self.assertIsNone(STATE["level"])


if __name__ == "__main__":
    unittest.main()
