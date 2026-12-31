"""Updates data/rates.json with mid-market rates (home currency per 1 CAD).

  python3 scripts/update_rates.py                  add the latest day
  python3 scripts/update_rates.py --backfill 365   add past days too

Source: currency-api (https://github.com/fawazahmed0/exchange-api), free, no key,
covers all seven currencies and keeps daily history.
"""
import argparse
import json
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path

CURRENCIES = ["INR", "CNY", "NGN", "PKR", "AED", "KES", "VND"]
RATES_FILE = Path(__file__).parent.parent / "data" / "rates.json"
KEEP_DAYS = 800
PRIMARY_URL = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{day}/v1/currencies/cad.json"
SOURCES = {
    "currency-api": {"name": "currency-api", "url": "https://github.com/fawazahmed0/exchange-api"},
}


def extract(raw):
    """Pick our currencies out of a source's rate table, refusing gaps and nonsense."""
    table = {code.upper(): value for code, value in raw.items()}
    for code in CURRENCIES:
        if not table.get(code) or table[code] <= 0:
            raise ValueError(f"no usable rate for {code}")
    return {code: float(f"{table[code]:.6g}") for code in CURRENCIES}


def add_day(days, day, rates, source, keep=KEEP_DAYS):
    merged = days | {day: {"source": source, **rates}}
    return {key: merged[key] for key in sorted(merged)[-keep:]}


def get_json(url):
    request = urllib.request.Request(url, headers={"User-Agent": "rates-updater"})
    with urllib.request.urlopen(request, timeout=20) as response:
        return json.load(response)


def fetch_primary(day="latest"):
    data = get_json(PRIMARY_URL.format(day=day))
    return data["date"], extract(data["cad"])


def save(days):
    """One line per day, so changes are easy to read in Git."""
    lines = ",\n".join(f'    "{day}": {json.dumps(rates)}' for day, rates in days.items())
    RATES_FILE.write_text(
        '{\n  "base": "CAD",\n  "note": "Home currency per 1 CAD, mid-market, one entry per day",\n'
        f'  "sources": {json.dumps(SOURCES)},\n  "days": {{\n{lines}\n  }}\n}}\n'
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--backfill", type=int, default=0, metavar="DAYS")
    past = parser.parse_args().backfill
    days = json.loads(RATES_FILE.read_text())["days"] if RATES_FILE.exists() else {}

    wanted = ["latest"] + [str(date.today() - timedelta(days=n)) for n in range(1, past + 1)]
    missing = []

    def fetch(day):
        try:
            return fetch_primary(day)
        except Exception as error:
            if day == "latest":
                raise
            missing.append(f"{day} ({error})")

    with ThreadPoolExecutor(8) as pool:
        for result in pool.map(fetch, [day for day in wanted if day not in days]):
            if result:
                days = add_day(days, *result, "currency-api")
    save(days)
    print(f"{len(days)} days saved, latest {max(days)}")
    if missing:
        print("No data for:", ", ".join(sorted(missing)))


if __name__ == "__main__":
    main()
