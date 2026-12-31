# Plan: anonymous quote sharing (not built, waiting for approval)

**What a visitor does.** After a search with their own quote, an unticked checkbox offers "Share this quote anonymously to improve the estimates". Nothing is sent unless they tick it and press Share.

**What is sent.** School, payment channel, country, CAD amount, total in home currency, and date. No names, student IDs, emails, bank details or free text.

**Where it goes.** A Google Form that you own, which writes to a Google Sheet. The form must not collect email addresses. Its answers stay private; only a second tab, holding the six columns above, is published as CSV.

**What the daily Action does.**
1. Reads the published CSV.
2. Drops junk: unknown schools, channels or currencies, future dates, dates we have no rate for, amounts outside CA$100 to CA$100,000, and markups below 0% or above 15%.
3. Uses the last 90 days. With at least 5 left for a channel and country, saves the median markup, the count and the newest date to `data/shared.json`.
4. The school estimate then uses that median, labelled "Estimate, based on N shared quotes", in place of the 3% assumption.

**Risks.** Anyone can send fake quotes. The median and the junk filter limit the damage but can't stop a determined person. Someone sharing a rare school and country could stand out, so only medians are ever shown.

**What only you can do.** Create the form and sheet, publish the CSV tab, and give me both links. Neither link is a secret.
