"""Loading of the builds folder: python -m unittest discover tests"""
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "helper"))

import builds  # noqa: E402


class BuildsTest(unittest.TestCase):
    def setUp(self):
        self.said, self.say = [], builds.say
        builds.say = self.said.append

    def tearDown(self):
        builds.say = self.say

    def test_bundled(self):
        self.assertEqual([b["id"] for b in builds.load_builds()], ["lich-contagion", "pathfinder-explosive-concoction"])

    def test_broken_files_are_skipped(self):
        with tempfile.TemporaryDirectory() as tmp:
            for name, text in (("a.json", '{"format": 1}'), ("b.json", "{oops"), ("c.json", "[1]"), ("d.txt", "{}")):
                Path(tmp, name).write_text(text, encoding="utf-8")
            Path(tmp, "e.json").write_bytes(b"\xff\xfe\x00")
            self.assertEqual(builds.load_builds(tmp), [{"format": 1, "id": "a"}])
        self.assertEqual(len(self.said), 3)

    def test_no_folder(self):
        self.assertEqual(builds.load_builds("no-such-folder"), [])


if __name__ == "__main__":
    unittest.main()
