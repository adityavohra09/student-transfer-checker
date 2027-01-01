"""Run with: python3 tests/test_update_quotes.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import update_quotes as uq


def wise(**option):
    base = {"payIn": "BANK_TRANSFER", "payOut": "BANK_TRANSFER", "sourceAmount": 6600.0, "disabled": False,
            "fee": {"total": 100.0}, "estimatedDelivery": "2027-01-04T16:30:00Z"}
    return {"rate": 0.0155, "createdTime": "2026-12-31T10:00:00Z", "paymentOptions": [base | option]}


class WisePoint(unittest.TestCase):
    def test_keeps_the_total_fee_rate_and_delivery(self):
        point = uq.wise_point(wise(), 100)
        self.assertEqual((point["cad"], point["total"], point["fee"], point["delivery"]), (100, 6600.0, 100.0, "2027-01-04"))
        self.assertAlmostEqual(point["mid"], 1 / 0.0155, places=3)

    def test_only_uses_bank_transfer(self):
        self.assertIsNone(uq.wise_point(wise(payIn="CARD"), 100))

    def test_a_residents_only_route_still_counts(self):
        reason = {"message": "You must be residing in India to use bank transfer to send from INR."}
        self.assertIsNotNone(uq.wise_point(wise(disabled=True, disabledReason=reason), 100))

    def test_other_disabled_routes_do_not_count(self):
        self.assertIsNone(uq.wise_point(wise(disabled=True, disabledReason={"message": "Amount too high"}), 100))


class ComparisonPoints(unittest.TestCase):
    reply = {"amount": 1000.0, "providers": [
        {"name": "OFX", "type": "moneyTransferProvider", "quotes": [
            {"rate": 0.39, "fee": 10.0, "markup": 2.5, "receivedAmount": 386.1, "dateCollected": "2026-12-31T01:00:00Z"}]},
        {"name": "Empty", "type": "bank", "quotes": []}]}

    def test_reads_each_provider_with_a_price(self):
        points = uq.comparison_points(self.reply)
        self.assertEqual(list(points), ["OFX"])
        self.assertEqual(points["OFX"]["type"], "app")
        point = points["OFX"]["point"]
        self.assertEqual((point["cad"], point["total"], point["fee"]), (386.1, 1000.0, 10.0))
        self.assertAlmostEqual(point["mid"], 0.975 / 0.39, places=4)


class DollarQuotes(unittest.TestCase):
    def test_asks_for_us_dollars_from_every_currency_but_the_us_dollar(self):
        asked = []

        def fake(currency, amount, target):
            asked.append((currency, amount, target))
            return {"cad": amount} if currency == "INR" else None
        found = uq.collect("USD", fetch=fake)
        self.assertEqual({target for _, _, target in asked}, {"USD"})
        self.assertNotIn("USD", {currency for currency, _, _ in asked})
        self.assertEqual([p["cad"] for p in found["INR"]["Wise"]["points"]], [10000, 25000, 50000])
        self.assertEqual(found["KES"], {})

    def test_canada_still_asks_for_the_same_amounts(self):
        asked = []
        uq.collect("CAD", fetch=lambda *job: asked.append(job))
        self.assertEqual([a for c, a, t in asked if c == "USD"], [1000, 5000, 10000, 25000])

    def test_a_failed_us_run_keeps_the_old_us_quotes(self):
        old = {"quotes": {"INR": {"Wise": 1}}, "usdQuotes": {"INR": {"Wise": 2}}}
        new = uq.combine(old, {"INR": {"Wise": 3}}, {"INR": {}})
        self.assertEqual((new["quotes"]["INR"]["Wise"], new["usdQuotes"]["INR"]["Wise"]), (3, 2))


if __name__ == "__main__":
    unittest.main()
