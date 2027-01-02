"""Checks the data files. Run with: python3 tests/test_data.py"""
import json
import unittest
from datetime import date
from pathlib import Path

DATA = Path(__file__).parent.parent / "data"
CURRENCIES = {"INR", "CNY", "NGN", "PKR", "AED", "KES", "VND", "PHP", "NPR", "BDT", "USD", "EUR", "HKD", "KRW", "GHS", "BRL", "MXN", "COP", "MAD", "DZD", "UAH", "XAF"}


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

    def test_us_schools_are_complete(self):
        schools = load("us-schools.json")["schools"]
        self.assertEqual(len(schools), 48)
        ids = [s["id"] for s in schools + load("schools.json")["schools"]]
        self.assertEqual(len(set(ids)), len(ids), "a link like #nyu must open one school only")
        page = (DATA.parent / "index.html").read_text()
        for school in schools:
            with self.subTest(school["id"]):
                self.assertGreaterEqual(date.fromisoformat(school["lastChecked"]), date(2026, 12, 31))
                self.assertTrue(school["source"].startswith("https://"))
                self.assertLessEqual(set(school["officialChannels"]), {"Flywire", "Convera", "PayMyTuition", "TransferMate"})
                self.assertTrue(school["officialChannels"] or school["directWire"])
                self.assertNotIn(f'id="{school["id"]}"', page)

    def test_us_bank_payment_is_only_true_where_it_was_confirmed(self):
        schools = load("us-schools.json")["schools"]
        self.assertEqual({s["id"] for s in schools if s["usBankPayment"]}, {"columbia", "harvard", "stanford", "mit", "pennstate", "utdallas", "gatech", "msu", "bu", "westchester", "uw", "rochester"})
        self.assertTrue(all(s["usBankPayment"] in (True, None) for s in schools))

    def test_the_old_cibc_service_is_noted_but_never_a_channel(self):
        schools = {s["id"]: s for s in load("us-schools.json")["schools"]}
        for name in ("purdue", "gatech", "northeastern"):
            self.assertIn("discontinued", schools[name]["notes"])

    def test_rates_cover_every_currency_every_day(self):
        rates = load("rates.json")
        for day, entry in rates["days"].items():
            with self.subTest(day):
                date.fromisoformat(day)
                self.assertIn(entry["source"], rates["sources"])
                self.assertTrue(all(entry[code] > 0 for code in CURRENCIES))

    def test_us_dollar_rates_come_from_the_same_days(self):
        rates = load("rates.json")
        self.assertEqual(list(rates["usdDays"]), list(rates["days"]))
        for day, entry in rates["usdDays"].items():
            cad = rates["days"][day]
            self.assertEqual(entry["source"], cad["source"])
            self.assertAlmostEqual(entry["INR"] / (cad["INR"] / cad["USD"]), 1, places=4)

    def test_every_provider_number_has_a_source_and_date(self):
        data = load("providers.json")
        numbers = [*data["wireCosts"].values(), data["usIncomingWire"], *data["taxes"], *data["typicalDays"].values(), *data["noPrice"]]
        for provider in data["liveProviders"] + data["providers"]:
            self.assertIn(provider["currency"], CURRENCIES)
            self.assertIsInstance(provider["availableToResidents"]["value"], bool, provider["name"])
            numbers.append(provider["availableToResidents"])
        for provider in data["providers"]:
            self.assertIn(provider["type"], {"bank", "app", "exchange"})
            self.assertTrue(provider["markup"] or provider.get("usd"), provider["name"])
            if provider["markup"]:
                self.assertTrue(provider["markup"]["value"] < 0.15, provider["name"])
            numbers += [number for number in (provider["markup"], provider["fee"]) if number]
            if "usd" in provider:
                self.assertTrue(provider["usd"]["value"] < 0.15, provider["name"])
                numbers += [provider["usd"]] + ([provider["usd"]["fee"]] if provider["usd"].get("fee") else [])
        for number in numbers:
            with self.subTest(number):
                date.fromisoformat(number["checked"])
                self.assertTrue(number["source"].startswith("https://"))
                self.assertTrue(number.get("sourceName") or number.get("why"))

    def test_every_markup_matches_the_rates_it_was_worked_out_from(self):
        for provider in load("providers.json")["providers"]:
            for number in (provider["markup"], provider.get("usd")):
                if number and "midRate" in number:
                    self.assertAlmostEqual(number["bankRate"] / number["midRate"] - 1, number["value"], delta=0.00011, msg=provider["name"])

    def test_no_markup_is_below_zero(self):
        """A bank never sells dollars below the market rate, so a negative markup is a wrong rate, such as the buying one."""
        for provider in load("providers.json")["providers"]:
            for key in ("markup", "usd"):
                if provider.get(key):
                    self.assertGreaterEqual(provider[key]["value"], 0, f"{provider['name']} {key}")

    def test_banks_without_a_confirmed_transfer_rate_have_no_price(self):
        data = load("providers.json")
        for name in ("La Banque Postale", "NCBA"):
            self.assertNotIn(name, {p["name"] for p in data["providers"]})
            self.assertEqual([n["dest"] for n in data["noPrice"] if n["name"] == name], ["all"])

    def test_moroccan_banks_have_no_price_because_their_rates_are_for_banknotes(self):
        data = load("providers.json")
        self.assertNotIn("MAD", {p["currency"] for p in data["providers"]})
        [gap] = [n for n in data["noPrice"] if n["currency"] == "MAD"]
        self.assertEqual(gap["dest"], "all")
        self.assertIn("banknotes", gap["why"])

    def test_bangladeshi_banks_use_their_student_file_rate_and_have_no_guessed_fee(self):
        banks = [p for p in load("providers.json")["providers"] if p["currency"] == "BDT"]
        self.assertEqual([b["name"] for b in banks], ["Eastern Bank (EBL)", "Prime Bank"])
        for bank in banks:
            self.assertIsNone(bank["fee"])
            for price in (bank["markup"], bank["usd"]):
                self.assertIn("student file", price["sourceName"])
                self.assertIn("fee", price["note"])
                self.assertEqual(price["midRate"], load("rates.json")["days" if price is bank["markup"] else "usdDays"][price["midDate"]]["BDT"])
                self.assertTrue(price["noteSource"]["source"].startswith("https://"))
                date.fromisoformat(price["noteSource"]["checked"])

    def test_columbia_takes_echeck(self):
        columbia = next(s for s in load("us-schools.json")["schools"] if s["id"] == "columbia")
        self.assertEqual((columbia["usBankPayment"], columbia["source"]), (True, "https://sfs.columbia.edu/content/make-online-payment"))

    def test_lulu_has_no_price_because_we_could_not_confirm_one(self):
        data = load("providers.json")
        self.assertNotIn("LuLu Exchange", {p["name"] for p in data["providers"]})
        self.assertEqual([n["dest"] for n in data["noPrice"] if n["name"] == "LuLu Exchange"], ["all"])

    def test_standard_chartered_nepal_uses_its_own_selling_rates(self):
        bank = next(p for p in load("providers.json")["providers"] if p["name"] == "Standard Chartered Nepal")
        self.assertGreaterEqual(bank["markup"]["checked"], "2027-01-01")
        self.assertTrue(bank["markup"]["source"].startswith("https://www.sc.com/np/"))

    def test_no_two_schools_share_a_link(self):
        links = ["receipt", "methods", "year", "schools", "about", "main", "search", "results"]
        for school in load("schools.json")["schools"] + load("us-schools.json")["schools"]:
            links += [school["id"], *school.get("aliases", [])]
        self.assertEqual(sorted(links), sorted(set(links)))
        for link in links:
            self.assertRegex(link, "^[a-z0-9]+$")

    def test_every_provider_appears_once(self):
        names = [(p["currency"], p["name"]) for p in load("providers.json")["providers"]]
        self.assertEqual(len(names), len(set(names)))

    def test_thin_countries_have_published_us_dollar_rates_too(self):
        counts = {}
        for provider in load("providers.json")["providers"]:
            if "usd" in provider:
                counts[provider["currency"]] = counts.get(provider["currency"], 0) + 1
        for currency in ("PHP", "VND", "KES", "KRW", "GHS", "NPR", "CNY", "HKD"):
            self.assertGreaterEqual(counts.get(currency, 0), 1, currency)

    def test_us_bound_students_have_five_options(self):
        data, live = load("providers.json"), load("live-quotes.json")["usdQuotes"]
        for currency in ("AED", "INR", "KRW", "GHS", "EUR"):  # Kenya has 4: NCBA only publishes cash rates
            banks = [p for p in data["providers"] if p["currency"] == currency and "usd" in p]
            self.assertGreaterEqual(len(banks) + len(live.get(currency, {})), 5, currency)

    def test_every_country_with_two_full_prices_can_be_chosen(self):
        data, quotes = load("providers.json"), load("live-quotes.json")["quotes"]
        names = {(p["currency"], p["name"]) for p in data["providers"] if p["fee"] and p["availableToResidents"]["value"]}
        names |= {(p["currency"], p["name"]) for p in data["liveProviders"] if p["availableToResidents"]["value"] and p["name"] in quotes[p["currency"]]}
        corridors = (DATA.parent / "corridors.js").read_text()
        for code in {currency for currency, _ in names if len([n for n in names if n[0] == currency]) >= 2}:
            self.assertIn(f"code: '{code}'", corridors)

    def test_schools_confirmed_on_their_own_pages(self):
        schools = {s["id"]: s for s in load("schools.json")["schools"]}
        self.assertEqual(schools["uottawa"]["officialChannels"], ["Convera", "PayMyTuition"])
        self.assertEqual(schools["ucalgary"]["officialChannels"], ["Flywire", "Convera"])
        self.assertEqual(schools["umanitoba"]["officialChannels"], ["PayMyTuition", "Convera"])
        self.assertTrue(schools["mcmaster"]["wireAccepted"])
        self.assertEqual(schools["mcmaster"]["wireFee"]["charge"], 100)

    def test_a_wire_charge_has_a_source_and_needs_wires_accepted(self):
        for school in load("schools.json")["schools"]:
            if "wireFee" in school:
                self.assertTrue(school["wireAccepted"], school["id"])
                self.assertTrue(school["wireFee"]["source"].startswith("https://") and school["wireFee"]["sourceName"])
                date.fromisoformat(school["wireFee"]["checked"])

    def test_ghana_has_five_canadian_dollar_banks(self):
        banks = [p for p in load("providers.json")["providers"] if p["currency"] == "GHS" and p["markup"]]
        self.assertGreaterEqual(len(banks), 5)

    def test_only_uae_providers_without_their_own_figures_are_reported_or_miss_a_fee(self):
        uae = [p for p in load("providers.json")["providers"] if p["currency"] == "AED"]
        self.assertEqual({p["name"] for p in uae if not p["fee"]}, {"Lari Exchange"})
        still_reported = {"Emirates NBD", "Emirates Islamic", "Al Ansari Exchange", "Lari Exchange"}
        for dest in ("markup", "usd"):
            self.assertEqual({p["name"] for p in uae if p[dest].get("reported")}, still_reported, dest)

    def test_unclear_taxes_are_kept_out_of_every_total(self):
        taxes = {(t["currency"], t["kind"]): t.get("separate", False) for t in load("providers.json")["taxes"]}
        self.assertEqual(taxes, {("INR", "india-gst"): True, ("INR", "upfront"): False, ("NPR", "amount"): False, ("PHP", "amount"): True, ("KES", "fee"): False})

    def test_ubc_stays_even_though_transfermate_is_not_checked(self):
        ubc = next(s for s in load("schools.json")["schools"] if s["id"] == "ubc")
        self.assertEqual(ubc["officialChannels"], ["TransferMate"])
        self.assertTrue(ubc["acceptsCanadianBillPayment"])
        self.assertNotIn("TransferMate", {q["portal"] for q in load("portal-quotes.json")["CAD"]["quotes"]})

    def test_us_paymytuition_prices_come_from_west_chester(self):
        quotes = load("portal-quotes.json")["USD"]["quotes"]
        self.assertEqual({q["school"] for q in quotes if q["portal"] == "PayMyTuition"}, {"westchester"})

    def test_portal_prices_are_complete(self):
        for dest, file in (("CAD", "schools.json"), ("USD", "us-schools.json")):
            self.check_portal_prices(load("portal-quotes.json")[dest]["quotes"], load(file)["schools"])

    def check_portal_prices(self, quotes, schools):
        schools = {s["id"]: s["officialChannels"] for s in schools}
        self.assertTrue(quotes)
        keys = [(q["school"], q["portal"], q["country"], q["option"]) for q in quotes]
        self.assertEqual(len(keys), len(set(keys)))
        for quote in quotes:
            with self.subTest(quote):
                date.fromisoformat(quote["date"])
                self.assertIn(quote["portal"], schools[quote["school"]])
                self.assertIn(quote["country"], CURRENCIES)
                self.assertIn(quote["category"], {"online_banking", "bank_transfer", "card", "in_person", "other"})
                self.assertAlmostEqual(quote["markup"], quote["total"] / (quote["cad"] * quote["mid"]) - 1, places=5)
                self.assertGreaterEqual(quote["markup"], 0)

    def test_daily_quotes_are_complete(self):
        data = load("live-quotes.json")
        quotes, usd = data["quotes"], data["usdQuotes"]
        self.assertEqual(set(quotes), CURRENCIES)
        self.assertEqual(set(usd), CURRENCIES - {"USD"})
        for currency, providers in [*quotes.items(), *usd.items()]:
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
