"""Run with: python3 tests/test_update_providers.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import check_stale
import update_providers as up

XML = b"""<!--For reference only. Only one request every 5 minutes!--><ExrateList>
<DateTime>12/31/2026 5:11:39 PM</DateTime>
<Exrate CurrencyCode="CAD" CurrencyName="CANADIAN DOLLAR" Buy="17,566.25" Transfer="17,743.68" Sell="18,312.24" />
<Exrate CurrencyCode="USD" CurrencyName="US DOLLAR" Buy="25,790.00" Transfer="25,820.00" Sell="26,240.00" /></ExrateList>"""


class Vietcombank(unittest.TestCase):
    def test_reads_the_selling_rate_and_its_date(self):
        self.assertEqual(up.read_vietcombank(XML), ("2026-12-31", {"CAD": 18312.24, "USD": 26240.0}))

    def test_updates_both_the_canadian_and_the_us_price(self):
        bank = {"name": "Vietcombank", "markup": {"source": "https://a"}, "usd": {"source": "https://a"}}
        up.update_vietcombank([bank], {"CAD": 18000, "USD": 26000}, "2026-12-30", XML)
        self.assertEqual(bank["markup"], {"source": "https://a", "value": 0.0173, "bankRate": 18312.24, "midRate": 18000, "midDate": "2026-12-30", "checked": "2026-12-31"})
        self.assertEqual((bank["usd"]["value"], bank["usd"]["bankRate"]), (0.0092, 26240.0))

    def test_keeps_the_old_price_if_the_new_one_is_below_the_market_rate(self):
        bank = {"name": "Vietcombank", "markup": {"value": 0.01}, "usd": {"value": 0.01}}
        with self.assertRaises(ValueError):
            up.update_vietcombank([bank], {"CAD": 18000, "USD": 26500}, "2026-12-30", XML)
        self.assertEqual((bank["markup"], bank["usd"]), ({"value": 0.01}, {"value": 0.01}))


class WorldBank(unittest.TestCase):
    row = {"period": "2026_1Q", "source_name": "India", "destination_name": "Canada", "firm": "Big Bank", "firm_type": "Bank",
           "cc2 lcu fee": "500", "cc2 fx margin": "2.0", "date": "10/Feb/2026"}

    def test_only_corridors_into_canada_from_our_countries(self):
        rows = [self.row, self.row | {"destination_name": "Nepal"}, self.row | {"source_name": "Germany"}]
        self.assertEqual([r["firm"] for r in up.world_bank_rows(rows)], ["Big Bank"])

    def test_leaves_out_a_markup_below_zero(self):
        self.assertEqual(up.world_bank_providers([self.row | {"cc2 fx margin": "-0.4"}]), [])

    def test_becomes_a_provider_that_names_the_world_bank(self):
        [entry] = up.world_bank_providers([self.row])
        self.assertEqual((entry["currency"], entry["name"], entry["type"], entry["markup"]["value"]), ("INR", "Big Bank", "bank", 0.02))
        self.assertIn("World Bank", entry["markup"]["sourceName"])
        self.assertEqual(entry["markup"]["checked"], "2026-02-10")
        self.assertEqual(entry["fee"]["fixed"], 500)

    def test_reads_excel_serial_dates_too(self):
        self.assertEqual(up.world_bank_date("46063"), "2026-02-10")

    def test_does_not_replace_a_price_we_already_have(self):
        [entry] = up.world_bank_providers([self.row])
        have = [{"currency": "INR", "name": "Big Bank", "markup": {"value": 0.05}}]
        self.assertEqual(up.merge(have, [entry]), have)


class Stale(unittest.TestCase):
    provider = {"currency": "INR", "name": "SBI", "markup": {"value": 0.01, "checked": "2026-12-01", "source": "https://a"}, "fee": None}

    def test_lists_numbers_older_than_thirty_days(self):
        data = {"providers": [self.provider], "noPrice": []}
        self.assertEqual(check_stale.old_numbers(data, {}, "2026-12-31"), [])
        [line] = check_stale.old_numbers(data, {}, "2027-01-01")
        self.assertIn("SBI", line)
        self.assertIn("31 days", line)

    def test_checks_delivery_times_too(self):
        old = {"checked": "2026-01-01", "source": "https://a"}
        data = {"providers": [], "noPrice": [], "typicalDays": {"Convera": old}}
        self.assertEqual(len(check_stale.old_numbers(data, {}, "2026-12-31")), 1)

    def test_lists_daily_quotes_that_stopped_updating(self):
        live = {"INR": {"Wise": {"points": [{"date": "2026-11-01"}]}}}
        [line] = check_stale.old_numbers({"providers": [], "noPrice": []}, live, "2026-12-31")
        self.assertIn("Wise", line)


class WorldBankFile(unittest.TestCase):
    def test_finds_the_spreadsheet_among_the_downloads(self):
        reply = {"data": [{"distribution": {"url": "https://a/readme.pdf"}}, {"distribution": {"url": "https://a/rpw.xlsx"}}]}
        self.assertEqual(up.world_bank_file(reply), "https://a/rpw.xlsx")


if __name__ == "__main__":
    unittest.main()
