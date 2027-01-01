# Student Transfer Cost Checker

## What this is
A free website that shows international students (and their parents) the true cost of paying Canadian university tuition from abroad: the visible fee plus the hidden exchange-rate markup.

It works like a hotel booking site. The student searches (amount, country, school, due date, and optionally their own quote), and gets one list, cheapest first: a card for each of the school's payment portals, and a card for every other route. Each card shows, in this order: the total in home currency and "Save $X" (against the cheapest option of the school's cheapest portal), a cost breakdown (markup + fees + taxes = total), delivery time, warnings, and "How this route works". The cheapest card says why it is cheaper.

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
- `routes.js` is the heart of it: it builds, prices, badges, sorts and filters the results. `ui/search.js`, `ui/results.js` and `ui/route-card.js` draw them. `portals.js` looks up school portal prices. `costs.js` does the fee and tax math. `corridors.js` holds the countries we researched and their rules.
- Data files the page loads:
  - `data/schools.json`: each school's accepted payment channels and rules (from my research, last checked Dec 31, 2026)
  - `data/rates.json`: mid-market rates (home currency per 1 CAD) for 22 currencies, with date and source
  - `data/live-quotes.json`: today's real Wise prices at 1,000 / 5,000 / 10,000 / 25,000 CAD, overwritten daily. Other amounts are worked out between those.
  - `data/portal-quotes.json`: school portal prices (Flywire, Convera, PayMyTuition) I check by hand, copied daily from my Google Sheet. Never edit it by hand: change the sheet. `country` is the home currency code.
  - `data/providers.json`: markups and fees, who can use each provider, typical wire fees, taxes, delivery times, and prices we couldn't find. Every number has a source and a checked date.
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

## Every cost we count
For "send to your own Canadian account, then pay the bill", the total is: mid-market value + exchange-rate markup + fees + taxes.
- **Sending fee**: the bank's own published fee. If unknown, the card says "before its own fee" and can't be "Cheapest".
- **Wire costs** (`wireCosts`): US$25 taken by banks in the middle (our assumption, range US$15 to US$50) and CA$15 to receive the wire in Canada (range CA$14 to CA$17). A provider with `localPayout: true` pays inside Canada, so it skips both.
- **Taxes** (`taxes`): India GST, Nepal's 3% Education Service Fee, the Philippines' stamp tax, Kenya's excise duty. India's TCS is a separate line, not in the total: "tax collected upfront, claimable later", 2% above ₹10 lakh from savings, 0% from an education loan.
- Live prices are complete totals, so nothing is added to them.

## School portal prices (checked by hand)
**My update cycle:** I check every country on all 3 portals, then India and China every week and every other country once a month. I type them into a Google Sheet. Its CSV link is in the repo variable `PORTAL_QUOTES_CSV_URL`, never in the code.

**Pricing order**, for each portal in the school's `officialChannels`:
1. The user's own quote ("Your quote"). It replaces all portal cards with one.
2. A price for this exact school, portal and country.
3. The newest price for the same portal and country at another school: "Estimate: [portal] price checked at [school] on [date]. Your school's rate may differ."
4. "Price unknown", with the optional quote box.

Price = CAD amount x today's mid-market rate x (1 + markup).

**Age labels:** up to 35 days "Checked by hand on [date]"; 36 to 60 days "Estimate using the markup we measured on [date]"; over 60 days it isn't used.

- The card leads with the portal's cheapest option and lists the others with their extra cost.
- "Not offered" in the sheet hides that portal for that country.
- A price charged in another currency (some Ghana and Ukraine options are in USD or EUR) can't be "Cheapest" and has no savings, because buying that currency costs extra.
- Savings against an estimate say "about".
- **UBC uses TransferMate, which I don't check.** Its card says so and asks for a quote. Keep UBC in every list.
- The quote box is always optional.

