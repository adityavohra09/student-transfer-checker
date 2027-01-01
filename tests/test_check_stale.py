"""Run with: python3 tests/test_check_stale.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import check_stale as cs


def quote(country="INR", portal="Flywire", day="2026-12-31", markup=0.02, option="Bank transfer"):
    return {"country": country, "portal": portal, "school": "uoft", "option": option, "date": day, "markup": markup}


class HighMarkups(unittest.TestCase):
    def test_lists_only_prices_above_20_percent(self):
        lines = cs.high_markups({"quotes": [quote(markup=0.2), quote("NGN", markup=0.4016, option="Visa")]})
        self.assertEqual(len(lines), 1)
        for part in ("NGN", "Flywire", "Visa", "40.16%", "2026-12-31"):
            self.assertIn(part, lines[0])


if __name__ == "__main__":
    unittest.main()
