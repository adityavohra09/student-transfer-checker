"""Saves today's real transfer prices to data/live-quotes.json.

- Wise's public quote endpoint, which needs no key. Browsers can't call it from our
  site, so it is fetched here twice a day. Old quotes are overwritten, never kept.
- Prices are kept apart by what the school receives: "quotes" is for CAD, "usdQuotes" for USD.
- If WISE_API_TOKEN is set, Wise's Comparison API adds every other provider it knows.
"""
import json
import os
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date

from update_rates import CURRENCIES, RATES_FILE, get_json

QUOTES_FILE = RATES_FILE.parent / "live-quotes.json"
AMOUNTS = {"CAD": [1000, 5000, 10000, 25000], "USD": [10000, 25000, 50000]}
QUOTE_URL = "https://api.wise.com/v3/quotes"
COMPARISON_URL = "https://api.wise.com/v4/comparisons/"


def wise_point(quote, cad):
    """cad is the amount the school receives, in CAD or USD. The bank transfer price from a Wise quote, or None if people can't use it."""
    for option in quote.get("paymentOptions", []):
        reason = (option.get("disabledReason") or {}).get("message", "")
        usable = not option["disabled"] or "must be residing in" in reason
        if option["payIn"] == option["payOut"] == "BANK_TRANSFER" and usable:
            return {
                "cad": cad,
                "total": option["sourceAmount"],
                "fee": option["fee"]["total"],
                "mid": round(1 / quote["rate"], 6),
                "date": quote["createdTime"][:10],
                "delivery": (option.get("estimatedDelivery") or "")[:10] or None,
            }
    return None


def fetch_wise(currency, amount, target="CAD"):
    body = json.dumps({"sourceCurrency": currency, "targetCurrency": target, "targetAmount": amount}).encode()
    request = urllib.request.Request(QUOTE_URL, body, {"Content-Type": "application/json", "User-Agent": "rates-updater"})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return wise_point(json.load(response), amount)
    except urllib.error.HTTPError as error:
        if error.code == 422:  # Wise doesn't send from this currency
            return None
        raise


def comparison_points(reply):
    found = {}
    for provider in reply.get("providers", []):
        if not provider["quotes"]:
            continue
        quote = max(provider["quotes"], key=lambda q: q["receivedAmount"])
        found[provider["name"]] = {
            "type": "bank" if provider["type"] == "bank" else "app",
            "point": {
                "cad": quote["receivedAmount"],
                "total": reply["amount"],
                "fee": quote["fee"],
                "mid": round((1 - quote["markup"] / 100) / quote["rate"], 6),
                "date": quote["dateCollected"][:10],
                "delivery": None,
            },
        }
    return found


def fetch_comparison(currency, amount, token, target="CAD"):
    query = urllib.parse.urlencode({"sourceCurrency": currency, "targetCurrency": target, "sendAmount": amount})
    return comparison_points(get_json(f"{COMPARISON_URL}?{query}", {"Authorization": f"Bearer {token}"}))


def collect(target="CAD", token=None, fetch=fetch_wise):
    """Prices for sending to a CAD or USD account: {currency: {provider: {type, source, points}}}."""
    days = json.loads(RATES_FILE.read_text())["days" if target == "CAD" else "usdDays"]
    mids = list(days.values())[-1]
    currencies = [currency for currency in CURRENCIES if currency != target]
    jobs = [(currency, amount, target) for currency in currencies for amount in AMOUNTS[target]]
    found = {currency: {} for currency in currencies}

    def add(currency, name, kind, source, point):
        entry = found[currency].setdefault(name, {"type": kind, **source, "points": []})
        entry["points"].append(point)

    with ThreadPoolExecutor(4) as pool:
        for (currency, *_), point in zip(jobs, pool.map(lambda job: fetch(*job), jobs)):
            if point:
                add(currency, "Wise", "app", {"sourceName": "Wise quote", "source": "https://wise.com/"}, point)
        if token:
            source = {"sourceName": "Wise Comparison API", "source": "https://wise.com/gb/compare/"}
            replies = pool.map(lambda job: fetch_comparison(job[0], round(job[1] * mids[job[0]]), token, target), jobs)
            for (currency, *_), providers in zip(jobs, replies):
                for name, provider in providers.items():
                    if name != "Wise":
                        add(currency, name, provider["type"], source, provider["point"])
    return found


def combine(old, cad, usd):
    """If one of the two came back empty, its old prices stay. They keep their own dates, so they never look live."""
    def pick(new, key):
        return new if any(new.values()) else old.get(key, {})
    return {"updated": str(date.today()), "quotes": pick(cad, "quotes"), "usdQuotes": pick(usd, "usdQuotes")}


def main():
    token = os.environ.get("WISE_API_TOKEN")
    cad, usd = collect("CAD", token), collect("USD", token)
    data = combine(json.loads(QUOTES_FILE.read_text()), cad, usd)
    QUOTES_FILE.write_text(json.dumps(data, indent=1) + "\n")
    for target, quotes in (("CAD", cad), ("USD", usd)):
        print(target, {currency: list(providers) for currency, providers in quotes.items() if providers})
    if not (any(cad.values()) and any(usd.values())):
        raise SystemExit("Some quotes didn't come back, so their old prices were kept")


if __name__ == "__main__":
    main()
