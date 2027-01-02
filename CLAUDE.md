# Clorne

## What this is
A free website that shows international students (and their parents) the true cost of paying Canadian or US university tuition from abroad: the visible fee plus the hidden exchange-rate markup.

It works like a hotel booking site. The student picks Canada or the United States under "Studying in", then searches (amount, country, school, due date, and optionally a quote from their portal and one from their bank), and gets one list, complete prices first (cheapest at the top), then "Fee not published", then "Charged in another currency" if there is one, then "No price yet": a row for each of the school's payment portals, and a row for every other route. Above the list: the cheapest route, its total, the saving, and the "Extra over the real rate" dot strip. Pressing a row opens its card (a sheet from the bottom on a phone, a side panel on a laptop), which shows, in this order: the total in home currency and "Save $X" (against the cheapest option of the school's cheapest portal), a cost breakdown (markup + fees + taxes = total), delivery time, warnings, and "How this route works". The cheapest card says why it is cheaper.

The main alternative to the school's service is sending money with a transfer app or bank to the student's own Canadian account, then paying the school by online banking bill payment. Every school in `data/schools.json` accepts that. A direct bank wire only appears if `wireAccepted` is true.

The receipt checker, card vs bank, full-year map, school list and "How it works" are secondary tabs. `#laurier` style links open the search with that school filled in, for US schools too (`#nyu`). Common names work as well (`#ottawa`, `#toronto`): they are the `aliases` of each school in the data files. So does the full name (`#harvard-university`), without adding anything. Changing the link while the site is open switches the school, and reruns the results if they are on screen (`showSchool` in `ui/search.js`). A link to a school we don't have says so. The receipt checker, card vs bank and full-year map are for Canada only.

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
- `routes.js` is the heart of it: it builds, prices, badges, sorts and filters the results. `summary.js` and `strip.js` work out the top of the results and the dot strip. `ui/search.js`, `ui/results.js`, `ui/route-row.js`, `ui/route-card.js` and `ui/details.js` draw them. `portals.js` looks up school portal prices. `costs.js` does the fee and tax math. `corridors.js` holds the countries we researched and their rules, and `guides.js` draws the country guides. `destinations.js` picks the Canadian or the US data, so the two never mix.
- Data files the page loads:
  - `data/schools.json`: each school's accepted payment channels and rules (from my research, last checked Dec 31, 2026, or the school's own `lastChecked`)
  - `data/us-schools.json`: the same for 48 US schools (see "The United States section")
  - `data/rates.json`: mid-market rates for 22 currencies, with date and source. `days` is home currency per 1 CAD, `usdDays` is per 1 USD.
  - `data/live-quotes.json`: today's real Wise prices, overwritten daily. `quotes` has 1,000 / 5,000 / 10,000 / 25,000 CAD, `usdQuotes` has 10,000 / 25,000 / 50,000 USD. Other amounts are worked out between those.
  - `data/portal-quotes.json`: school portal prices (Flywire, Convera, PayMyTuition) I check by hand, copied daily from my Google Sheet. Never edit it by hand: change the sheet. `country` is the home currency code. The sheet's `dest_currency` column (CAD or USD) decides whether a row goes under `CAD` or `USD` in the file.
  - `data/guides.json`: the "How to pay from [country]" guides (see "Country guides")
  - `data/providers.json`: markups and fees, who can use each provider, typical wire fees, taxes, delivery times, and prices we couldn't find. Every number has a source and a checked date.
- Tests: plain JavaScript tests run with Node (`node tests/math.test.js`), no framework at first. `tests/real-data.test.js` runs every school and country on the real data files. `tests/test_browser.py` opens the page in a hidden Chrome (`tests/browser.py`), and is skipped if Chrome isn't installed.
- Hosting: GitHub Pages (free). The repo is public.
- Analytics: one privacy-friendly script (GoatCounter or similar), no cookies, no personal data.

