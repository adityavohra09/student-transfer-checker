"""Saves our hand-checked school portal prices to data/portal-quotes.json.

The prices are typed into a Google Sheet, published as CSV. Its link is in the repo variable
PORTAL_QUOTES_CSV_URL. Nothing here ever visits a payment portal.
The sheet's dest_currency column says what the school receives: CAD (or blank) for Canadian schools, USD for US
schools. The two are saved apart, so they can never be mixed.
A price becomes a markup over the mid-market rate, so it can be used for other amounts and days.
"""
import csv
import io
import json
import math
import os
import re
import sys
import unicodedata
import urllib.request
from datetime import date, timedelta

from update_providers import COUNTRIES
from update_rates import RATES_FILE

DATA = RATES_FILE.parent
QUOTES_FILE = DATA / "portal-quotes.json"
SCHOOL_FILES = {"CAD": "schools.json", "USD": "us-schools.json"}
COLUMNS = {"date", "time", "portal", "school", "option", "currency", "cad", "total", "country", "mid"}
COUNTRY_CODES = {name.lower(): code for name, code in COUNTRIES.items()} | {"uae": "AED", "usa": "USD", "us": "USD"}
MAX_RATE_GAP = 7

# The first match wins, so the order matters. Names are lower case and without accents.
CATEGORIES = [
    ("in_person", r"in person|em pessoa|en persona"),
    ("online_banking", r"online banking|pay by bank|\bpix\b|\bpse\b|\bupi\b|net ?banking"),
    ("card", r"\bcards?\b|debit|credit|visa|mastercard|american express|amex|unionpay|\bjcb\b|discover|diners|apple pay|google pay|cartao|tarjeta|\bcarte\b|银行卡|信用卡"),
    ("bank_transfer", r"transfer|\bwire\b|\bspei\b|virement|银行转账"),
]


def plain(text):
    letters = unicodedata.normalize("NFKD", text.lower())
    return " ".join("".join(c for c in letters if not unicodedata.combining(c)).split())


def category(option):
    return next((name for name, words in CATEGORIES if re.search(words, plain(option))), "other")


def find_school(name, schools):
    """Accepts an id (laurier), a full name, its shortName, or a full name without the word University (Toronto)."""
    def short(text):
        return plain(re.sub(r"\bUniversity( of)?\b", "", text, flags=re.IGNORECASE))
    return next((s["id"] for s in schools if plain(name) in (s["id"], plain(s["name"]), plain(s.get("shortName", s["name"])), short(s["name"]))), None)


def number(text):
    try:
        value = float(text.replace(",", "").strip())
    except ValueError:
        return None
    return value if math.isfinite(value) and value > 0 else None


def rate_on(days, currency, day):
    """That day's mid-market rate. The newest rate can be a day or two old, so look back up to a week."""
    for gap in range(MAX_RATE_GAP + 1):
        rate = days.get(str(date.fromisoformat(day) - timedelta(days=gap)), {}).get(currency)
        if rate:
            return rate
    return None


def read_row(row, all_schools, all_days, today):
    """Turns one sheet row into a quote. Raises ValueError with the reason if it can't be used."""
    text = {key: (value or "").strip() for key, value in row.items() if isinstance(key, str)}
    dest = text.get("dest_currency", "").upper() or "CAD"
    if dest not in all_schools:
        raise ValueError(f"dest_currency {dest!r} is not CAD or USD")
    schools, days = all_schools[dest], all_days[dest]
    day = str(date.fromisoformat(text["date"]))
    if day > str(date.fromisoformat(today) + timedelta(days=1)):  # the job's clock is UTC
        raise ValueError("date is in the future")
    portals = {name.lower(): name for school in schools for name in school["officialChannels"]}
    portal, country = portals.get(text["portal"].lower()), COUNTRY_CODES.get(text["country"].lower())
    if not portal:
        raise ValueError(f"unknown portal {text['portal']!r}")
    if not country:
        raise ValueError(f"country {text['country']!r} is not one we cover")
    if country == dest:
        raise ValueError("this is not a payment from abroad")
    base = {"dest": dest, "date": day, "time": text["time"].zfill(5), "portal": portal, "country": country}
    if plain(text["option"]) == "not offered":
        return base | {"offered": False}

    school = find_school(text["school"], schools)
    currency, cad, total = text["currency"].upper(), number(text["cad"]), number(text["total"])
    if not school:
        raise ValueError(f"unknown school {text['school']!r}")
    if not (text["option"] and re.fullmatch("[A-Z]{3}", currency) and cad and total):
        raise ValueError("missing option, currency, cad or total")
    mid = number(text["mid"]) or rate_on(days, currency, day)
    if not mid:
        raise ValueError(f"no {currency} mid-market rate for {day}")
    markup = round(total / (cad * mid) - 1, 6)
    if markup < 0:
        raise ValueError(f"negative markup ({markup:.2%})")
    return base | {
        "offered": True, "school": school, "option": text["option"], "category": category(text["option"]),
        "currency": currency, "cad": cad, "total": total, "mid": mid, "markup": markup,
    }


