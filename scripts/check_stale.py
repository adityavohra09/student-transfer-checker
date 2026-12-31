"""Prints a checklist of every price that is more than 30 days old. Prints nothing if all are fresh."""
import json
from datetime import date
from pathlib import Path

DATA = Path(__file__).parent.parent / "data"
MAX_AGE = 30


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


if __name__ == "__main__":
    lines = old_numbers(
        json.loads((DATA / "providers.json").read_text()),
        json.loads((DATA / "live-quotes.json").read_text())["quotes"],
        str(date.today()),
    )
    if lines:
        print("These prices are more than 30 days old. Check each source, then update `data/providers.json`.\n")
        print("\n".join(lines))
