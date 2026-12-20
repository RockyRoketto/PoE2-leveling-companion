"""Data checks: python -m unittest discover tests"""
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import check_data  # noqa: E402


class DataTest(unittest.TestCase):
    def test_no_errors(self):
        rep, _, _ = check_data.run()
        self.assertEqual(rep.errors, [])

    def test_names_are_clean(self):
        r = subprocess.run([sys.executable, str(ROOT / "tools" / "names.py"), "--check"], capture_output=True)
        self.assertEqual(r.returncode, 0, r.stdout.decode("utf-8", "replace"))


if __name__ == "__main__":
    unittest.main()
