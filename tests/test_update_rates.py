"""Run with: python3 tests/test_update_rates.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import update_rates as ur

GOOD = {"INR": 64.9, "CNY": 4.6, "NGN": 965.1, "PKR": 192.5, "AED": 2.55, "KES": 90.2, "VND": 18069.1}


class Extract(unittest.TestCase):
    def test_keeps_only_our_currencies_whatever_the_case(self):
        raw = {code.lower(): value for code, value in GOOD.items()} | {"usd": 0.7}
        self.assertEqual(ur.extract(raw), GOOD)

    def test_a_missing_currency_is_an_error(self):
        with self.assertRaisesRegex(ValueError, "NGN"):
            ur.extract({k: v for k, v in GOOD.items() if k != "NGN"})

    def test_a_zero_rate_is_an_error(self):
        with self.assertRaisesRegex(ValueError, "PKR"):
            ur.extract(GOOD | {"PKR": 0})


class AddDay(unittest.TestCase):
    def test_days_stay_in_date_order_and_record_their_source(self):
        days = ur.add_day({"2026-12-30": {"source": "a", **GOOD}}, "2026-12-29", GOOD, "b")
        self.assertEqual(list(days), ["2026-12-29", "2026-12-30"])
        self.assertEqual(days["2026-12-29"]["source"], "b")

    def test_oldest_days_are_dropped_past_the_limit(self):
        days = {f"2026-01-0{n}": {} for n in range(1, 5)}
        self.assertEqual(list(ur.add_day(days, "2026-01-05", GOOD, "a", keep=2)), ["2026-01-04", "2026-01-05"])


if __name__ == "__main__":
    unittest.main()