## Where prices come from
Every card has one label:
- **Live**: Wise's no-key quote endpoint. Browsers can't call it (CORS), so the daily Action does. It covers INR, AED, PHP, HKD, USD and EUR. After its fetch date the label becomes **Price from [date]**, and after 30 days the price is dropped.
- **Bank's published rate (indicative)**: the provider's own published CAD selling rate, checked by hand (Vietcombank daily). Markup = that rate divided by mid-market, minus 1.
- **Estimate**: a rate reported by someone else, such as a comparison site (`markup.reported: true`).
- **Your quote** and the portal labels: see the section above. With no portal price and no quote, the card says "Price unknown" and nothing claims a saving.

`availableToResidents`: a provider only shows if we confirmed that people living in that country can send money with it. Wise is hidden for China because mainland Chinese citizens can't use it.

- **Never guess a number.** If there is no public source, add it to `noPrice` in `providers.json` instead.

## Which countries are listed
- `listedCorridors()` in `routes.js` decides: a portal price from the last 60 days, OR at least 2 other options with a rate and a fee. Countries come and go by themselves.
- With other routes priced: India, China, Philippines, France, Nepal, Vietnam, United States, South Korea, Ghana, Hong Kong, UAE, Kenya.
- Portal prices only, so the page says "We haven't priced other routes from [country] yet" (see `noPrice`): Nigeria, Pakistan, Bangladesh, Brazil, Mexico, Colombia, Morocco, Algeria, Ukraine, Cameroon.
- Never listed, because of sanctions: Iran, Cuba, North Korea, Russia, Syria.
- If prices go stale, a country that depends on them drops off the list until they update.

## What runs by itself
`.github/workflows/update-data.yml` runs daily at 03:23 UTC:
1. `update_rates.py`: mid-market rates, cross-checked between two free sources.
2. `update_portal_quotes.py`: my Google Sheet. It works out each markup itself, skips and logs bad rows, and keeps the newest row for each school, portal, country and option.
3. `update_quotes.py`: Wise prices. If the repo secret `WISE_API_TOKEN` exists, it also adds every provider in Wise's Comparison API. No code change needed.
4. `update_providers.py`: Vietcombank's public XML feed, and the World Bank's Remittance Prices Worldwide file when a new edition appears. The 2025 Q3 edition has no prices for sending money to Canada, so it adds nothing for now.
5. `check_stale.py`: keeps one GitHub issue, "Prices to check by hand": portal checks that are due (India and China after 7 days, others after 30, oldest first), portal prices above 20%, and every other price older than 30 days.

A source that fails keeps its old data and turns the run red. Everything else in `providers.json` is checked by hand, because we haven't confirmed that its terms allow automated use.

To add a country: add it to `CORRIDORS` in `corridors.js`, `CURRENCIES` in `scripts/update_rates.py`, `COUNTRIES` in `scripts/update_providers.py`, the list in `tests/corridors.test.js` and the rates in `tests/test_update_rates.py`. Add its providers to `providers.json` (Wise also needs a `liveProviders` entry). Then run `python3 scripts/update_rates.py --backfill 365`.

## Optional: sharing quotes anonymously
If I want users' quotes to build a shared dataset, the form gets an **opt-in** "share my quote anonymously" checkbox that sends only: school, channel, corridor, CAD amount, total in home currency, date. Never names, student IDs, emails or bank details. Use a simple form service (e.g. a Google Form) and add a short privacy note. Ask me before building this. The plan is in `docs/sharing-plan.md`.

## Rules for data
- Never scrape payment portals (Convera, Flywire, PayMyTuition, TransferMate) or provider calculators, or use bots on them.
- Never use or suggest made-up student IDs to get quotes.
- Show a clear note on the site: information only, prices change, check with the provider before sending.
- Home-country rules (India TCS, China FX quota, Nigeria Form A and its $25,000 per-semester tuition cap) appear as warnings with a source link, never as legal advice. Nigeria: the transfer-app route may not be allowed for tuition, so say so.
- Never list Iran, Cuba, North Korea, Russia or Syria. The note under the country picker sends those students to their school's student accounts office.
- Warn against unofficial agents and "tuition discount" offers: schools flag these as scams.
