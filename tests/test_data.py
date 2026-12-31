"""Checks the data files. Run with: python3 tests/test_data.py"""
import json
import re
import unittest
from datetime import date
from pathlib import Path

DATA = Path(__file__).parent.parent / "data"
CURRENCIES = {"INR", "CNY", "NGN", "PKR", "AED", "KES", "VND"}


def load(name):
    return json.loads((DATA / name).read_text())


class Data(unittest.TestCase):
    def test_schools_are_complete(self):
        schools = load("schools.json")["schools"]
        self.assertEqual(len({s["id"] for s in schools}), len(schools))
        page = (DATA.parent / "index.html").read_text()
        for school in schools:
            with self.subTest(school["id"]):
                self.assertTrue(school["officialChannels"])
                self.assertTrue(school["source"].startswith("https://"))
                # A school id is also a page link, so it can't match a section of the page.
                self.assertNotIn(f'id="{school["id"]}"', page)

    def test_rates_cover_every_currency_every_day(self):
        rates = load("rates.json")
        for day, entry in rates["days"].items():
            with self.subTest(day):
                date.fromisoformat(day)
                self.assertIn(entry["source"], rates["sources"])
                self.assertTrue(all(entry[code] > 0 for code in CURRENCIES))

    def test_quotes_are_complete(self):
        for quote in load("quotes.json")["quotes"]:
            with self.subTest(quote):
                self.assertIn(quote["currency"], CURRENCIES)
                self.assertIn(quote["kind"], {"school", "alternative"})
                self.assertGreater(quote["cad"], 0)
                self.assertGreater(quote["total"], quote["fee"] or 0)
                self.assertTrue(re.fullmatch(r"\d{4}-\d\d-\d\d", quote["date"]))
                self.assertTrue(quote["source"].startswith("https://") and quote["sourceName"])
                self.assertTrue(quote["days"] is None or quote["days"]["min"] <= quote["days"]["max"])
                self.assertIn("time", quote)


if __name__ == "__main__":
    unittest.main()