def newest(rows, *keys):
    """The latest row for each combination of keys."""
    latest = {}
    for row in sorted(rows, key=lambda r: (r["date"], r["time"])):
        latest[tuple(row.get(key) for key in keys)] = row
    return latest


def without(row, *keys):
    return {key: value for key, value in row.items() if key not in keys}


def read_sheet(text, schools, days, today):
    """schools and days are both {"CAD": ..., "USD": ...}."""
    sheet = csv.DictReader(io.StringIO(text))
    sheet.fieldnames = [(name or "").strip().lower() for name in sheet.fieldnames or []]
    missing = COLUMNS - set(sheet.fieldnames)
    if missing:
        raise ValueError(f"the sheet has no column called {', '.join(sorted(missing))}")
    rows, skipped = [], []
    for row in sheet:
        try:
            rows.append(read_row(row, schools, days, today))
        except ValueError as error:
            skipped.append((sheet.line_num, str(error)))

    # A portal serves a country or it doesn't: whatever its latest row says.
    current = newest(rows, "dest", "portal", "country")
    offered = [r for r in rows if r["offered"] and current[r["dest"], r["portal"], r["country"]]["offered"]]
    if not offered:
        raise ValueError("the sheet has no usable prices")
    quotes = newest(offered, "dest", "school", "portal", "country", "option").values()
    result = {"skipped": skipped}
    for dest in schools:
        result[dest] = {
            "quotes": [without(q, "offered", "dest") for q in quotes if q["dest"] == dest],
            "notOffered": [without(r, "offered", "dest") for r in current.values() if not r["offered"] and r["dest"] == dest],
        }
    return result


def download(url):
    request = urllib.request.Request(url, headers={"User-Agent": "rates-updater"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read().decode("utf-8-sig")


def save(result):
    """One line per price, so changes are easy to read in Git."""
    def lines(rows):
        return ",\n".join("      " + json.dumps(row, ensure_ascii=False) for row in rows)
    parts = ",\n".join(
        f'  "{dest}": {{\n    "quotes": [\n{lines(result[dest]["quotes"])}\n    ],\n    "notOffered": [\n{lines(result[dest]["notOffered"])}\n    ]\n  }}'
        for dest in SCHOOL_FILES
    )
    QUOTES_FILE.write_text(
        '{\n  "note": "School portal prices checked by hand. CAD is for Canadian schools, USD for US schools. cad = what the school receives, in that currency. country is its home currency. markup = total / (cad * mid) - 1",\n'
        f"{parts}\n}}\n",
        encoding="utf-8",
    )


def main():
    url = os.environ.get("PORTAL_QUOTES_CSV_URL")
    if not url:
        sys.exit("The repo variable PORTAL_QUOTES_CSV_URL is not set.")
    text = download(url)
    schools = {dest: json.loads((DATA / name).read_text())["schools"] for dest, name in SCHOOL_FILES.items()}
    rates = json.loads(RATES_FILE.read_text())
    result = read_sheet(text, schools, {"CAD": rates["days"], "USD": rates["usdDays"]}, str(date.today()))
    for line, reason in result["skipped"]:
        print(f"Skipped row {line}: {reason}")
    save(result)
    counts = " and ".join(f"{len(result[dest]['quotes'])} {dest}" for dest in SCHOOL_FILES)
    print(f"{counts} portal prices saved, {len(result['skipped'])} rows skipped")


if __name__ == "__main__":
    main()
