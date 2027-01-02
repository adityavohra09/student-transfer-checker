"""Refreshes the parts of data/providers.json that may be automated.

- Vietcombank publishes its rates as an XML feed for others to read ("Only one request
  every 5 minutes"). We ask twice a day.
- World Bank Remittance Prices Worldwide (CC BY 4.0) comes out quarterly. The file is only
  downloaded when a new edition appears. The edition checked in December 2026 has no prices
  for sending money to Canada, so it adds nothing until that changes.
Everything else in the file is checked by hand. check_stale.py says when.
"""
import json
import tempfile
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta

from update_rates import RATES_FILE, get_json
from xlsx import read_sheets

PROVIDERS_FILE = RATES_FILE.parent / "providers.json"
VIETCOMBANK_URL = "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx"
WORLD_BANK_API = "https://ddh-openapi.worldbank.org/resources?dataset_unique_id=0037898"
WORLD_BANK_PAGE = "https://datacatalog.worldbank.org/search/dataset/0037898/remittance-prices-worldwide"
COUNTRIES = {
    "India": "INR", "China": "CNY", "Nigeria": "NGN", "Pakistan": "PKR", "United Arab Emirates": "AED",
    "Kenya": "KES", "Viet Nam": "VND", "Vietnam": "VND", "Philippines": "PHP", "Nepal": "NPR", "Bangladesh": "BDT",
    "United States": "USD", "France": "EUR", "Ghana": "GHS", "Korea, Rep.": "KRW", "South Korea": "KRW", "Hong Kong SAR, China": "HKD", "Hong Kong": "HKD",
    "Brazil": "BRL", "Mexico": "MXN", "Colombia": "COP", "Morocco": "MAD", "Algeria": "DZD", "Ukraine": "UAH", "Cameroon": "XAF",
}


def get_bytes(url):
    request = urllib.request.Request(url, headers={"User-Agent": "rates-updater"})
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def read_vietcombank(xml):
    root = ET.fromstring(xml.strip())
    day = datetime.strptime(root.findtext("DateTime").split()[0], "%m/%d/%Y").date()
    sell = {code: float(root.find(f"Exrate[@CurrencyCode='{code}']").get("Sell").replace(",", "")) for code in ("CAD", "USD")}
    return str(day), sell


def update_vietcombank(providers, mid, mid_date, xml=None):
    """mid is dong per 1 CAD and per 1 USD."""
    day, sell = read_vietcombank(xml or get_bytes(VIETCOMBANK_URL))
    entry = next(p for p in providers if p["name"] == "Vietcombank")
    for code in sell:
        if sell[code] < mid[code]:
            raise ValueError(f"the {code} selling rate {sell[code]} is below the market rate {mid[code]}")
    for key, code in (("markup", "CAD"), ("usd", "USD")):
        entry[key] |= {"value": round(sell[code] / mid[code] - 1, 4), "bankRate": sell[code], "midRate": mid[code], "midDate": mid_date, "checked": day}


def world_bank_rows(rows):
    return [r for r in rows if r.get("destination_name") == "Canada" and r.get("source_name") in COUNTRIES]


def world_bank_date(text):
    """The spreadsheet mixes dates like 10/Feb/2026 with Excel day numbers."""
    if text.replace(".", "").isdigit():
        return str(date(1899, 12, 30) + timedelta(days=int(float(text))))
    return str(datetime.strptime(text, "%d/%b/%Y").date())


def world_bank_file(reply):
    urls = [item.get("distribution", {}).get("url") or "" for item in reply["data"]]
    return next(url for url in urls if url.endswith(".xlsx"))


def world_bank_providers(rows):
    """Uses the World Bank's US$500 example, the larger of its two sizes."""
    entries = []
    for row in rows:
        if float(row["cc2 fx margin"]) < 0:
            continue
        source = {"sourceName": "World Bank Remittance Prices Worldwide", "source": WORLD_BANK_PAGE, "checked": world_bank_date(row["date"])}
        entries.append({
            "currency": COUNTRIES[row["source_name"]],
            "name": row["firm"],
            "type": "bank" if "bank" in row["firm_type"].lower() else "app",
            "markup": {"value": round(float(row["cc2 fx margin"]) / 100, 4), **source},
            "fee": {"fixed": float(row["cc2 lcu fee"]), "percent": 0, **source},
            "days": None,
        })
    return entries


def merge(providers, extra):
    have = {(p["currency"], p["name"]) for p in providers}
    return providers + [p for p in extra if (p["currency"], p["name"]) not in have]


def update_world_bank(data):
    url = world_bank_file(get_json(WORLD_BANK_API))
    if data["worldBank"]["file"] == url:
        return
    with tempfile.NamedTemporaryFile(suffix=".xlsx") as book:
        book.write(get_bytes(url))
        book.flush()
        rows = [row for sheet in read_sheets(book.name) for row in world_bank_rows(sheet)]
    newest = max((row["period"] for row in rows), default=None)
    latest = [row for row in rows if row["period"] == newest]
    data["providers"] = merge(data["providers"], world_bank_providers(latest))
    data["worldBank"] = {"file": url, "checked": str(date.today()), "pricesIntoCanada": len(latest)}


def main():
    data = json.loads(PROVIDERS_FILE.read_text())
    rates = json.loads(RATES_FILE.read_text())
    mid_date = list(rates["days"])[-1]
    dong = {"CAD": rates["days"][mid_date]["VND"], "USD": rates["usdDays"][mid_date]["VND"]}
    jobs = {
        "Vietcombank": lambda: update_vietcombank(data["providers"], dong, mid_date),
        "World Bank": lambda: update_world_bank(data),
    }
    failed = []
    for name, job in jobs.items():
        try:
            job()
            print(f"{name}: up to date")
        except Exception as error:  # keep the old number and carry on with the other sources
            failed.append(name)
            print(f"{name} failed, kept the old data: {error!r}")
    PROVIDERS_FILE.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    if failed:
        raise SystemExit(f"Failed: {', '.join(failed)}")


if __name__ == "__main__":
    main()
