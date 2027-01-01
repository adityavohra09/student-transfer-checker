"""Prints a checklist of every price to check by hand: old ones and suspicious ones. Prints nothing if all are fine."""
import json
from datetime import date
from pathlib import Path

from update_providers import COUNTRIES

DATA = Path(__file__).parent.parent / "data"
MAX_AGE = 30
HIGH_MARKUP = 0.2
PORTAL_MAX_AGE = {"INR": 7, "CNY": 7}  # every other country: MAX_AGE
COUNTRY_NAMES = {code: name for name, code in COUNTRIES.items()}


def age(day, today):
    return (date.fromisoformat(today) - date.fromisoformat(day)).days


def old_numbers(providers, live, today):
    lines = []

    def check(currency, name, what, day, source):
        if age(day, today) > MAX_AGE:
            lines.append(f"- [ ] **{currency} · {name}**: {what}, last checked {day} ({age(day, today)} days ago). {source}")

    for provider in providers["providers"]:
        for what in ("markup", "fee"):
            if provider.get(what):
                number = provider[what]
                check(provider["currency"], provider["name"], what, number["checked"], number["source"])
    for name, cost in providers.get("wireCosts", {}).items():
        check("All", f"Wire cost, {name}", "typical amount", cost["checked"], cost["source"])
    for tax in providers.get("taxes", []):
        check(tax["currency"], tax["name"], "tax rate", tax["checked"], tax["source"])
    for name, days in providers.get("typicalDays", {}).items():
        check("All", name, "delivery time", days["checked"], days["source"])
    for item in providers["noPrice"]:
        check(item["currency"], item["name"], "still has no price", item["checked"], item["source"])
    for currency, names in live.items():
        for name, entry in names.items():
            check(currency, name, "daily price", max(p["date"] for p in entry["points"]), "The daily job may be failing.")
    return lines


def high_markups(portals):
    """Portal prices so far above mid-market that a typing mistake is possible."""
    return [
        f"- [ ] **{COUNTRY_NAMES[q['country']]} · {q['portal']}** at {q['school']}: {q['option']} is {q['markup']:.2%} above mid-market, checked {q['date']}"
        for q in portals["quotes"] if q["markup"] > HIGH_MARKUP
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
        if age(day, today) > PORTAL_MAX_AGE.get(country, MAX_AGE)
    ]


def main():
    providers, live, portals = (json.loads((DATA / name).read_text()) for name in ("providers.json", "live-quotes.json", "portal-quotes.json"))
    portals = portals["CAD"]
    today = str(date.today())
    sections = [
        ("Portal prices that are due (India and China every 7 days, other countries every 30). Add new rows to the Google Sheet.", overdue_portals(portals, today)),
        ("Prices more than 30 days old. Check each source, then update `data/providers.json`.", old_numbers(providers, live["quotes"], today)),
        ("Portal prices above 20%. Check them for typing mistakes in the Google Sheet.", high_markups(portals)),
    ]
    text = "\n\n".join(f"{title}\n\n" + "\n".join(lines) for title, lines in sections if lines)
    if text:
        print(text)


if __name__ == "__main__":
    main()
