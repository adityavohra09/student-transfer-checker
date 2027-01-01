"""Run with: python3 tests/test_update_rates.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import update_rates as ur

GOOD = {"INR": 64.9, "CNY": 4.6, "NGN": 965.1, "PKR": 192.5, "AED": 2.55, "KES": 90.2, "VND": 18069.1, "PHP": 44.4, "NPR": 103.9, "BDT": 87.0, "USD": 0.7, "EUR": 0.65, "HKD": 5.44, "KRW": 925.3, "GHS": 8.2, "BRL": 3.97, "MXN": 13.9, "COP": 2409.2, "MAD": 7.14, "DZD": 97.5, "UAH": 31.5, "XAF": 429.6}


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


class PickRates(unittest.TestCase):
    primary = ("2026-12-30", GOOD)
    backup = ("2026-12-31", {code: value * 1.01 for code, value in GOOD.items()})

    def test_uses_the_primary_source_when_both_agree(self):
        self.assertEqual(ur.pick_rates(self.primary, self.backup), (*self.primary, "currency-api"))

    def test_refuses_to_publish_when_the_sources_disagree(self):
        bad = ("2026-12-31", GOOD | {"NGN": GOOD["NGN"] * 1.2})
        with self.assertRaisesRegex(ValueError, "NGN"):
            ur.pick_rates(self.primary, bad)

    def test_falls_back_and_says_which_source_was_used(self):
        self.assertEqual(ur.pick_rates(None, self.backup), (*self.backup, "exchangerate-api"))

    def test_primary_alone_is_enough(self):
        self.assertEqual(ur.pick_rates(self.primary, None), (*self.primary, "currency-api"))

    def test_fails_loudly_with_no_source_at_all(self):
        with self.assertRaisesRegex(ValueError, "no source"):
            ur.pick_rates(None, None)


class Backfill(unittest.TestCase):
    def test_a_day_missing_a_new_currency_is_fetched_again(self):
        full = {code: 1 for code in ur.CURRENCIES}
        days = {"2026-01-01": full, "2026-01-02": {"INR": 1}}
        self.assertTrue(ur.is_complete(days, "2026-01-01"))
        self.assertFalse(ur.is_complete(days, "2026-01-02"))
        self.assertFalse(ur.is_complete(days, "2026-01-03"))


class DollarRates(unittest.TestCase):
    def test_home_per_usd_is_home_per_cad_divided_by_usd_per_cad(self):
        days = {"2026-12-31": {"source": "currency-api", "INR": 65.0, "USD": 0.65}}
        self.assertEqual(ur.usd_days(days), {"2026-12-31": {"source": "currency-api", "INR": 100.0, "USD": 1.0}})


if __name__ == "__main__":
    unittest.main()
