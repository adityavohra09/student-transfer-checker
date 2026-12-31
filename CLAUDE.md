# Student Transfer Cost Checker

## What this is
A free website that shows international students (and their parents) the true cost of paying Canadian university tuition from abroad: the visible fee plus the hidden exchange-rate markup.

The student **enters their own school's quote** (from PayMyTuition, Convera, Flywire or TransferMate), and the site compares it against the main alternative: sending money with a transfer app (Wise, Remitly) to the student's own Canadian bank account, then paying the school by online banking bill payment. Every school in `data/schools.json` accepts bill payment from a Canadian bank.

Information only, not financial advice. The site never moves money, never logs into anyone's accounts, and never asks for bank details, passwords, student IDs or names.

## Who I am (read this first)
I'm a first-year business + computer science student and a **beginner programmer**. I need to understand every line well enough to explain it in an interview.

- Build **one feature at a time**, the smallest working version first.
- Before writing code, tell me in 2 to 3 sentences what you're about to do and why.
- After each change, explain what changed in plain English, file by file.
- Prefer simple, readable code over clever code. No frameworks unless I ask.
- When you introduce a new concept (e.g. `fetch`, JSON, a test, GitHub Actions), explain it in one short paragraph.
- If I ask for something that's a bad idea, say so once and suggest a better way. Then do what I decide.
- Commit after every working feature with a clear message. Never commit secrets or API keys.

## Tech stack (keep it simple)
- Plain HTML, CSS and JavaScript: `index.html`, `style.css`, `app.js`, plus small modules (`math.js`, etc.).
- Data files the page loads:
  - `data/schools.json`: each school's accepted payment channels and rules (already filled in, from my research, last checked Dec 31, 2026)
  - `data/quotes.json`: reference quotes for the alternatives (Wise, Remitly, bank wire) per corridor and amount, which I collect weekly from public calculators
  - `data/rates.json`: mid-market rates (home currency per 1 CAD), with the date and the source
- Tests: plain JavaScript tests run with Node (`node tests/math.test.js`), no framework at first.
- Hosting: GitHub Pages (free). The repo is public.
- Analytics: one privacy-friendly script (GoatCounter or similar), no cookies, no personal data.

## The core math (must be tested)
- Mid-market rate `mid` = home currency per 1 CAD at the time of the quote.
- A quote says: to deliver `cad` Canadian dollars, the payer pays `total` in home currency, fees included.
- Fair cost at mid-market = `cad * mid`.
- Hidden markup % = `total / (cad * mid) - 1`.
- Hidden cost in CAD ≈ `cad * markup`.
- Always ask the user for the **total including fees** and the **date** (and time if they have it) of the quote or receipt, and compare against the mid-market rate for that date.
- Every displayed price shows its **date and source**. Never show a stale number as if it were live.

## Features, in build order
Build in this order. Don't start the next one until the current one works, has tests where there's math, and has been explained to me. Everything below ships before launch.

1. **Project skeleton**: page layout, mobile-first CSS, empty sections, disclaimer in the footer.
2. **Math module** (`math.js`) + its tests.
3. **Corridor picker**: INR, CNY, NGN, PKR, AED, KES, VND to CAD.
4. **School picker** from `schools.json`: shows the school's official channels and rules.
5. **Student amount presets**: deposit, term tuition, proof of funds / GIC ($23,448), monthly living, custom.
6. **"Enter your school's quote"** (the school channel row): the user types the total their school's payment service quoted in home currency, the channel, and the date. It shows as its own row in the comparison.
7. **Mid-market reference rate** shown beside every row, from `rates.json`.
8. **True cost calculator**: fee + markup + CAD delivered for every option.
9. **Provider comparison table**: the user's school quote vs alternatives from `quotes.json`, sortable by total cost, speed or method, cheapest highlighted.
10. **Date and source on every price.**
11. **Deadline checker**: enter the tuition due date; mark which options arrive in time (use each option's typical delivery time plus 1 to 3 business days for bill payment).
12. **Receipt checker**: same as the quote form, but for a payment already made; shows "you paid $X in hidden costs".
13. **Payment method effect**: bank transfer vs card for the same amount (card fees from `schools.json` where known).
14. **Full-year money map**: tuition + GIC + rent + monthly money = total lost to exchange rates this year.
15. **Per-school pages**: one view per school in `schools.json`, linkable (e.g. `#laurier`).
16. **Privacy-friendly analytics**: visits, calculator runs, shares.
17. **Savings counter**: estimated total saved by users, clearly labelled as an estimate, based on analytics events.
18. **Automated data pipeline**: a Python script + GitHub Action that updates `rates.json` daily from a free mid-market rate source. Check first that the source covers all 7 currencies (some free sources don't cover NGN, PKR, KES or VND); if not, combine two sources and say which is used for each.
19. **Accessibility pass**: contrast, labels, keyboard use, screen-reader text.

## Optional: sharing quotes anonymously
If I want users' quotes to build a shared dataset, the form gets an **opt-in** "share my quote anonymously" checkbox that sends only: school, channel, corridor, CAD amount, total in home currency, date. Never names, student IDs, emails or bank details. Use a simple form service (e.g. a Google Form) and add a short privacy note. Ask me before building this.

## Rules for data
- Never scrape payment portals (Convera, Flywire, PayMyTuition, TransferMate) or use bots on them.
- Never use or suggest made-up student IDs to get quotes.
- Show a clear note on the site: information only, prices change, check with the provider before sending.
- Home-country rules (India TCS, China FX quota, Nigeria Form A and its $25,000 per-semester tuition cap) appear as warnings with a source link, never as legal advice. Nigeria: the transfer-app route may not be allowed for tuition, so say so.
- Warn against unofficial agents and "tuition discount" offers: schools flag these as scams.
