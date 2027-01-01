"""Run with: python3 tests/test_check_stale.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import check_stale as cs

FROM = {"source": "https://a"}


def quote(country="INR", portal="Flywire", day="2026-12-31", markup=0.02, option="Bank transfer", school="uoft"):
    return {"country": country, "portal": portal, "school": school, "option": option, "date": day, "markup": markup}


class HighMarkups(unittest.TestCase):
    def test_lists_only_prices_above_20_percent(self):
        lines = cs.high_markups({"quotes": [quote(markup=0.2), quote("NGN", markup=0.4016, option="Visa")]})
        self.assertEqual(len(lines), 1)
        for part in ("Nigeria", "Flywire", "Visa", "40.16%", "2026-12-31"):
            self.assertIn(part, lines[0])


class OverduePortals(unittest.TestCase):
    def overdue(self, *rows, gone=(), today="2026-12-31"):  # a Thursday: Monday was the 28th, the first Monday the 7th
        lines = cs.overdue_portals({"quotes": list(rows), "notOffered": list(gone)}, today)
        return [line.split("**")[1] for line in lines]

    def test_india_and_china_are_due_every_monday(self):
        rows = [quote("INR", day="2026-12-27"), quote("CNY", day="2026-12-28")]
        self.assertEqual(self.overdue(*rows), ["India · Flywire"])
        self.assertEqual(self.overdue(*rows, today="2026-12-28"), ["India · Flywire"])
        self.assertEqual(self.overdue(*rows, today="2027-01-04"), ["India · Flywire", "China · Flywire"])

    def test_other_countries_are_due_on_the_first_monday_of_the_month(self):
        rows = [quote("KES", day="2026-12-06"), quote("PHP", day="2026-12-07")]
        self.assertEqual(self.overdue(*rows), ["Kenya · Flywire"])
        self.assertEqual(self.overdue(*rows, today="2027-01-04"), ["Kenya · Flywire", "Philippines · Flywire"])

    def test_before_the_first_monday_last_months_still_counts(self):
        rows = [quote("KES", day="2026-12-06"), quote("PHP", day="2026-12-07")]
        self.assertEqual(self.overdue(*rows, today="2027-01-03"), ["Kenya · Flywire"])

    def test_the_newest_price_counts_and_the_oldest_pair_comes_first(self):
        rows = [quote("KES", day="2026-11-01"), quote("KES", day="2026-12-20"), quote("AED", "Convera", "2026-11-20"), quote("PHP", "Convera", "2026-11-10")]
        self.assertEqual(self.overdue(*rows), ["Philippines · Convera", "United Arab Emirates · Convera"])

    def test_not_offered_is_checked_again_too(self):
        self.assertEqual(self.overdue(gone=[{"country": "UAH", "portal": "PayMyTuition", "date": "2026-11-01"}]), ["Ukraine · PayMyTuition"])


class Report(unittest.TestCase):
    def report(self, cad=(), usd=(), providers=(), live=None, schools=(), today="2026-12-31"):
        prices = lambda rows: {"quotes": list(rows), "notOffered": []}
        data = {"providers": list(providers), "noPrice": [], "usIncomingWire": {"checked": today, **FROM}}
        return cs.report(data, live or {"quotes": {}, "usdQuotes": {}}, {"CAD": prices(cad), "USD": prices(usd)}, list(schools), today)

    def test_canada_comes_first_then_the_united_states(self):
        text = self.report(cad=[quote("KES", day="2026-11-01")], usd=[quote("INR", "Convera", "2026-11-01")])
        canada, states = text.split("# United States")
        self.assertTrue(canada.startswith("# Canada"))
        self.assertIn("Kenya · Flywire", canada)
        self.assertIn("India · Convera", states)
        self.assertNotIn("India · Convera", canada)

    def test_a_side_with_nothing_due_is_left_out(self):
        self.assertNotIn("# Canada", self.report(usd=[quote("INR", day="2026-11-01")]))
        self.assertEqual(self.report(cad=[quote()], usd=[quote()]), "")

    def test_us_dollar_rates_and_quotes_are_listed_under_the_united_states(self):
        fresh, old = {"checked": "2026-12-30", **FROM}, {"checked": "2026-10-01", **FROM}
        bank = {"currency": "INR", "name": "Bank A", "markup": fresh, "fee": None, "usd": {**old, "fee": old}}
        live = {"quotes": {}, "usdQuotes": {"INR": {"Wise": {"points": [{"date": "2026-10-01"}]}}}}
        text = self.report(providers=[bank], live=live)
        self.assertTrue(text.startswith("# United States"))
        for part in ("US dollar markup", "US dollar fee", "Wise"):
            self.assertIn(part, text)

    def test_a_high_price_seen_at_another_school_is_not_a_typo(self):
        here = quote("NGN", markup=0.4016, option="Visa", school="laurier")
        there = quote("NGN", markup=0.4004, option="Visa", school="westchester")
        self.assertEqual(cs.high_markups({"quotes": [here]}, [here, there]), [])
        for other in (there | {"markup": 0.25}, there | {"option": "Bank"}, there | {"portal": "Other"}, here):
            self.assertEqual(len(cs.high_markups({"quotes": [here]}, [here, other])), 1)

    def test_schools_marked_for_a_recheck(self):
        text = self.report(schools=[{"name": "University A", "source": "https://a"}, {"name": "University B", "source": "https://b", "recheck": "Page may be old."}])
        self.assertIn("University B", text)
        self.assertIn("Page may be old.", text)
        self.assertNotIn("University A", text)


if __name__ == "__main__":
    unittest.main()
