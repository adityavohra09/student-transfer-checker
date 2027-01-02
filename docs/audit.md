# Site audit, January 2, 2027

Every page was opened at 375, 390, 768, 1024, 1280 and 1440px wide, in every state: empty, result, error, no price, school link, unknown school, US school. A ticked box is fixed and checked again. P1 to P13 are the problems listed in the brief.

## Frontend: layout and spacing

- [x] **P1 Wordmark gap.** Header. The gap after the "r" is too wide. Fix: 0.045em becomes 0.02em.
- [x] **P2 Globe label under the lines.** Home. Arcs cross "Toronto" and pile up on the dot. Fix: label last, left of the dot, with a white halo; arcs stop short of the dot. Same for "New York".
- [x] **P3 Blank space on the home page.** Facts are 300 to 360px tall each, and the globe sits high and small on a laptop. Fix: no fixed heights, globe level with the form card, facts in one row on a laptop, animation done in under one screen of scrolling.
- [x] **P4 No spacing scale.** Everywhere. Fix: 4, 8, 12, 16, 24, 32, 48, 64. A test checks it.
- [ ] **P5 Empty right half.** Receipt, Card or bank, Full year on a laptop. Fix: a grey "What you'll see" panel.
- [ ] **P6 Fields look blank.** All forms. Fix: example amounts in the right currency, and the whole row is pressable.
- [x] **P7 Three-line route subtitles.** Results. Fix: one short line, with the full wording in the details.
- [x] **P8 Cramped filter.** Results below 480px. Fix: chips that scroll sideways.
- [x] **P10 Left column ends early.** Results on a laptop. Fix: summary and strip stay in view.
- [x] **P11 Crowded form card.** Home. Fix: "Why isn't my country listed?" opens the long note; common amounts line up with the rows.
- [x] **P12 School's payment rules at the very bottom.** School links and results. Fix: under the form, and at the top of the results.
- [x] **P13 Details: page behind scrolls.** Also, the close button covers text when the sheet is scrolled. Fix: lock the page; keep the route's name and the close button in a bar at the top.
- [ ] **Receipt result unreadable at 768px.** The facts are squeezed into 224px and "Hidden cost" is printed over its amount. Fix: two equal columns at that width.
- [ ] **School table overlaps at 1024px.** Portal names run into "Accepted". Fix: wider portal column.
- [x] **Header not lined up with the page at 1440px.** The wordmark starts 130px left of the content. Fix: same side edges.
- [x] **Option count drops to its own line at 375px.** Results. Fix: next to the heading.
- [ ] **Labels wrap to three lines.** Full year and Card or bank on a phone: the label only gets half the row. Fix: give it the room.
- [ ] **"Choose count..." is cut off.** Receipt at 375px. Same fix.

- [x] **Results squeezed into two columns at 768px.** The saving and every row wrapped. Fix: one column until 1000px.

## Frontend: type and colour

- [x] **24 different text sizes.** Everywhere. Fix: one scale, checked by a test.
- [x] **Single words left on a last line.** Paragraphs. Fix: `text-wrap: pretty`, with `balance` on headings.

## Frontend: interaction, motion and accessibility

- [ ] **The page jumps when a link opens.** #laurier moves by 0.73 and #schools by 0.38 (good is under 0.1), which takes Lighthouse performance down to 77 and 82. Fix: show the page once the data is in place.
- [x] **No main heading on most pages.** axe, 22 of 34 states: every tab starts at heading level 2. Fix: one level 1 heading on every page.
- [x] **Controls under 44px.** "Sort" (32px) and the "On this page" links (36px). Fix: 44px.
- [x] **The globe redraws on every scroll after it has finished.** Fix: skip it when nothing moved.
- [ ] **Canada-only tools don't say so** when you study in the US. Receipt and Full year. Fix: say it in the panel.

## Frontend: sharing

- [ ] **Every tab has the same title.** Fix: each tab has its own.
- [ ] **No canonical link, share picture or home-screen icon.** Fix: add all three.

## Backend and data

- [x] **P9 Indian rupees grouped the Western way.** "INR 656,350" is now "INR 6,56,350". Nepal and Bangladesh also group in lakhs, so they changed too. The other 19 currencies did not.
- [x] **The India note was wrong.** It said "We also add the 18% GST", but no total includes it: every route shows it as "May be added". The note now says so. No price changed.
- [x] **The breakdown could miss its total by a rupee.** Wise's lines added up to INR 6,56,351 under a total of INR 6,56,350, because each line was rounded by itself. The markup or fee line now takes the difference. Totals did not change.
