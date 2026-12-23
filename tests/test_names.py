"""Pairing of Russian and English names from poe2db pages (tools/world_en.py, tools/gem_ru.py). No network."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))

import gem_ru  # noqa: E402
import names  # noqa: E402
import world_en  # noqa: E402


class WorldTest(unittest.TestCase):
    def test_pairs_by_position(self):
        n, g = {}, {}
        ok = world_en.pair([("Boss", "Босс", ["+10% к силе"])], [("Boss", "The Boss", ["+10% to Strength"])], n, g)
        self.assertTrue(ok)
        z = {"b": ["Босс"], "o": [{"n": "Босс", "r": ["+10% к силе"]}, {"n": "Нет пары", "r": ["x"]}]}
        lost = world_en.fill(z, n, g, {})
        self.assertEqual((z["be"], z["o"][0]["e"], z["o"][0]["re"]), (["The Boss"], "The Boss", ["+10% to Strength"]))
        self.assertNotIn("e", z["o"][1])
        self.assertEqual(lost, ["Нет пары", "x"])

    def test_different_order_is_not_paired(self):
        n, g = {}, {}
        self.assertFalse(world_en.pair([("Boss", "А", [])], [("Chest", "B", [])], n, g))
        self.assertEqual(n, {})


class GemTest(unittest.TestCase):
    def test_dictionary_holds_only_gems_outside_the_list(self):
        pro = {"gems": [{"en": "Spark", "ru": "Spark"}]}
        gem_ru.apply([{"name": "Spark"}, {"name": "Maul"}, {"name": "Reap"}], pro, {"Spark": "Искра", "Maul": "Удар", "Other": "Иное"})
        self.assertEqual(pro, {"gems": [{"en": "Spark", "ru": "Искра"}], "ru": {"Maul": "Удар"}})

    def test_name_taken_by_another_gem_is_dropped(self):
        pro = {"gems": [{"en": "Spark", "ru": "Искра"}], "ru": {"A": "Искра", "B": "Свет", "C": "Свет", "D": "Тень"}}
        self.assertEqual(names.process("pro", pro)["ru"], {"D": "Тень"})


if __name__ == "__main__":
    unittest.main()
