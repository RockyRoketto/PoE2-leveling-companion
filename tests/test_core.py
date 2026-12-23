"""Runs core_tests.js in a headless Edge or Chrome: python -m unittest discover tests"""
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))

from pob_fixture import make_pob  # noqa: E402
SCRIPTS = ["app/src/i18n/i18n.js", "app/src/core/util.js", "app/src/core/gloss.js", "app/src/core/names.js", "app/src/core/advice-data.js", "app/src/core/advice.js", "app/src/core/weights.js", "app/src/core/items.js", "app/src/core/build.js", "app/src/core/steps.js", "app/src/core/sets.js", "app/src/core/asc.js", "app/src/core/nodes.js", "app/src/core/pobtree.js", "app/src/core/pobstages.js", "app/src/core/import.js", "app/src/core/guideimport.js", "app/src/core/gamebuild.js", "app/src/core/buildzip.js", "app/src/core/guides.js", "app/src/core/chars.js", "app/src/core/support.js", "app/src/core/search.js", "app/src/core/catalog.js", "app/src/core/builder.js", "app/src/core/endgame.js", "tests/endgame_env.js", "app/src/core/world.js", "tests/core_tests.js", "tests/builder_tests.js", "tests/asc_tests.js", "tests/gamebuild_tests.js", "tests/pob_tests.js", "tests/sets_tests.js", "tests/item_tests.js", "tests/advice_tests.js", "tests/endgame_tests.js", "tests/report.js"]


def browsers():
    found = []
    for rel in ("Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"):
        for base in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"):
            path = Path(os.environ.get(base) or "-") / rel
            if path.is_file():
                found.append(str(path))
    return found + [p for p in map(shutil.which, ("chromium", "google-chrome", "chrome", "msedge")) if p]


def run(browser):
    """Results of the page, or None if the browser gave no answer."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        html = Path(tmp) / "core.html"
        html.write_text(page(), encoding="utf-8")
        out = subprocess.run([browser, "--headless=new", "--disable-gpu", "--no-first-run", "--virtual-time-budget=20000",
                              "--user-data-dir=" + os.path.join(tmp, "profile"), "--dump-dom", html.as_uri()],
                             capture_output=True, timeout=90).stdout.decode("utf-8", "replace")
    m = re.search(r"@@([A-Za-z0-9+/=]+)@@", out)
    return m and json.loads(unquote(base64.b64decode(m.group(1)).decode("ascii")))


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def page():
    builds = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in (ROOT / "builds").glob("*.json")}
    tree, gems = json.loads(read("data/tree.json")), json.loads(read("data/gems.json"))
    fx = {"builds": builds, "tree": tree, "gems": gems, "pro": json.loads(read("data/pro.json"))["gems"], "ru": json.loads(read("data/pro.json")).get("ru", {}),
          "pob": make_pob(builds["pathfinder-explosive-concoction"], gems, tree),
          "pathfinder": read("tests/fixtures/pathfinder.txt").strip(),
          "lich": read("tests/fixtures/lich.txt").strip()}
    # страница по file:// не может сама загрузить словари, подставляем их после i18n.js
    dicts = {l: json.loads(read("app/src/i18n/%s.json" % l)) for l in ("ru", "en")}
    js = ["const FX=" + json.dumps(fx) + ";"] + [read(s) for s in SCRIPTS]
    js.insert(2, "I18N.d=" + json.dumps(dicts) + ";I18N.lang='ru';")
    tags = "".join("<script>%s</script>" % s.replace("</script", "<\\/script") for s in js)
    return "<!DOCTYPE html><meta charset=utf-8><body>" + tags


class CoreTest(unittest.TestCase):
    def test_core(self):
        found = browsers()
        if not found:
            self.skipTest("no Chrome or Edge found")
        results = next(filter(None, map(run, found)), None)  # Edge may exit without any output
        self.assertTrue(results, "tests did not finish, the page has a script error")
        self.assertGreater(len(results), 20)
        self.assertTrue(any(name.startswith(".build") for name, _ in results), "the last test file did not run")
        for name, error in results:
            with self.subTest(name):
                self.assertEqual(error, "")


if __name__ == "__main__":
    unittest.main()
