"""Saves today's real transfer prices to data/live-quotes.json.

- Wise's public quote endpoint, which needs no key. Browsers can't call it from our
  site, so it is fetched here once a day. Old quotes are overwritten, never kept.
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
AMOUNTS = [1000, 5000, 10000, 25000]
QUOTE_URL = "https://api.wise.com/v3/quotes"
COMPARISON_URL = "https://api.wise.com/v4/comparisons/"


def wise_point(quote, cad):
    """The bank transfer price from a Wise quote, or None if people can't use it."""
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


def fetch_wise(currency, cad):
    body = json.dumps({"sourceCurrency": currency, "targetCurrency": "CAD", "targetAmount": cad}).encode()
    request = urllib.request.Request(QUOTE_URL, body, {"Content-Type": "application/json", "User-Agent": "rates-updater"})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return wise_point(json.load(response), cad)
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


def fetch_comparison(currency, amount, token):
    query = urllib.parse.urlencode({"sourceCurrency": currency, "targetCurrency": "CAD", "sendAmount": amount})
    return comparison_points(get_json(f"{COMPARISON_URL}?{query}", {"Authorization": f"Bearer {token}"}))


def collect(token=None):
    """Returns {currency: {provider: {type, source, points}}}."""
    mids = list(json.loads(RATES_FILE.read_text())["days"].values())[-1]
    jobs = [(currency, cad) for currency in CURRENCIES for cad in AMOUNTS]
    found = {currency: {} for currency in CURRENCIES}

    def add(currency, name, kind, source, point):
        entry = found[currency].setdefault(name, {"type": kind, **source, "points": []})
        entry["points"].append(point)

    with ThreadPoolExecutor(4) as pool:
        for (currency, _), point in zip(jobs, pool.map(lambda job: fetch_wise(*job), jobs)):
            if point:
                add(currency, "Wise", "app", {"sourceName": "Wise quote", "source": "https://wise.com/"}, point)
        if token:
            source = {"sourceName": "Wise Comparison API", "source": "https://wise.com/gb/compare/"}
            replies = pool.map(lambda job: fetch_comparison(job[0], round(job[1] * mids[job[0]]), token), jobs)
            for (currency, _), providers in zip(jobs, replies):
                for name, provider in providers.items():
                    if name != "Wise":
                        add(currency, name, provider["type"], source, provider["point"])
    return found


def main():
    quotes = collect(os.environ.get("WISE_API_TOKEN"))
    if not any(quotes.values()):
        raise SystemExit("No quotes came back, so the old file was kept")
    QUOTES_FILE.write_text(json.dumps({"updated": str(date.today()), "quotes": quotes}, indent=1) + "\n")
    print({currency: list(providers) for currency, providers in quotes.items()})


if __name__ == "__main__":
    main()
