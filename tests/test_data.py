"""Checks the data files. Run with: python3 tests/test_data.py"""
import json
import unittest
from datetime import date
from pathlib import Path

DATA = Path(__file__).parent.parent / "data"
CURRENCIES = {"INR", "CNY", "NGN", "PKR", "AED", "KES", "VND", "PHP", "NPR", "BDT", "USD", "EUR", "HKD", "KRW", "GHS"}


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

    def test_every_provider_number_has_a_source_and_date(self):
        data = load("providers.json")
        numbers = [*data["wireCosts"].values(), *data["taxes"], *data["typicalDays"].values(), *data["noPrice"]]
        for provider in data["liveProviders"] + data["providers"]:
            self.assertIn(provider["currency"], CURRENCIES)
            self.assertIsInstance(provider["availableToResidents"]["value"], bool, provider["name"])
            numbers.append(provider["availableToResidents"])
        for provider in data["providers"]:
            self.assertIn(provider["type"], {"bank", "app", "exchange"})
            self.assertTrue(-0.02 < provider["markup"]["value"] < 0.15, provider["name"])
            numbers += [provider["markup"]] + ([provider["fee"]] if provider["fee"] else [])
        for number in numbers:
            with self.subTest(number):
                date.fromisoformat(number["checked"])
                self.assertTrue(number["source"].startswith("https://"))
                self.assertTrue(number.get("sourceName") or number.get("why"))

    def test_daily_quotes_are_complete(self):
        quotes = load("live-quotes.json")["quotes"]
        self.assertEqual(set(quotes), CURRENCIES)
        for currency, providers in quotes.items():
            for name, entry in providers.items():
                with self.subTest(f"{currency} {name}"):
                    self.assertIn(entry["type"], {"bank", "app"})
                    self.assertTrue(entry["source"].startswith("https://"))
                    for point in entry["points"]:
                        date.fromisoformat(point["date"])
                        self.assertGreater(point["total"], point["fee"])
                        self.assertTrue(-0.02 < point["total"] / (point["cad"] * point["mid"]) - 1 < 0.15)


if __name__ == "__main__":
    unittest.main()
