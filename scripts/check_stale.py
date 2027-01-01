"""Prints a checklist of every price to check by hand, Canada first, then the United States. Prints nothing if all are fine.

Portal prices: India and China are due every Monday, other countries on the first Monday of the month.
"""
import json
from datetime import date, timedelta
from pathlib import Path

from update_providers import COUNTRIES

DATA = Path(__file__).parent.parent / "data"
MAX_AGE = 30
HIGH_MARKUP = 0.2
SAME_MARKUP = 0.02
WEEKLY = {"INR", "CNY"}
COUNTRY_NAMES = {code: name for name, code in COUNTRIES.items()}


def age(day, today):
    return (date.fromisoformat(today) - date.fromisoformat(day)).days


def due_since(country, today):
    """The latest day this country was due for a check. A check on or after it is still good."""
    today = date.fromisoformat(today)
    monday = today - timedelta(days=today.weekday())
    if country not in WEEKLY:
        while monday.day > 7:  # back to the latest first Monday of a month
            monday -= timedelta(days=7)
    return str(monday)


def old_numbers(providers, live, today, dest="CAD"):
    """Shared numbers, such as taxes and delivery times, are only listed for Canada."""
    lines = []

    def check(currency, name, what, day, source):
        if age(day, today) > MAX_AGE:
            lines.append(f"- [ ] **{currency} · {name}**: {what}, last checked {day} ({age(day, today)} days ago). {source}")

    for provider in providers["providers"]:
        usd = provider.get("usd", {})
        numbers = {"US dollar markup": usd, "US dollar fee": usd.get("fee")} if dest == "USD" else {"markup": provider["markup"], "fee": provider["fee"]}
        for what, number in numbers.items():
            if number:
                check(provider["currency"], provider["name"], what, number["checked"], number["source"])
    if dest == "USD":
        wire = providers["usIncomingWire"]
        check("All", "US incoming wire fee", "typical amount", wire["checked"], wire["source"])
    else:
        for name, cost in providers.get("wireCosts", {}).items():
            check("All", f"Wire cost, {name}", "typical amount", cost["checked"], cost["source"])
        for tax in providers.get("taxes", []):
            check(tax["currency"], tax["name"], "tax rate", tax["checked"], tax["source"])
        for name, days in providers.get("typicalDays", {}).items():
            check("All", name, "delivery time", days["checked"], days["source"])
    for item in providers["noPrice"]:
        if (item.get("dest") == "USD") == (dest == "USD"):
            check(item["currency"], item["name"], "still has no price", item["checked"], item["source"])
    for currency, names in live.items():
        for name, entry in names.items():
            check(currency, name, "daily price", max(p["date"] for p in entry["points"]), "The daily job may be failing.")
    return lines


def seen_elsewhere(quote, others):
    """True if another school shows nearly the same markup for the same option, so it can't be a typing mistake."""
    same = ("portal", "country", "option")
    return any(
        o["school"] != quote["school"] and all(o[key] == quote[key] for key in same) and abs(o["markup"] - quote["markup"]) <= SAME_MARKUP
        for o in others)


def high_markups(portals, others=()):
    """Portal prices so far above mid-market that a typing mistake is possible. others: every quote, for both destinations."""
    return [
        f"- [ ] **{COUNTRY_NAMES[q['country']]} · {q['portal']}** at {q['school']}: {q['option']} is {q['markup']:.2%} above mid-market, checked {q['date']}"
        for q in portals["quotes"] if q["markup"] > HIGH_MARKUP and not seen_elsewhere(q, others)
    ]


def overdue_portals(portals, today):
    """Portal and country pairs due for a new check, oldest first. Days are when we last looked."""
    last = {}
    for row in portals["quotes"] + portals["notOffered"]:
        pair = (row["country"], row["portal"])
        last[pair] = max(last.get(pair, ""), row["date"])
    return [
        f"- [ ] **{COUNTRY_NAMES[country]} · {portal}**: last checked {day} ({age(day, today)} days ago)"
        for (country, portal), day in sorted(last.items(), key=lambda item: (item[1], item[0]))
        if day < due_since(country, today)
    ]


def report(providers, live, portals, us_schools, today):
    text = []
    for dest, title, quotes in (("CAD", "Canada", "quotes"), ("USD", "United States", "usdQuotes")):
        schools = us_schools if dest == "USD" else []
        sections = [
            ("Portal prices that are due (India and China every Monday, other countries on the first Monday of the month). Add new rows to the Google Sheet.", overdue_portals(portals[dest], today)),
            ("Prices more than 30 days old. Check each source, then update `data/providers.json`.", old_numbers(providers, live[quotes], today, dest)),
            ("Portal prices above 20%. Check them for typing mistakes in the Google Sheet.", high_markups(portals[dest], portals["CAD"]["quotes"] + portals["USD"]["quotes"])),
            ("Schools to check again. Then remove `recheck` in `data/us-schools.json`.", [f"- [ ] **{s['name']}**: {s['recheck']} {s['source']}" for s in schools if s.get("recheck")]),
        ]
        parts = [f"{heading}\n\n" + "\n".join(lines) for heading, lines in sections if lines]
        if parts:
            text += [f"# {title}", *parts]
    return "\n\n".join(text)


def main():
    providers, live, portals, us_schools = (
        json.loads((DATA / name).read_text()) for name in ("providers.json", "live-quotes.json", "portal-quotes.json", "us-schools.json"))
    text = report(providers, live, portals, us_schools["schools"], str(date.today()))
    if text:
        print(text)


if __name__ == "__main__":
    main()
