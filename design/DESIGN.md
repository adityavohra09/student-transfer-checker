# Clorne design spec

The site is being renamed from "Student Transfer Cost Checker" to **Clorne** (future domain clorne.com). This file describes the new look. It changes **only** the look: every number, rule, label, warning, test and data file keeps working exactly as today.

Reference pictures are in `design/reference/` (01 to 09). The `*.dc.html` files there are the design mock-ups: read them for exact markup and CSS, but they use a template format (`{{...}}`, `<sc-for>`), so don't copy them as pages. School logos were removed after screenshots 08 and 09 were taken: ignore the icons in those two, and follow 05 and 06.

## 1. Brand

- Name: **Clorne**. Wordmark only, no symbol: the word "Clorne" in the system font, weight 700, letter-spacing -0.02em, with extra space after the "r" so "rn" never reads as "m": `Clo<span style="letter-spacing:0.02em">r</span>ne`.
- Wordmark colour: coral `#FF6F61`. Used **only** for the wordmark and the favicon. Never for buttons, links or numbers.
- Favicon / app icon: white bold "C" on a coral rounded square.
- Light mode only. No dark mode.

## 2. Colours

| Token | Value | Use |
|---|---|---|
| `--bg` | `#FFFFFF` | Page |
| `--card` | `#F4F4F6` | Grouped lists, inputs, chips, filled panels |
| `--label` | `#111111` | Text, primary buttons |
| `--sec` | `#5F5F66` | Secondary text (6.3:1 on white) |
| `--sep` | `rgba(17,17,17,0.10)` | Hairlines |
| `--fill` | `rgba(17,17,17,0.06)` | Segmented-control track, hover |
| `--accent` | `#3D63FF` | Electric blue: the saving pill, the cheapest dot, selected states. Text on it is white (4.7:1) |
| `--accent-text` | `#2F50E0` | Blue used as text (links, "CA$32" labels, the headline's second line) |
| `--warn` | `#A24500` | Warning text (e.g. "Paying by card costs CA$305 more") |
| `--coral` | `#FF6F61` | Wordmark only |

Rule: blue is the only interface accent. It marks the saving and the cheapest route. Everything else is black, greys and white. ("Accepted" in the school list is blue too: it marks the route that saves money.)

## 3. Type

- Font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif`. **No web fonts** (no Google Fonts): the site promises no third-party requests.
- iPhone sizes follow Apple's text styles: large title 32-34px bold, title 28, headline 17 semibold, body 17, subheadline 15, footnote 13. Laptop page titles 48px bold, headline of the home page 60px.
- Big money numbers: weight 500, letter-spacing -0.04em, `font-variant-numeric: tabular-nums`. iPhone 52px, laptop 64px.
- Text sizes are only 13, 15, 17, 22, 28, 34, 48 and 60px, plus 52/64 for money and 26/30 for the wordmark. Headings balance their lines, paragraphs avoid a single last word.
- Money uses the home country's own grouping: INR, NPR and BDT in lakhs (6,56,350), every other currency in thousands.
- Letter-spacing on large headings: -0.02em to -0.04em.

## 4. Layout

- **iPhone (up to 767px wide):** one column, 16px side padding. Header = wordmark row (52px) + a row of tab pills that scrolls sideways. Bottom sheets for details.
- **Laptop (768px and up):** top bar 68px (wordmark left, 6 tabs right as pills), content max-width about 1180px, two columns where there is a form and a result (form 440px left, result right). Side panel (440px, slides in from the right) for details instead of a bottom sheet.
- **Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64px, and nothing else.** Sections are 48px apart on iPhone and 64px on laptop at most, and cards have 16 to 24px inside. `tests/test_design.py` checks it and lists the few exceptions with their reasons.
- Results and the form tabs stay in one column until 1000px: two columns at 768px are too narrow for them.
- Must work from 320px to 1440px with no sideways scrolling of the page.
- Touch targets at least 44x44px.

## 5. Components

- **Tabs (6, same on every page):** Compare · Check a receipt · Card or bank · Full year · Schools · How it works. Current tab: black pill with white text on iPhone; `--card` pill with semibold text on laptop. Keep the existing hash routes (`#receipt`, `#methods`, `#year`, `#schools`, `#about`) and school links (`#laurier`, `#ottawa`, ...).
- **Grouped list:** `--card` background, 16px radius, rows at least 52px, hairline between rows inset 16px from the left, right-aligned value in `--sec`, chevron for rows that open something (up and down for a list, right for the date). Used for the search form fields and for lists of routes.
- **Segmented control:** track `--fill`, 10px radius, 2px padding; selected segment white with a soft shadow; the white "thumb" slides between segments (250ms, `cubic-bezier(0.77,0,0.175,1)`). Used for Canada / United States and for the route filter All / Official / Apps / Banks / Forex. Below 480px that filter is a row of chips that scrolls sideways.
- **Primary button:** black pill, 52px tall, white 17px semibold text, full width on iPhone ("Compare every route →", "Check my receipt").
- **Saving pill:** blue `--accent` pill, white text, check icon: "CA$32 less than your school's portal". Only shown when the existing rules allow a saving (never for unconfirmed routes; "about" wording for estimates).
- **Result card:** white, 1px `--sep` border, 22px radius, soft shadow; small grey "tag" at the top when it is an example.
- **"What you'll see" panel:** grey `--card` box beside (or under) Check a receipt, Card or bank and Full year until there is a result.
- **List you can type in** (country, school, provider): closed, it looks like the other rows. On a laptop a white panel opens under the row, or above it when there is no room: 12px radius, hairline, soft shadow, rows at least 44px, about 8 of them, `--card` under the highlighted row, grey code or province at the end, blue check on the chosen one. It fades in from scale .98 in 150ms. On a phone it is a sheet like the route details, 92% of the height, with the search box at the top.
- **"Official" badge:** school-building icon and "Official" in `--label`, on white, because the list behind it is already `--card`.
- **Form rows:** pressing anywhere on a row starts its field. An empty field shows an example in the right currency ("e.g. 6,63,000").
- **Amount input:** huge (64px) number, smaller when it would not fit, with the currency code in grey before it, centred on iPhone, left-aligned in the laptop form card.

## 6. Screens

### Compare (home) — reference 01 and 02
- Headline: "Pay tuition from anywhere." then, in `--accent-text` on a new line, "Skip the hidden markup." Sub line: "We put your school's payment portal next to every bank and app, and count the exchange-rate markup on each." On a phone, a black "Compare your routes" button under it goes down to the form.
- **Globe** (see section 8) under the headline on iPhone, sticky on the right on laptop. On iPhone, three short cards scroll over it ("Students pay tuition in Canada and the US from all over the world." / "Every route hides an exchange-rate markup." / "We price them all, side by side.") and then the search form slides up over the globe. On laptop the form is on the left with the globe level with it on the right, and the three facts are one row below.
- Search form: Studying in (segmented Canada / United States), "Amount the school needs", grouped list rows Paying from / School / Due date, two separate rows that open, "Add your portal's quote · Optional" and "Got a quote from your bank? · Optional", then the black button. Below: three trust rows with icons (dates and sources; no sign-up, never asks for names, student IDs or bank details; free and independent, never moves money), then "Information only, not financial advice."
- "Why isn't my country listed?" under the button opens the note about missing countries.
- On a school's own link, "How [school] takes payment" sits right under the form.
- The country picker starts empty ("Choose country"), not on India.

### Results — reference 01 (iPhone) and 02 (laptop)
- Summary: "Cheapest way to pay, due [date]" (grey), cheapest route name (bold), its total in home currency (big number), the saving pill, and one grey line with the real rate and the amount at the real rate.
- **Dot strip** ("Extra over the real rate"): one horizontal line from CA$0 to a rounded maximum; one dot per route that has a complete price, positioned by its extra cost over the real rate. Cheapest dot blue, every official portal's dot black, others grey at 50%. A short blue bar between the cheapest and the portal dot, labelled with the difference ("CA$32") above it, and "Wise +CA$118" / "PayMyTuition +CA$150" labels below. Routes without a complete price are not on the strip. It is a real chart: give it an `aria-label` listing every route and amount.
- "How [school] takes payment" is a row above the list that opens. On laptop the summary and strip stay in view while the list scrolls.
- Filter: segmented All / Official / Apps / Banks / Forex (replaces the current "All methods" select; same filtering).
- Route list: grouped list, one row per route: coloured dot, name, one short grey line ("Transfer app · Jan 1 · by Jan 8"; the full wording is in the details), "+CA$X" extra on the right with the home-currency total under it, chevron. Groups in order: complete prices, "Fee not published", "Charged in another currency", "No price yet".
- Tapping a row opens the details: **bottom sheet on iPhone** (28px top radius, grab handle, close button, "Done" button) and **side panel on laptop**. It holds everything the current route card shows: total, breakdown (real value + markup + fees + taxes = total), delivery time, every warning, tax lines ("May be added"), TCS, price label with date and source, "How this route works". Nothing from today's cards may be dropped. Esc and clicking outside close it; focus goes into it when it opens and back to the row when it closes.

### Check a receipt — reference 03
Title "Already paid? Check your receipt." Form as a grouped list (Paid from, Paid through, Total you paid fees included, Amount that arrived, Date you paid, Time optional), black "Check my receipt" button. Result card: big sentence "You paid **CA$271** more than the real rate." (amount in blue), percentage line, a two-part bar (real value black / markup blue), facts list, a grey box pointing to today's cheapest route, and the real rate source line. Laptop: form left, result right.

### Card or bank — reference 03 and 04
Title "Bank transfer or credit card?" Fields: school, amount, foreign-transaction fee (optional). Result: "A credit card adds **CA$600** to a CA$10,000 payment.", two bars (credit card vs bill payment from a Canadian bank "No card fee"), facts, school rule + source link. Cases where the school doesn't take cards or the fee is unknown keep today's wording.

### Full year — reference 04 and 08
Title "Your full-year money map". Fields as today. Result: "The exchange markup takes about **CA$X** of your year.", "With the best alternative it's CA$Y. You keep CA$Z.", a stacked bar by line (tuition black, GIC grey-blue, monthly money blue), facts list.

### Schools — reference 05 and 06
Title "Payment rules by school". Segmented Canada · 22 / United States · 48, a labelled search box, then the list. iPhone: grouped list rows with name, portal chips, one grey line "Bank bill payment accepted · Card: [rule]". Laptop: a table (School + province, Official portals as chips, Bank bill payment, Credit card, Direct wire, chevron). US rows show eCheck/ACH status instead of bill payment. **No school logos or badges.**

### Country guides
- In the results, in the grey "Sending from [country]" note, and on a page of their own (`#pay-from-nigeria`), at most 720px wide, with "How it works" as the current tab. 17px semibold headings, plain lists, a grey "Copy the questions" button, the orange scam note, then small grey sources.

### How it works — reference 07 and 09
Same text as today's "How this works", split into sections with 22px headings: The real rate (with a worked example box and the formula), Where the prices come from (label chip + explanation rows), What we add up, If you study in the United States, Watch out for "tuition discounts" (a soft orange warning box), Your privacy. Laptop adds a sticky "On this page" list on the left.

## 7. Motion

| What | Animation |
|---|---|
| Buttons and rows when pressed | `transform: scale(0.97)`, 160ms, `cubic-bezier(0.23,1,0.32,1)` |
| Cards on laptop hover | `perspective(900px) translateY(-4px) translateZ(14px) rotateX(1.5deg)` + deeper shadow, 200ms ease-out. Only with `@media (hover:hover) and (pointer:fine)`. Long lists (the schools table) stay flat; their rows nudge 4px right instead |
| Results appearing | rise 8px + fade, 250ms, 30ms apart per block |
| Segmented control thumb | slide, 250ms, `cubic-bezier(0.77,0,0.175,1)` |
| iPhone bottom sheet | `translateY(100%)` to 0, 500ms in / 400ms out, `cubic-bezier(0.32,0.72,0,1)` |
| Laptop side panel | `translateX(100%)` to 0, 400ms in / 300ms out, same curve |
| Globe | scroll-driven, see below |

- Never animate prices or counts (no counting up). Data people read stays still.
- `prefers-reduced-motion: reduce`: no movement anywhere; sheets and panels fade instead, cards only change shadow, the globe jumps straight to where the scroll is.
- Animate only `transform` and `opacity` (the hover shadow is the one exception). Never `transition: all`.

## 8. The globe

`globe.js` (repo root) and `data/land-dots.json` are ready to use. Plain canvas 2D, no WebGL, no library, about 37KB of dot data.

```js
import { mountGlobe, ORIGIN_POINTS, DESTINATIONS } from './globe.js';
const origins = listedCountries.map((c) => ORIGIN_POINTS[c.code]).filter(Boolean); // the countries the page lists today
mountGlobe({ canvas, track, origins, dest: DESTINATIONS.CAD });
```

- `track` is the element whose scrolling drives the animation (`ui/globe.js` works it out: always less than one screen of scrolling, and at least 320px on a laptop if the screen is tall enough). Going down, the globe eases after the scroll for about a second. Going back up it follows faster, so the lines rewind with the finger. Each line draws over 0.45 of the scroll, and the lines start up to 0.035 apart, or closer so that the last one finishes by the end (`arcTimes()`). On a phone it finishes at once when the white sheet covers it. As the person scrolls through it the globe turns from Asia to the Atlantic and an arc draws from every listed country to Toronto, with a counter "N of 22 countries" under the globe, or above it on a phone, where the sheet would cover it. The place name is drawn last, left of its dot with a white halo, and lines stop 11px before the dot.
- Use the countries from `listedCorridors()` so the globe always matches the country list. For "Studying in the United States", use `DESTINATIONS.USD` and the US country list.
- Load it after the page has loaded (dynamic `import()`), so it never slows down the first paint. The canvas has a fixed height (384px on iPhone, as tall as the form on laptop) so nothing jumps when it appears.
- Hide it from screen readers' reading order except for one `aria-label` on the canvas.
- Land outlines come from Natural Earth via the `world-atlas` package (public domain).
