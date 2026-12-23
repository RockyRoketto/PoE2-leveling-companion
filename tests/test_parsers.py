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
    STATE.update(level=None, cls=None, name=None, deaths=0, seen=[], alloc=[], fresh=0, maps=[], map_ids=[], map_count=0,
                 zone=None, area_level=None, area_id=None, new=False)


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

    def test_new_character_and_pick(self):
        area = 'Generating level 1 area "G1_1"'
        self.feed(area, ": Old (Ranger) is now level 6", 'Generating level 5 area "G1_5"', area)
        self.assertEqual((STATE["new"], STATE["name"], STATE["level"]), (True, None, 1))
        self.feed(": Fresh has been slain.")
        self.assertEqual((STATE["new"], STATE["name"], STATE["deaths"]), (False, "Fresh", 1))
        logparse.push_state = lambda: None
        self.assertTrue(logparse.pick_char("Old"))
        self.assertFalse(logparse.pick_char("Nobody"))
        self.assertEqual((STATE["name"], STATE["level"], STATE["deaths"]), ("Old", 6, 0))
        self.feed(": Fresh has been slain.")
        self.assertEqual((STATE["name"], STATE["deaths"]), ("Fresh", 2))

    def test_pick_character_the_log_does_not_know(self):
        logparse.push_state = lambda: None
        self.feed(": Hero (Ranger) is now level 6")
        self.assertTrue(logparse.pick_char("Saved", 30, "Witch", ["a1"], 2))
        self.assertEqual((STATE["name"], STATE["level"], STATE["cls"], STATE["alloc"], STATE["deaths"]),
                         ("Saved", 30, "Witch", ["a1"], 2))
        self.feed(": Hero (Ranger) is now level 7")
        self.assertEqual((STATE["name"], STATE["level"]), ("Hero", 7))

    def test_unknown_line_ignored(self):
        self.feed(": something unexpected")
        self.assertIsNone(STATE["level"])

    def test_maps_of_a_synthetic_log(self):
        # the area lines are made up: no real endgame log is available yet
        def enter(level, area, seed):
            self.feed('Generating level %d area "%s" with seed %s' % (level, area, seed))
        self.feed(": Hero (Ranger) is now level 66")
        enter(70, "MapSteamingSprings", 123)
        self.feed(": Hero has been slain.")
        enter(70, "HideoutFelled", 1)
        enter(70, "MapSteamingSprings", 123)
        self.assertEqual(STATE["maps"], [{"id": "MapSteamingSprings", "level": 70, "seed": "123", "deaths": 1}])
        self.assertEqual((STATE["map_count"], STATE["seen"]), (1, ["HideoutFelled"]))
        for i in range(30):
            enter(72, "MapForge", 1000 + i)
        self.assertEqual((len(STATE["maps"]), STATE["map_ids"]), (20, ["MapSteamingSprings", "MapForge"]))
        self.feed("***** LOG FILE OPENING *****")
        self.assertEqual(STATE["map_count"], 0)


if __name__ == "__main__":
    unittest.main()
