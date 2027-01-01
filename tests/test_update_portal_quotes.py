"""Run with: python3 tests/test_update_portal_quotes.py"""
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import update_portal_quotes as up

HEADER = "date,time,portal,school,option,currency,cad,total,country,mid,markup"
SCHOOLS = [
    {"id": "laurier", "name": "Wilfrid Laurier University", "officialChannels": ["PayMyTuition"]},
    {"id": "uoft", "name": "University of Toronto", "officialChannels": ["Convera", "Flywire"]},
    {"id": "tmu", "name": "Toronto Metropolitan University", "officialChannels": ["Convera"]},
]
DAYS = {"2026-12-30": {"INR": 64.0, "USD": 0.7}, "2026-12-31": {"INR": 65.0, "USD": 0.7}}
TODAY = "2027-01-01"
US_SCHOOLS = [
    {"id": "nyu", "name": "New York University (NYU)", "officialChannels": ["Flywire", "Convera"]},
    {"id": "westchester", "name": "West Chester University of Pennsylvania", "shortName": "West Chester", "officialChannels": ["PayMyTuition"]},
]
US_DAYS = {"2026-12-31": {"INR": 93.0, "USD": 1.0}}


def read(*rows, header=HEADER):
    """What the sheet gives Canadian schools."""
    result = read_all(*rows, header=header)
    return result["CAD"] | {"skipped": result["skipped"]}


def read_all(*rows, header=HEADER):
    return up.read_sheet("\n".join([header, *rows]), {"CAD": SCHOOLS, "USD": US_SCHOOLS}, {"CAD": DAYS, "USD": US_DAYS}, TODAY)


def row(day="2026-12-31", time="19:53", portal="PayMyTuition", school="Laurier", option="Bank transfer", currency="INR", cad="10000", total="660000", country="India", mid="65", markup="99%"):
    return ",".join([day, time, portal, school, option, currency, cad, total, country, mid, markup])


class Rows(unittest.TestCase):
    def test_the_markup_is_worked_out_and_the_sheets_own_is_ignored(self):
        [quote] = read(row())["quotes"]
        self.assertEqual(quote["markup"], round(660000 / 650000 - 1, 6))
        self.assertEqual((quote["school"], quote["country"], quote["portal"]), ("laurier", "INR", "PayMyTuition"))

    def test_a_blank_mid_uses_that_days_rate_or_the_last_one_before_it(self):
        self.assertEqual(read(row(mid=""))["quotes"][0]["mid"], 65.0)
        self.assertEqual(read(row(day="2027-01-01", mid=""))["quotes"][0]["mid"], 65.0)
        self.assertEqual(read(row(day="2026-12-30", mid=""))["quotes"][0]["mid"], 64.0)
        self.assertEqual(read(row(day="2026-10-01", mid=""), row())["skipped"][0][0], 2)

    def test_columns_are_read_by_name_in_any_order(self):
        header = "total,cad,country,mid,date,time,portal,school,option,currency"
        self.assertEqual(read('"660,000",10000,India,65,2026-12-31,9:05,convera,Toronto,Visa,INR', header=header)["quotes"][0]["time"], "09:05")

    def test_a_missing_column_or_a_web_page_is_an_error(self):
        with self.assertRaisesRegex(ValueError, "mid"):
            read("x", header=HEADER.replace(",mid", ""))
        with self.assertRaises(ValueError):
            read_all(header="<html>Sign in</html>")

    def test_an_empty_sheet_is_an_error_so_the_old_file_stays(self):
        with self.assertRaisesRegex(ValueError, "no usable"):
            read()

    def test_bad_rows_are_skipped_with_a_reason(self):
        bad = [row(total="640000"), row(total=""), row(cad="abc"), row(total="nan"), row(cad="0"), row(school="Hogwarts"), row(portal="PayPal"), row(country="Iran"), row(day="31/12/2026"), row(day="2027-03-01"), row(currency="<b>")]
        result = read(row(), *bad)
        self.assertEqual(len(result["quotes"]), 1)
        self.assertEqual([line for line, _ in result["skipped"]], list(range(3, 14)))
        self.assertIn("negative", result["skipped"][0][1])

    def test_a_very_high_markup_is_kept(self):
        self.assertAlmostEqual(read(row(total="910000"))["quotes"][0]["markup"], 0.4)

    def test_schools_match_by_id_or_short_name_without_mixing_up_toronto(self):
        names = ["Toronto", "uoft", "University of Toronto", "Toronto Metropolitan", "laurier"]
        self.assertEqual([up.find_school(n, SCHOOLS) for n in names], ["uoft", "uoft", "uoft", "tmu", "laurier"])

    def test_a_school_can_have_its_own_short_name_in_the_sheet(self):
        names = ["West Chester", "west chester", "West Chester University of Pennsylvania", "Chester"]
        self.assertEqual([up.find_school(n, US_SCHOOLS) for n in names], ["westchester"] * 3 + [None])

    def test_short_country_names_work(self):
        self.assertEqual(up.COUNTRY_CODES["uae"], "AED")


