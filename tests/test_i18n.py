"""Locale checks: python -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import check_i18n  # noqa: E402


class I18nTest(unittest.TestCase):
    def test_dictionaries_match(self):
        errors, warnings = [], []
        d = check_i18n.load()
        check_i18n.check_dicts(d, errors)
        check_i18n.check_usage(d, errors, warnings)
        check_i18n.check_parsers(errors)
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])


if __name__ == "__main__":
    unittest.main()
