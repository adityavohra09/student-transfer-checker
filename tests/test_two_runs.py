"""The data job runs twice a day. Running it again must change nothing that hasn't changed at the source.
Run with: python3 tests/test_two_runs.py"""
import io
import json
import shutil
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import update_portal_quotes as portals
import update_providers as providers
import update_quotes as quotes
import update_rates as rates

WORKFLOW = (ROOT / ".github/workflows/update-data.yml").read_text()
SHEET = """date,time,portal,school,option,currency,dest_currency,cad,total,country,mid
2026-12-31,10:00,PayMyTuition,Laurier,Bank transfer,INR,CAD,10000,660000,India,65
2026-12-30,10:00,PayMyTuition,Laurier,Bank transfer,INR,CAD,10000,670000,India,65
"""


class TwoRuns(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.data = Path(folder.name)
        for file in (ROOT / "data").glob("*.json"):
            shutil.copy(file, self.data)
        self.enterContext(mock.patch.object(sys, "argv", ["update"]))
        self.enterContext(redirect_stdout(io.StringIO()))

    def run_twice(self, module, constant, name):
        """Gives back the file after the first and the second run."""
        file = self.data / name
        with mock.patch.object(module, constant, file):
            module.main()
            first = file.read_text()
            module.main()
        return first, file.read_text()

    def test_rates_keep_one_entry_per_day(self):
        table = {code: 2.0 for code in rates.CURRENCIES}
        with mock.patch.object(rates, "fetch_primary", lambda: ("2030-01-01", table)), mock.patch.object(rates, "fetch_backup", lambda: ("2030-01-01", table)):
            first, second = self.run_twice(rates, "RATES_FILE", "rates.json")
        self.assertEqual(first, second)
        self.assertEqual(second.count('"2030-01-01"'), 2)  # once per Canadian dollar, once per US dollar

    def test_live_prices_are_replaced_and_never_added_to(self):
        point = {"total": 1.0, "fee": 0.0, "mid": 1.0, "date": "2030-01-01", "delivery": None}
        with mock.patch.object(quotes, "fetch_wise", None), mock.patch.object(quotes.collect, "__defaults__", ("CAD", None, lambda currency, amount, target: {"cad": amount, **point})):
            first, second = self.run_twice(quotes, "QUOTES_FILE", "live-quotes.json")
        self.assertEqual(first, second)
        self.assertEqual(len(json.loads(second)["quotes"]["INR"]["Wise"]["points"]), 4)

    def test_portal_prices_are_rebuilt_from_the_sheet(self):
        with mock.patch.object(portals, "download", lambda url: SHEET), mock.patch.dict("os.environ", PORTAL_QUOTES_CSV_URL="x"):
            first, second = self.run_twice(portals, "QUOTES_FILE", "portal-quotes.json")
        self.assertEqual(first, second)
        self.assertEqual(len(json.loads(second)["CAD"]["quotes"]), 1)

    def test_providers_are_updated_in_place(self):
        before = json.loads((self.data / "providers.json").read_text())
        feed = b"<E><DateTime>1/1/2030 9:00:00 AM</DateTime><Exrate CurrencyCode='CAD' Sell='99,999'/><Exrate CurrencyCode='USD' Sell='99,999'/></E>"
        reply = {"data": [{"distribution": {"url": before["worldBank"]["file"]}}]}
        with mock.patch.object(providers, "get_bytes", lambda url: feed), mock.patch.object(providers, "get_json", lambda url: reply):
            first, second = self.run_twice(providers, "PROVIDERS_FILE", "providers.json")
        self.assertEqual(first, second)
        self.assertEqual(len(json.loads(second)["providers"]), len(before["providers"]))


class Workflow(unittest.TestCase):
    def test_it_starts_twice_a_day(self):
        self.assertIn("cron: '23 3 * * *'", WORKFLOW)
        self.assertIn("cron: '23 15 * * *'", WORKFLOW)

    def test_late_runs_wait_for_each_other_and_start_from_the_newest_data(self):
        self.assertIn("concurrency: update-data", WORKFLOW)
        self.assertIn("ref: ${{ github.ref_name }}", WORKFLOW)
        self.assertIn("git pull --rebase", WORKFLOW)

    def test_the_issue_is_edited_not_commented_on(self):
        self.assertIn("gh issue edit", WORKFLOW)
        self.assertNotIn("gh issue comment", WORKFLOW)
        self.assertNotIn("--search", WORKFLOW)  # the search index is behind for a while, which could open a second issue


if __name__ == "__main__":
    unittest.main()