class Destinations(unittest.TestCase):
    header = HEADER + ",dest_currency"

    def test_cad_and_usd_prices_never_mix(self):
        usd = row(portal="Flywire", school="NYU", total="949000", mid="93") + ",usd"
        result = read_all(row() + ",CAD", usd, row(option="Visa") + ",", header=self.header)
        self.assertEqual([q["school"] for q in result["CAD"]["quotes"]], ["laurier", "laurier"])
        [quote] = result["USD"]["quotes"]
        self.assertEqual((quote["school"], quote["markup"]), ("nyu", round(949000 / 930000 - 1, 6)))

    def test_a_blank_mid_uses_the_us_dollar_rate(self):
        rows = [row(portal="Flywire", school="NYU", total="949000", mid="") + ",USD", row(portal="Flywire", school="NYU", option="USD wire", currency="USD", total="10100", mid="", country="Ghana") + ",USD"]
        quotes = read_all(row() + ",", *rows, header=self.header)["USD"]["quotes"]
        self.assertEqual([q["mid"] for q in quotes], [93.0, 1.0])

    def test_a_school_in_the_other_country_or_another_currency_is_skipped(self):
        bad = [row(portal="Flywire", school="Toronto") + ",USD", row() + ",GBP", row(portal="Flywire", school="NYU", country="United States", currency="USD", mid="1", total="10100") + ",USD"]
        result = read_all(row() + ",CAD", *bad, header=self.header)
        self.assertEqual((len(result["skipped"]), result["USD"]["quotes"]), (3, []))

    def test_not_offered_only_counts_for_its_own_destination(self):
        gone = row(portal="Flywire", school="NYU", option="Not offered", total="", mid="") + ",USD"
        result = read_all(row(portal="Flywire", school="Toronto") + ",CAD", gone, header=self.header)
        self.assertEqual((len(result["CAD"]["quotes"]), result["CAD"]["notOffered"], len(result["USD"]["notOffered"])), (1, [], 1))


class Newest(unittest.TestCase):
    def test_only_the_newest_row_for_each_option_is_kept(self):
        quotes = read(row(day="2026-12-31", total="670000"), row(day="2026-12-30", total="660000"), row(day="2026-12-31", time="9:00", total="661000"), row(option="Visa", day="2026-12-30"))["quotes"]
        self.assertEqual({q["option"]: q["total"] for q in quotes}, {"Visa": 660000, "Bank transfer": 670000})

    def test_not_offered_is_about_the_portal_and_country(self):
        result = read(row(), row(portal="Flywire", option="Not offered", total="", mid="", country="Nigeria", currency="NGN"))
        self.assertEqual(result["notOffered"], [{"date": "2026-12-31", "time": "19:53", "portal": "Flywire", "country": "NGN"}])

    def test_a_newer_row_wins_over_not_offered_and_the_other_way_round(self):
        gone = dict(option="Not offered", total="", mid="")
        self.assertEqual(read(row(day="2026-12-31"), row(day="2026-12-30", **gone))["notOffered"], [])
        back = read(row(day="2026-12-30"), row(day="2026-12-31", **gone), row(portal="Flywire", school="Toronto"))
        self.assertEqual([q["portal"] for q in back["quotes"]], ["Flywire"])
        self.assertEqual(len(back["notOffered"]), 1)


class Categories(unittest.TestCase):
    def test_every_kind_of_name(self):
        expected = {
            "Online banking (EbixCash)": "online_banking", "Pay by Bank (PIX)": "online_banking", "PSE Online Bank Transfers": "online_banking",
            "PIX Copia & Cola/ QR Code in Brazilian Real (BRL)": "online_banking",
            "Bank transfer": "bank_transfer", "Online bank transfer (self-funded)": "bank_transfer", "Domestic Transfer (RMB)": "bank_transfer", "SPEI payments in MXN": "bank_transfer", "Transferencia bancaria": "bank_transfer",
            "Bank transfer (Geoswift)": "bank_transfer", "AliPay in CNY": "other",
            "RMB transfer in Chinese Yuan (CNY) - A Payment notice/bill/invoice from institution is required": "bank_transfer",
            "Visa/Mastercard": "card", "Debit/Credit in GHS": "card", "American Express in HKD": "card", "Apple Pay in PHP": "card", "Unionpay cards in PHP": "card", "Cartao de credito": "card", "Cartão de Crédito/Débito em Reais": "card",
            "Pagamento parcelado em Cartão de Crédito em reais Brasileiros": "card", "Tarjeta de crédito": "card", "Carte bancaire": "card", "银行卡": "card",
            "In person (Thomas Cook)": "in_person",
            "PayPal": "other", "AliPay": "other", "Weixin Pay in CNY - A studying certificate and payment notice/bill/invoice from institution are both required": "other", "Boleto": "other",
        }
        self.assertEqual({name: up.category(name) for name in expected}, expected)


class Main(unittest.TestCase):
    def test_a_failed_download_keeps_the_old_file_and_fails(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "portal-quotes.json"
            file.write_text("old")
            with mock.patch.object(up, "QUOTES_FILE", file), mock.patch.object(up, "download", side_effect=OSError("offline")), mock.patch.dict("os.environ", {"PORTAL_QUOTES_CSV_URL": "https://example.test/x"}):
                with self.assertRaises(OSError):
                    up.main()
            self.assertEqual(file.read_text(), "old")

    def test_a_missing_link_fails_with_a_clear_message(self):
        with mock.patch.dict("os.environ", {"PORTAL_QUOTES_CSV_URL": ""}), self.assertRaisesRegex(SystemExit, "PORTAL_QUOTES_CSV_URL"):
            up.main()


if __name__ == "__main__":
    unittest.main()
