"""Boss and quest hints: every key exists in data/world.json, every boss is covered or listed in docs/hints.md."""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HINTS = json.loads(re.search(r"const HINTS=\s*(\{.*?\n\});", (ROOT / "app/src/core/hints.js").read_text(encoding="utf-8"), re.S).group(1))
ZONES = json.loads((ROOT / "data/world.json").read_text(encoding="utf-8"))["zones"]


def bosses(z):
    return (z.get("be") or z["b"]) + [o.get("e", o["n"]) for o in z["o"] if "Boss" in o["k"]]


class HintsTest(unittest.TestCase):
    def test_keys_exist(self):
        for zid, hints in HINTS.items():
            z = ZONES[zid]
            known = set(bosses(z)) | {o.get("e", o["n"]) for o in z["o"]}
            self.assertEqual(set(hints) - known, set(), zid)

    def test_both_languages(self):
        for hints in HINTS.values():
            for ru, en in hints.values():
                self.assertRegex(ru, "[а-я]")
                self.assertNotRegex(en, "[а-яА-Я]")

    def test_missing_bosses_are_listed(self):
        doc = (ROOT / "docs/hints.md").read_text(encoding="utf-8")
        missing = {n for zid, z in ZONES.items() if z["a"] <= 6 for n in bosses(z) if n not in HINTS.get(zid, {})}
        self.assertEqual({n for n in missing if n not in doc}, set())


if __name__ == "__main__":
    unittest.main()
