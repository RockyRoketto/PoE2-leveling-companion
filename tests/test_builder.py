"""Constructor files: icons the page refers to exist, every weapon has a name in both languages, files stay short"""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
read = lambda rel: (ROOT / rel).read_text(encoding="utf-8")
FILES = ["core/support.js", "core/search.js", "core/catalog.js", "core/builder.js", "core/asc.js", "core/names.js", "ui/builder.js", "ui/builder-view.js", "styles/builder.css"]


class BuilderFilesTest(unittest.TestCase):
    def test_weapon_icons_and_names(self):
        weapons = re.findall(r"\['(\w+)','(\w+)'\]", re.search(r"const WEAPONS=\[(.*?)\];", read("app/src/core/catalog.js")).group(1))
        self.assertEqual(len(weapons), 11)
        icons = ROOT / "data" / "icons"
        for key, icon in weapons:
            if icons.is_dir():
                self.assertTrue((icons / (icon + ".webp")).is_file(), icon)
            for lang in ("ru", "en"):
                self.assertIn("weapon." + key, json.loads(read(f"app/src/i18n/{lang}.json")))
            self.assertIn(key, read("app/src/core/items.js"))  # the item judge knows the class

    def test_class_faces_have_icons(self):
        faces = re.findall(r"(\w+):'([^']+)'", re.search(r"const FACE=\{(.*?)\};", read("app/src/ui/builder-view.js")).group(1))
        data = ROOT / "data" / "pro.json"
        if not data.is_file():
            self.skipTest("no data")
        pro = {g["en"]: g["i"] for g in json.loads(data.read_text(encoding="utf-8"))["gems"]}
        for cls, skill in faces:
            self.assertTrue(pro.get(skill), cls)

    def test_files_up_to_300_lines(self):
        for f in FILES:
            n = len(read("app/src/" + f).splitlines())
            self.assertLessEqual(n, 300, f)
        for f in ("tests/builder_tests.js", "tests/core_tests.js", "tests/asc_tests.js"):
            self.assertLessEqual(len(read(f).splitlines()), 300, f)


if __name__ == "__main__":
    unittest.main()
