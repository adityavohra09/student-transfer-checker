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
        for part in ("Nigeria", "Flywire", "Visa", "40.16%", "2026-12-31"):
            self.assertIn(part, lines[0])


class OverduePortals(unittest.TestCase):
    def overdue(self, *rows, gone=()):
        lines = cs.overdue_portals({"quotes": list(rows), "notOffered": list(gone)}, "2026-12-31")
        return [line.split("**")[1] for line in lines]

    def test_india_and_china_after_7_days_the_rest_after_30(self):
        rows = [quote("INR", day="2026-12-23"), quote("CNY", day="2026-12-24"), quote("KES", day="2026-12-01"), quote("PHP", day="2026-11-30")]
        self.assertEqual(self.overdue(*rows), ["Philippines · Flywire", "India · Flywire"])

    def test_the_newest_price_counts_and_the_oldest_pair_comes_first(self):
        rows = [quote("KES", day="2026-11-01"), quote("KES", day="2026-12-20"), quote("AED", "Convera", "2026-11-20"), quote("PHP", "Convera", "2026-11-10")]
        self.assertEqual(self.overdue(*rows), ["Philippines · Convera", "United Arab Emirates · Convera"])

    def test_not_offered_is_checked_again_too(self):
        self.assertEqual(self.overdue(gone=[{"country": "UAH", "portal": "PayMyTuition", "date": "2026-11-01"}]), ["Ukraine · PayMyTuition"])


if __name__ == "__main__":
    unittest.main()
