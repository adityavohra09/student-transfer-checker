# Student Transfer Cost Checker

A free website that shows international students the true cost of paying Canadian tuition from abroad: the visible fee plus the exchange-rate markup.

Information only, not financial advice.

## Run it on your computer

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. (Opening `index.html` directly won't work, because browsers block data files loaded that way.)

## Run the tests

```bash
for f in tests/*.test.js; do node "$f"; done
```

```bash
for f in tests/test_*.py; do python3 "$f"; done
```

## Add a weekly reference quote

Add an entry to `quotes` in `data/quotes.json`:

```json
{
  "provider": "Wise",
  "kind": "alternative",
  "currency": "INR",
  "cad": 20000,
  "total": 0,
  "fee": 0,
  "date": "YYYY-MM-DD",
  "time": null,
  "days": { "min": 1, "max": 2 },
  "sourceName": "Wise calculator",
  "source": "https://wise.com/"
}
```

- `cad` is what arrives in Canada. `total` is everything the sender pays in home currency, fee included.
- `fee` can be `null` if the calculator doesn't show one. `days` is business days, or `null` if unknown.
- Keep old entries. The site uses the newest date for each provider, then the closest amount.
- Prices older than 14 days are marked old on the site and never recommended.
- `python3 tests/test_data.py` checks that the file is filled in correctly.

Never collect quotes by scraping PayMyTuition, Convera, Flywire or TransferMate.