## Design
- The full spec is `design/DESIGN.md`, with screenshots and mock-ups in `design/reference/`. Read it before changing how anything looks.
- White and electric blue, light mode only, system fonts only. Coral is only for the wordmark and the icon. All colours and motion settings are at the top of `style.css`.
- The design never hides information: everything about a route is in its card (`ui/route-card.js`). A new warning that changes whether a route is usable also needs a short line in `flags()` in `ui/route-row.js`.
- Spacing and text sizes come from two fixed scales in the spec. `tests/test_design.py` fails on any other value. `docs/audit.md` is the January 2027 audit.
- A new home currency that groups digits in lakhs goes in `LAKHS` in `format.js`.
- `ui/preview.js` is the grey "What you'll see" panel. `ui/rows.js` makes whole form rows pressable and adds commas to typed amounts (`data-money`).
- `ui/combobox.js` is the list you can type in, for every country, school and provider field. The real `<select>` stays in the page, hidden, and keeps the value: read it, set it and listen to it as usual. Grey text at the end of a row comes from `data-note`, other names that find it from `data-words`. `ui/sheet.js` opens and closes the phone sheets.
- **"Official"**: a route through one of the school's `officialChannels` (`official` in `routes.js`) gets a badge in the list, a black dot in the strip and a link to the school's payment page in its card. Never say "recommended", and never suggest the school rejects other routes.
- **Words on screen**: say "real rate" (only How it works explains that it is also called the mid-market rate), "over the real rate" for what a route adds, and the provider's name instead of "its" (`possessive()` in `format.js`). No "true cost", "hidden cost" or em dashes. Tests check this.
- `images/` holds the share picture and the phone icon. When the domain changes, update the canonical and `og:` addresses in `index.html`.
- `globe.js` and `data/land-dots.json` are the globe on the home page. `ui/globe.js` connects it, with one line from every country `listedCorridors()` gives. **A new country needs a line in `ORIGIN_POINTS` in `globe.js`**, or it has no arc (`tests/globe.test.js` fails). `data/land-dots.json` only changes if the map itself does.

## The United States section
- It works like the Canadian one, with US schools, US dollar prices and mid-market rates per 1 USD. In the shared code, `cad` means "the amount the school receives, in the school's own currency".
- US portal prices use the same pricing order and age labels as Canada, but only from rows with `dest_currency` = USD. A US school never borrows a Canadian price. US PayMyTuition prices are checked at West Chester University of Pennsylvania, and US Flywire and Convera prices at NYU. Other schools with the same portal show them as an estimate.
- `shortName` is what the sheet and the estimate note call a school with a long name ("West Chester").
- The alternative route is sending money to the student's own US bank account, then paying the school by eCheck/ACH.
- **`usBankPayment` in `us-schools.json`:** `true` only if I confirmed the school takes eCheck/ACH from a US bank account (Columbia, Harvard, Stanford, MIT, Penn State, UT Dallas, Georgia Tech, Michigan State, Boston University, West Chester, University of Washington, Rochester). `null` means not confirmed yet: the route still shows, with a warning, and it is never labelled "Cheapest" or "Save". The headline then says "Cheapest option we can confirm: [portal]".
- A school with no `officialChannels` yet (UT Austin) says its portals are not checked yet.
- `recheck` on a school says why its page needs another look. It shows up in the price checklist (none today).
- **`usd` on a provider** in `providers.json` is its US dollar price, the same shape as `markup`, with its own `fee` if that differs. No `usd` means the provider is hidden for US schools and listed as not confirmed. Never reuse a Canadian dollar markup for US dollars. `markup: null` is the reverse (CalBank, Fidelity Bank Ghana): the provider only shows for US schools.
- `usIncomingWire`: what US banks charge to receive a wire (US$15, range US$0 to US$15).
- The United States is never in the home country list when studying in the US.

## The core math (must be tested)
- Mid-market rate `mid` = home currency per 1 CAD (or per 1 USD for US schools) at the time of the quote.
- A quote says: to deliver `cad` Canadian dollars, the payer pays `total` in home currency, fees included.
- Fair cost at mid-market = `cad * mid`.
- Hidden markup % = `total / (cad * mid) - 1`.
- Hidden cost in CAD ≈ `cad * markup`.
- Always ask for the **total including fees** (or the rate plus the fee). The search assumes the quote is from today. The receipt checker asks for the **date** and uses that day's mid-market rate.
- Every displayed price shows its **date and source**. Never show a stale number as if it were live.

