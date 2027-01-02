# Clorne

A free website that shows international students the true cost of paying Canadian or US tuition from abroad: the visible fee plus the exchange-rate markup.

Information only, not financial advice.

The look is described in [design/DESIGN.md](design/DESIGN.md).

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

## Where the data comes from

| File | What it holds | Updated by |
| --- | --- | --- |
| `data/rates.json` | Mid-market rates for 22 currencies, per Canadian dollar and per US dollar, from [currency-api](https://github.com/fawazahmed0/exchange-api), cross-checked with [ExchangeRate-API](https://www.exchangerate-api.com) | Twice a day |
| `data/live-quotes.json` | Wise's real prices for India, UAE, the Philippines, Hong Kong, the US and France (China is fetched too, but not shown), in Canadian and US dollars | Twice a day |
| `data/portal-quotes.json` | Flywire, Convera and PayMyTuition prices we check by hand, for Canadian and US schools | Twice a day, from a Google Sheet (link in the repo variable `PORTAL_QUOTES_CSV_URL`) |
| `data/guides.json` | The "How to pay from [country]" guides, with their sources | By hand |
| `data/providers.json` | Markups, fees, wire costs, taxes and delivery times, each with a source and date | Vietcombank twice a day, the rest by hand |
| `data/schools.json` | What each Canadian school accepts | By hand |
| `data/us-schools.json` | What each US school accepts | By hand |

The job is `.github/workflows/update-data.yml`, and it runs twice a day. It also keeps one GitHub issue, "Prices to check by hand", listing what is due for Canada, then the United States.

### Check a price by hand

1. Open the `source` link in `data/providers.json` and find the rate at which the bank **sells** Canadian dollars by transfer (often "TT selling").
2. Set `bankRate`, the same day's `midRate` and `midDate` from `data/rates.json`, `value` (bankRate / midRate - 1) and `checked`. For its US dollar rate, do the same under `usd` with `usdDays`.
3. Run `python3 tests/test_data.py`, then commit and push.

### Add a Wise API token

In the GitHub repo, open Settings, then Secrets and variables, then Actions, and add a secret named `WISE_API_TOKEN`. The next run also saves the other providers Wise compares. Never put the token in a file.

Never collect prices by scraping PayMyTuition, Convera, Flywire, TransferMate or any provider's calculator.

## Turn on analytics and the savings counter

1. Create a free site at [goatcounter.com](https://www.goatcounter.com).
2. In its settings, turn on "Allow adding visitor counts on your website".
3. Put your site code in `config.js` and push.
