# Student Transfer Cost Checker

## What this is
A free website that shows international students (and their parents) the true cost of paying Canadian university tuition from abroad: the visible fee plus the hidden exchange-rate markup.

It works like a hotel booking site. The student searches (amount, country, school, due date, and optionally the price their school's payment service quoted), and gets one card per route their school accepts, cheapest first. Each card shows the total in home currency, hidden markup, fee, delivery time, warnings, and "Save $X vs your school's option".

The main alternative to the school's service is sending money with a transfer app or bank to the student's own Canadian account, then paying the school by online banking bill payment. Every school in `data/schools.json` accepts that. A direct bank wire only appears if `wireAccepted` is true.

The receipt checker, card vs bank, full-year map, school list and "How it works" are secondary tabs. `#laurier` style links open the search with that school filled in.

Information only, not financial advice. The site never moves money, never logs into anyone's accounts, and never asks for bank details, passwords, student IDs or names.

## How to work with me (read this first)
I'm a first-year business + computer science student. I want this built, not taught.

- Just build. Don't ask for permission between steps.
- Build one feature at a time, test it, commit it with a clear message, then move to the next.
- After each feature, give me a 2 to 3 line summary: what it does and how I can see it working. No code walkthroughs unless I ask.
- Only stop to ask me when you genuinely need a decision (a design choice, an account I have to create, or data only I can get).
- Prefer simple, readable code over clever code. No frameworks unless there's a strong reason.
- If I ask for something that's a bad idea, say so once and suggest a better way. Then do what I decide.
- Never commit secrets or API keys.

## Tech stack (keep it simple)
- Plain HTML, CSS and JavaScript: `index.html`, `style.css`, `app.js`, plus small modules (`math.js`, etc.).
- `routes.js` is the heart of it: it builds, prices, badges, sorts and filters the results. `ui/search.js`, `ui/results.js` and `ui/route-card.js` draw them. `corridors.js` holds the countries, their rules, and the sanctioned countries where we show no options.
- Data files the page loads:
  - `data/schools.json`: each school's accepted payment channels and rules (from my research, last checked Dec 31, 2026)
  - `data/rates.json`: mid-market rates (home currency per 1 CAD) for 10 currencies, with date and source
  - `data/live-quotes.json`: today's real Wise prices at 1,000 / 5,000 / 10,000 / 25,000 CAD, overwritten daily. Other amounts are worked out between those.
  - `data/providers.json`: bank markups and fees, delivery times, the school-channel assumption, and prices we couldn't find. Every number has a source and a checked date.
- Tests: plain JavaScript tests run with Node (`node tests/math.test.js`), no framework at first.
- Hosting: GitHub Pages (free). The repo is public.
- Analytics: one privacy-friendly script (GoatCounter or similar), no cookies, no personal data.

## The core math (must be tested)
- Mid-market rate `mid` = home currency per 1 CAD at the time of the quote.
- A quote says: to deliver `cad` Canadian dollars, the payer pays `total` in home currency, fees included.
- Fair cost at mid-market = `cad * mid`.
- Hidden markup % = `total / (cad * mid) - 1`.
- Hidden cost in CAD ≈ `cad * markup`.
- Always ask for the **total including fees** (or the rate plus the fee). The search assumes the quote is from today. The receipt checker asks for the **date** and uses that day's mid-market rate.
- Every displayed price shows its **date and source**. Never show a stale number as if it were live.

## Where prices come from
- **Live price**: Wise's no-key quote endpoint. Browsers can't call it (CORS), so the daily Action does. It covers INR, CNY, AED and PHP; Wise doesn't send from the other six. After its fetch date the badge changes to "Price from [date]", and after 30 days the price is dropped.
- **Estimate**: `amount x mid-market x (1 + markup) + fee`. A bank's markup is its published CAD selling rate divided by mid-market, minus 1. If its fee isn't published, the card says so and can't be "Cheapest".
- **School's option**: the user's own quote. If blank, 3% above mid-market. That 3% is an assumption, not a sourced number, because payment services don't publish their markup. Always label it "Estimate".
- **Never guess a number.** If there is no public source, add it to `noPrice` in `providers.json` instead.

## What runs by itself
`.github/workflows/update-data.yml` runs daily at 03:23 UTC:
1. `update_rates.py`: mid-market rates, cross-checked between two free sources.
2. `update_quotes.py`: Wise prices. If the repo secret `WISE_API_TOKEN` exists, it also adds every provider in Wise's Comparison API. No code change needed.
3. `update_providers.py`: Vietcombank's public XML feed, and the World Bank's Remittance Prices Worldwide file when a new edition appears. The 2025 Q3 edition has no prices for sending money to Canada, so it adds nothing for now.
4. `check_stale.py`: keeps one GitHub issue, "Prices to check by hand", listing everything older than 30 days.

A source that fails keeps its old data and turns the run red. Every other bank in `providers.json` is checked by hand, because we haven't confirmed that its terms allow automated use.

To add a country: add it to `CORRIDORS` in `corridors.js`, `CURRENCIES` in `scripts/update_rates.py`, `COUNTRIES` in `scripts/update_providers.py` and the test lists, then run `python3 scripts/update_rates.py --backfill 365`.

## Optional: sharing quotes anonymously
If I want users' quotes to build a shared dataset, the form gets an **opt-in** "share my quote anonymously" checkbox that sends only: school, channel, corridor, CAD amount, total in home currency, date. Never names, student IDs, emails or bank details. Use a simple form service (e.g. a Google Form) and add a short privacy note. Ask me before building this. The plan is in `docs/sharing-plan.md`.

## Rules for data
- Never scrape payment portals (Convera, Flywire, PayMyTuition, TransferMate) or provider calculators, or use bots on them.
- Never use or suggest made-up student IDs to get quotes.
- Show a clear note on the site: information only, prices change, check with the provider before sending.
- Home-country rules (India TCS, China FX quota, Nigeria Form A and its $25,000 per-semester tuition cap) appear as warnings with a source link, never as legal advice. Nigeria: the transfer-app route may not be allowed for tuition, so say so.
- Iran, Cuba, North Korea, Russia and Syria: show the "contact student accounts" message and no options.
- Warn against unofficial agents and "tuition discount" offers: schools flag these as scams.