## Every cost we count
For "send to your own Canadian account, then pay the bill", the total is: mid-market value + exchange-rate markup + fees + taxes.
- **Sending fee**: the bank's own published fee. If unknown, the row says "+ its fee" under "Fee not published", the card says "You pay, plus [provider]'s fee", it sits below every complete price, and can't say "Cheapest" or "Save".
- **Wire costs** (`wireCosts`): US$25 taken by banks in the middle (our assumption, range US$15 to US$50) and CA$15 to receive the wire in Canada (range CA$14 to CA$17). A provider with `localPayout: true` pays inside Canada, so it skips both. One with `middleWaived: true` (DBS Hong Kong) covers the middle banks' charges itself.
- **`wireFee`** on a school: what it adds to the student account for a direct wire, in `charge` Canadian dollars (McMaster, $100). It is part of that school's wire price.
- **Delivery times** (`typicalDays`): `school` says whose guide a portal's time comes from, and other schools' cards say theirs may differ. A school that publishes its own time has `portalDays` (Laurier).
- **Taxes** (`taxes`) must be the same on every route, or the comparison isn't fair:
  - **In every total**: Nepal's 3% Education Service Fee. It is on all foreign currency bought for study abroad, and Flywire's help page says students pay it at the bank on top of Flywire's price. It is added to portal prices, live prices and the user's own quote too (with a note, in case the quote already had it).
  - **In no total** (`separate: true`): India's GST and the Philippines' stamp tax. We couldn't confirm that they are missing from every portal's price, so each card says "May be added: about X. Not included above."
  - **Part of a bank's own fee**: Kenya's 15% excise duty (`kind: "fee"`). It is a tax on the bank's fee, not on the money sent, so a price without a separate bank fee has none.
- India's TCS is a separate line, not in the total: "tax collected upfront, claimable later", 2% above ₹10 lakh from savings, 0% from an education loan.
- Live prices are complete totals, so only a tax that is in every total is added to them.

## School portal prices (checked by hand)
**My update cycle:** I check India and China every Monday, and every other country on the first Monday of the month, for both Canadian and US schools. I type them into a Google Sheet. Its CSV link is in the repo variable `PORTAL_QUOTES_CSV_URL`, never in the code.

**Pricing order**, for each portal in the school's `officialChannels`:
1. The user's own quote ("Your quote"). It replaces all portal cards with one.
2. A price for this exact school, portal and country.
3. The newest price for the same portal and country at another school: "Estimate: [portal] price checked at [school] on [date]. Your school's rate may differ."
4. "Price unknown", with the optional quote box.

Price = CAD amount x today's mid-market rate x (1 + markup), plus any tax that is in every total.

**Age labels:** up to 35 days "Checked by hand on [date]"; 36 to 60 days "Estimate using the markup we measured on [date]"; over 60 days it isn't used.

- The card leads with the portal's cheapest option and lists the others with their extra cost.
- "Not offered" in the sheet hides that portal for that country.
- A price charged in another currency (some Ghana and Ukraine options are in USD or EUR) can't be "Cheapest" (not even in the card's own list of ways to pay) and has no savings, because buying that currency costs extra.
- Savings against an estimate say "about".
- **UBC uses TransferMate, which I don't check.** Its card says so and asks for a quote. Keep UBC in every list.
- Both quote boxes are always optional.

## "Got a quote from your bank?"
- The second quote box. It **adds** a row, "Your bank's quote" or "[bank name]'s quote", and never replaces a portal price. Same math and "Your quote" label as the portal box. It can be "Cheapest" and show "Save".
- `bankRoute()` in `routes.js` builds it: a direct wire if the school takes wires, otherwise a transfer to the student's own account and then the bill. It adds the usual wire costs (`wireExtras()` in `costs.js`), and the card says so, in case the quote already had them.
- It keeps every warning of its route. From Nigeria and Pakistan, a quote that goes through the student's own account "may not be allowed", so it can't be "Cheapest", and the headline says "Cheapest option we can confirm".
- The bank name is free text that stays in the page. Never ask for, send or save a person's name or an account number.
- It survives a change of school, but not a change between Canada and the United States, because the currency changes.

