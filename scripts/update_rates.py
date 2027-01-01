"""Updates data/rates.json with mid-market rates: home currency per 1 CAD ("days") and per 1 USD ("usdDays").

  python3 scripts/update_rates.py                  add the latest day
  python3 scripts/update_rates.py --backfill 365   add past days too

Main source: currency-api (https://github.com/fawazahmed0/exchange-api).
Cross-check and backup: ExchangeRate-API (https://www.exchangerate-api.com).
Both are free, need no key and cover every currency we list. Every day in the file
records which source it came from.
"""
import argparse
import json
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

CURRENCIES = ["INR", "CNY", "NGN", "PKR", "AED", "KES", "VND", "PHP", "NPR", "BDT", "USD", "EUR", "HKD", "KRW", "GHS", "BRL", "MXN", "COP", "MAD", "DZD", "UAH", "XAF"]
RATES_FILE = Path(__file__).parent.parent / "data" / "rates.json"
KEEP_DAYS = 800
PRIMARY_URL = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{day}/v1/currencies/cad.json"
BACKUP_URL = "https://open.er-api.com/v6/latest/CAD"
MAX_DISAGREEMENT = 0.05
SOURCES = {
    "currency-api": {"name": "currency-api", "url": "https://github.com/fawazahmed0/exchange-api"},
    "exchangerate-api": {"name": "ExchangeRate-API", "url": "https://www.exchangerate-api.com"},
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


def is_complete(days, day):
    return all(code in days.get(day, {}) for code in CURRENCIES)


def get_json(url, headers=None):
    request = urllib.request.Request(url, headers={"User-Agent": "rates-updater", **(headers or {})})
    with urllib.request.urlopen(request, timeout=20) as response:
        return json.load(response)


def fetch_primary(day="latest"):
    data = get_json(PRIMARY_URL.format(day=day))
    return data["date"], extract(data["cad"])


def fetch_backup():
    data = get_json(BACKUP_URL)
    day = datetime.fromtimestamp(data["time_last_update_unix"], timezone.utc).date()
    return str(day), extract(data["rates"])


def pick_rates(primary, backup):
    """Choose what to publish. Each argument is (day, rates), or None if that source failed."""
    if not primary and not backup:
        raise ValueError("no source is working")
    if not primary:
        return (*backup, "exchangerate-api")
    if backup:
        for code in CURRENCIES:
            gap = abs(backup[1][code] / primary[1][code] - 1)
            if gap > MAX_DISAGREEMENT:
                raise ValueError(f"sources disagree on {code} by {gap:.0%}, so nothing was saved")
    return (*primary, "currency-api")


def attempt(fetch):
    try:
        return fetch()
    except Exception as error:
        print(f"{fetch.__name__} failed: {error}")
        return None


def usd_days(days):
    """Home currency per 1 USD, worked out from the CAD rates: home per USD = home per CAD / USD per CAD."""
    return {
        day: {"source": entry["source"]} | {code: float(f"{entry[code] / entry['USD']:.6g}") for code in CURRENCIES if code in entry}
        for day, entry in days.items()
    }


def save(days):
    """One line per day, so changes are easy to read in Git."""
    def lines(table):
        return ",\n".join(f'    "{day}": {json.dumps(rates)}' for day, rates in table.items())
    RATES_FILE.write_text(
        '{\n  "base": "CAD",\n  "note": "Mid-market, one entry per day. days: home currency per 1 CAD. usdDays: home currency per 1 USD, worked out from days",\n'
        f'  "sources": {json.dumps(SOURCES)},\n  "days": {{\n{lines(days)}\n  }},\n  "usdDays": {{\n{lines(usd_days(days))}\n  }}\n}}\n'
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--backfill", type=int, default=0, metavar="DAYS")
    past = parser.parse_args().backfill
    days = json.loads(RATES_FILE.read_text())["days"] if RATES_FILE.exists() else {}

    latest = pick_rates(attempt(fetch_primary), attempt(fetch_backup))
    if not is_complete(days, latest[0]):
        days = add_day(days, *latest)

    missing = []

    def fetch_past(day):
        try:
            return fetch_primary(day)
        except Exception as error:
            missing.append(f"{day} ({error})")

    wanted = [str(date.today() - timedelta(days=n)) for n in range(1, past + 1)]
    with ThreadPoolExecutor(8) as pool:
        for result in pool.map(fetch_past, [day for day in wanted if not is_complete(days, day)]):
            if result:
                days = add_day(days, *result, "currency-api")
    save(days)
    print(f"{len(days)} days saved, latest {max(days)}")
    if missing:
        print("No data for:", ", ".join(sorted(missing)))


if __name__ == "__main__":
    main()