## Country guides
- Nigeria, Pakistan, Algeria and Cameroon, in `data/guides.json`. Each shows in the results under "Sending from [country]" and on its own page (`#pay-from-nigeria`), listed on How it works.
- Every rule comes from one of the guide's `sources`, each with `covers`, a `checked` date and `official`. `official: false` prints "(not an official page)". Use the central bank first. Leave out a rule we can't confirm.
- 240 words at most before the sources, so it reads in a minute (`tests/guides.test.js`).
- **Not confirmed**: whether Algeria's 7,500 dinars a month (1996) is still today's amount, and BEAC's own copy of its rules, because its website didn't load (we read copies). Nigeria's "two semesters a year" is not in the 2026 manual, so we don't say it.
- To add one: add it to `data/guides.json`, `GUIDES` in `ui/views.js`, a page and a link in `index.html`, and the lists in the tests.

## Where prices come from
Every card has one label:
- **Live**: Wise's no-key quote endpoint. Browsers can't call it (CORS), so the Action does. It covers INR, AED, PHP, HKD, USD and EUR. After its fetch date the label becomes **Price from [date]**, and after 30 days the price is dropped.
- **Bank's published rate (indicative)**: the provider's own published CAD selling rate, checked by hand (Vietcombank daily). Markup = that rate divided by mid-market, minus 1.
- **Estimate**: a rate reported by someone else, such as a comparison site (`markup.reported: true`).
- **Your quote** and the portal labels: see the section above. With no portal price and no quote, the card says "Price unknown" and nothing claims a saving.

`availableToResidents`: a provider only shows if we confirmed that people living in that country can send money with it. Wise is hidden for China because mainland Chinese citizens can't use it.

- **Never guess a number.** If there is no public source, add it to `noPrice` in `providers.json` instead, with the reason. `dest` says which list shows it: none for Canada only, `"USD"` for the US only, `"all"` for both.
- **Banks with a rate but no fee** (BDO, Metrobank, Everest Bank, Standard Chartered Nepal, Nabil, Family Bank, CBG, CalBank, Revolut in France, Lari Exchange, Eastern Bank and Prime Bank) have `fee: null` and a note saying why. `noteSource` links the page the note is about.
- **Bangladesh**: Eastern Bank and Prime Bank publish a student-file rate. Prime Bank's fee includes other banks' charges "at actual", so it has no full amount. City Bank is in `noPrice`, because its site blocked us.
- **Morocco**: no transfer rate found. Attijariwafa's table is for banknotes, and so are Banque Populaire's rates, according to deviz.ma, so both stay in `noPrice`.
- **UAE**: every provider except Lari has its own published fee. ADIB, Index, Orient, Al Fardan and Sharaf also have their own published rate. LuLu Exchange is in `noPrice`: it publishes no Canadian dollar rate table, its US dollar rate showed 0, and Masarif's figure for it (7.62%) looked wrong.
- **Use the transfer (TT) selling rate, never a cash rate.** NCBA (Kenya) is in `noPrice` because its market report calls its list "indicative retail cash rates". Stanbic Kenya has one selling rate for cash, transfers and drafts, for amounts below US$5,000.
- **La Banque Postale** is in `noPrice`: its price list shows its fees but no exchange-rate margin.
- **A markup is never below 0.** A bank doesn't sell dollars under the market rate, so a negative number means the buying rate was copied, or the rate and the mid-market rate are from different days. A test fails on it, and the daily script keeps the old Vietcombank price instead. Always take the selling rate, and compare it with the mid-market rate of the same day.
- **Nepali banks** sell close to the market rate, so a markup under 0.3% is normal there (Standard Chartered Nepal's 0.03% is from its own counter rates).
- **Fee ranges**: Al Ansari, Al Fardan and Sharaf publish a lowest and highest fee. We count the highest plus VAT, and the card shows the range.
- **Still reported by Masarif**: Emirates NBD (its own rate page wasn't loading on Jan 1, 2027), Emirates Islamic, Al Ansari and Lari (no rate table we could confirm, or only a converter, which we never use).
- **Korean banks** are measured against their own base rate for the day, because that is how they publish their margin. NongHyup publishes the margin itself (0.97% for US dollars, 1% for Canadian), halved online.

## Which countries are listed
- `listedCorridors()` in `routes.js` decides: a portal price from the last 60 days, OR at least 2 other options with a rate and a fee. Countries come and go by themselves.
- Studying in Canada, with other routes priced: India, China, Philippines, France, Nepal, Vietnam, United States, South Korea, Ghana, Hong Kong, UAE, Kenya.
- Listed only because of portal prices. `portalsOnlyNote()` writes the note: "We haven't priced other routes from [country] yet", or for Bangladesh, which has bank rates without a full fee, "We have no complete price for other routes from Bangladesh yet". Nigeria, Pakistan, Bangladesh, Brazil, Mexico, Colombia, Morocco, Algeria, Ukraine, Cameroon.
- Never listed, because of sanctions: Iran, Cuba, North Korea, Russia, Syria.
- If prices go stale, a country that depends on them drops off the list until they update.

## What runs by itself
`.github/workflows/update-data.yml` runs twice a day, at 03:23 and 15:23 UTC, because GitHub sometimes starts a run hours late or skips it. A second run is safe: each script replaces its own rows, a day keeps the first mid-market rate saved for it, and runs wait for each other (`tests/test_two_runs.py`):
1. `update_rates.py`: mid-market rates, cross-checked between two free sources.
2. `update_portal_quotes.py`: my Google Sheet, Canadian and US rows. It works out each markup itself, skips and logs bad rows, and keeps the newest row for each school, portal, country and option.
3. `update_quotes.py`: Wise prices in CAD and USD. If the repo secret `WISE_API_TOKEN` exists, it also adds every provider in Wise's Comparison API. No code change needed.
4. `update_providers.py`: Vietcombank's public XML feed (CAD and USD), and the World Bank's Remittance Prices Worldwide file when a new edition appears. The 2025 Q3 edition has no prices for sending money to Canada, so it adds nothing for now.
5. `check_stale.py`: keeps one GitHub issue, "Prices to check by hand", Canada first, then the United States: portal checks that are due (India and China if not checked since this week's Monday, others if not checked since the latest first Monday of a month, oldest first), every other price older than 30 days, portal prices above 20% (unless another school shows nearly the same markup for the same option, so it can't be a typo), and US schools marked `recheck`.

A source that fails keeps its old data and turns the run red. Everything else in `providers.json` is checked by hand, because we haven't confirmed that its terms allow automated use.

To add a country: add it to `CORRIDORS` in `corridors.js`, `CURRENCIES` in `scripts/update_rates.py`, `COUNTRIES` in `scripts/update_providers.py`, the list in `tests/corridors.test.js` and the rates in `tests/test_update_rates.py`. Give it a line in `ORIGIN_POINTS` in `globe.js`, so the globe draws its arc (`data/land-dots.json` already has the whole world's land and needs a change only if its dots are missing there). Add its providers to `providers.json` (Wise also needs a `liveProviders` entry). Then run `python3 scripts/update_rates.py --backfill 365`.

## Optional: sharing quotes anonymously
If I want users' quotes to build a shared dataset, the form gets an **opt-in** "share my quote anonymously" checkbox that sends only: school, channel, corridor, CAD amount, total in home currency, date. Never names, student IDs, emails or bank details. Use a simple form service (e.g. a Google Form) and add a short privacy note. Ask me before building this. The plan is in `docs/sharing-plan.md`.

## Rules for data
- Never scrape payment portals (Convera, Flywire, PayMyTuition, TransferMate) or provider calculators, or use bots on them.
- Never use or suggest made-up student IDs to get quotes.
- Show a clear note on the site: information only, prices change, check with the provider before sending.
- Home-country rules (India TCS, China FX quota, Nigeria Form A and its US$25,000 per-semester tuition cap, Pakistan's US$70,000 a year) appear as warnings with a source link, never as legal advice. Nigeria: the transfer-app route may not be allowed for tuition, so say so.
- Never list Iran, Cuba, North Korea, Russia or Syria. The note under the country picker sends those students to their school's student accounts office.
- Warn against unofficial agents and "tuition discount" offers: schools flag these as scams.
