// One result: what it costs, how long it takes and how it works.
import { escapeHtml, link } from '../html.js';
import { inSentence, optionLines, optionName } from '../portals.js';
import { day, home, money, percent, possessive, rate } from '../format.js';

const METHODS = { school: "Your school's portal", app: 'Transfer app', bank: 'Bank', exchange: 'Exchange house or forex service' };
export const STATUS = {
  risky: 'May arrive after your due date',
  late: 'Arrives after your due date',
  unknown: "Ask how long it takes, so you don't miss your due date",
};

export function priceTag({ priceType, checked, method }) {
  if (priceType === 'unknown') return ['Price unknown', 'warn'];
  if (priceType === 'live') return ['Live', 'live'];
  if (priceType === 'daily') return [`Price from ${day(checked)}`, 'plain'];
  const when = checked && day(checked); // a typed quote has no date
  return {
    yours: ['Your quote', 'plain'],
    checked: [`Checked by hand on ${when}`, 'plain'],
    measured: [`Estimate using the markup we measured on ${when}`, 'plain'],
    elsewhere: [`Estimate from ${when}`, 'plain'],
    published: [`${method === 'bank' ? "Bank's published" : 'Published'} rate (indicative)`, 'plain'],
    estimate: ['Estimate', 'plain'],
  }[priceType];
}

export const slug = (key) => key.replace(/\W+/g, '-');

export const kindOf = (route) => `${route.direct ? "Your school's official way to pay" : METHODS[route.method]}${route.kind === 'wire' ? ', direct to the school' : ''}`;

function tag([text, style]) {
  return `<span class="tag ${style}">${escapeHtml(text)}</span>`;
}

function saving({ savingCad, feeKnown, kind, roughSaving, estimateKey, dest, unconfirmed, uncertain }) {
  if (kind === 'school' || savingCad === null) return '';
  const why = estimateKey ? ` <a href="#results" data-note="note-${slug(estimateKey)}">(estimate)</a>` : '';
  if (!feeKnown && savingCad > -1) return ''; // its own fee could use up the saving
  if (Math.abs(savingCad) < 1) return `<p class="save same">About the same as your school's portal${why}</p>`;
  if (savingCad < 0) return `<p class="save more">${roughSaving ? 'About ' : ''}${money(Math.round(-savingCad), dest)} more than your school's portal${why}</p>`;
  const condition = [unconfirmed && 'it takes eCheck/ACH', uncertain && 'your bank can send it this way'].filter(Boolean).join(' and ');
  if (condition) return `<p class="save same">${roughSaving ? 'About ' : ''}${money(Math.round(savingCad), dest)} less than your school's portal${why}, if ${condition}</p>`;
  return `<p class="save">Save ${roughSaving ? 'about ' : ''}${money(Math.round(savingCad), dest)}<span> vs your school's portal${why}</span></p>`;
}

function timing({ days, arrival, kind }) {
  if (!arrival) return 'Not published';
  const latest = `by ${day(arrival.latest)}`;
  if (!days) return latest;
  const extra = kind === 'own-account' ? { min: 1, max: 3 } : { min: 0, max: 0 };
  return `${days.min + extra.min} to ${days.max + extra.max} business days, ${latest}`;
}

function source(route) {
  const from = route.source ? link(route.source, route.sourceName) : route.sourceName;
  if (route.priceType === 'yours') return `Based on ${from}.`;
  if (route.options) return `Today's real rate plus the ${percent(route.options[0].markup)} markup we saw when we checked ${escapeHtml(route.name)} by hand on ${day(route.checked)}, for ${money(route.options[0].cad, route.dest)}. The portal shows the exact price before you pay.`;
  if (route.priceType === 'published') return `Worked out from ${from}, checked ${day(route.checked)}. It can change before you send.`;
  if (route.priceType === 'estimate') return `Estimate, based on ${from}, checked ${day(route.checked)}.`;
  const nearby = route.exact ? '' : ' Worked out from their prices for nearby amounts.';
  // 'Live' is only for a price fetched today.
  const who = route.sourceName === route.name ? from : `${escapeHtml(route.name)} (${from})`;
  return `${route.priceType === 'live' ? 'Live ' : ''}${who} price for a bank transfer, fetched ${day(route.checked)}.${nearby}`;
}

// A school portal we have no usable price for. We don't guess it.
function unknownPrice({ name, everChecked }) {
  const portal = escapeHtml(name);
  return `<div class="card-price">
      <p class="total unknown">Price unknown</p>
      <p class="hint">${everChecked ? `We don't have a recent ${portal} price for this country.` : `${portal} prices aren't checked yet.`}</p>
    </div>
    <p class="ask"><a href="#total" data-ask>Enter your own quote to compare.</a></p>`;
}

// Every way to pay on this portal, cheapest first.
function portalOptions({ options, cad: amount, dest, costs }) {
  if (!options) return '';
  const rows = optionLines(options, amount, dest, costs.taxes.reduce((sum, tax) => sum + tax.share, 0)).map(({ name, extra, checked }) => {
    const when = checked ? `<span class="sub">Checked ${day(checked)}</span>` : '';
    return `<div><dt>${escapeHtml(name)}${when}</dt><dd>${escapeHtml(extra)}</dd></div>`;
  });
  return `<div class="breakdown"><h3>Ways to pay on this portal</h3><dl class="costs options">${rows.join('')}</dl></div>`;
}

const HIGH_MARKUP = 0.1;

// Only makes sense for a portal price we checked ourselves.
function portalNotes({ options }) {
  if (!options?.every((option) => option.markup > HIGH_MARKUP)) return '';
  return '<p class="estimate-note">Portals price at the market rate, which can be far from the official rate shown on rate sites.</p>';
}

// Says plainly when a price was checked at another school.
function estimateNote({ priceType, name, checkedAt, checked, key }) {
  if (priceType !== 'elsewhere') return '';
  return `<p class="estimate-note" id="note-${slug(key)}" tabindex="-1">Estimate: ${escapeHtml(name)} price checked at ${escapeHtml(checkedAt)} on ${day(checked)}. Your school's rate may differ.</p>`;
}

const range = ({ min, max, cad: fixed, usd }, dest) => {
  const text = (sign, counted) => ` We count ${money(counted, sign)}. It's usually ${money(min, sign)} to ${money(max, sign)}.`;
  if (fixed) return text(dest, fixed);
  return usd ? text('USD', usd) : '';
};

function costLine({ name, amount, sourceName, source: url, note }, currency, extra = '') {
  const from = url ? `<span class="sub">${escapeHtml(note ?? '')}${extra} ${link(url, sourceName)}</span>` : '';
  return `<div><dt>${escapeHtml(name)}${from}</dt><dd>${home(amount, currency)}</dd></div>`;
}

// Whole numbers only. A price can sit a hair under our real rate, which is not a negative cost.
function markupLine(name, amount, currency, raw) {
  const better = Math.round(raw) < 0 ? '<span class="sub">Slightly better than the real rate</span>' : '';
  return `<div><dt>${name}${better}</dt><dd>${home(amount, currency)}</dd></div>`;
}

// Rounding each line can leave the list a rupee or two away from its total. The markup takes the difference, or the
// biggest fee if there is no markup. A real gap (a price under the real rate) is left alone: the card explains it.
function wholeLines({ markup, fees, taxes }, value, total) {
  const round = (lines) => lines.map((line) => ({ ...line, amount: Math.round(line.amount) }));
  const whole = { markup: Math.max(Math.round(markup), 0), fees: fees && round(fees), taxes: round(taxes) };
  const all = [...(whole.fees ?? []), ...whole.taxes];
  const gap = Math.round(total) - all.reduce((sum, line) => sum + line.amount, Math.round(value) + whole.markup);
  if (Math.abs(gap) > all.length + 2) return whole;
  const biggest = [...(whole.fees ?? [])].sort((a, b) => b.amount - a.amount)[0];
  if (whole.markup + gap > 0 && whole.markup) whole.markup += gap;
  else if (biggest?.amount + gap > 0) biggest.amount += gap;
  return whole;
}

// The value at the real rate + markup + fees + taxes = what you pay.
function breakdown(route, currency) {
  const { markup, fees, taxes } = wholeLines(route.costs, route.cad * route.mid, route.total);
  const missing = route.feeKnown ? '' : `<div class="missing"><dt>${route.chargedIn ? `Your bank's cost of buying ${route.chargedIn}` : escapeHtml(`${possessive(route.name)} sending fee`)}</dt><dd>${route.chargedIn ? 'Not included' : 'Not published'}</dd></div>`;
  const lines = [
    costLine({ name: `${money(route.cad, route.dest)} at the real rate`, amount: route.cad * route.mid }, currency),
    markupLine(!route.costs.feeInside ? 'Exchange-rate markup' : route.bankQuote ? "Exchange-rate markup and your bank's fee" : 'Exchange-rate markup and fees', markup, currency, route.costs.markup),
    ...(fees ?? []).map((line) => costLine({ ...line, note: line.cad || line.usd ? '' : undefined }, currency, range(line, route.dest))),
    missing,
    ...taxes.map((line) => costLine(line, currency)),
    `<div class="sum"><dt>${route.feeKnown ? 'Total' : 'Total so far'}<span class="sub">${percent(Math.max(route.markup, 0))} over the real rate</span></dt><dd>${home(route.total, currency)}</dd></div>`,
  ];
  const { upfront } = route;
  const later = upfront?.amount > 0 && route.priceType !== 'yours'
    ? `<p class="upfront"><strong>Also collected: ${home(upfront.amount, currency)} ${escapeHtml(upfront.name)}.</strong> Not part of the total. ${escapeHtml(upfront.note)} ${link(upfront.source, upfront.sourceName)}</p>`
    : '';
  const maybe = route.maybeTaxes.map((tax) => `<p class="upfront"><strong>May be added: about ${home(tax.amount, currency)} ${escapeHtml(tax.name)}.</strong> ${escapeHtml(tax.whyApart)} ${escapeHtml(tax.note)} ${link(tax.source, tax.sourceName)}</p>`);
  return `<div class="breakdown"><h3>Where the money goes</h3><dl class="costs">${lines.join('')}</dl>${maybe.join('')}${later}</div>`;
}

// Says that the school takes this payment, so no route looks better accepted than it is. Where a US school
// hasn't confirmed eCheck/ACH, the warning says so instead.
function accepted({ official, kind, dest, unconfirmed, school }) {
  if (official) return `<p class="accepted">${link(school.source, `One of ${school.name}'s official ways to pay`)}</p>`;
  if (kind !== 'own-account' || unconfirmed) return '';
  const way = dest === 'USD' ? 'eCheck/ACH from a US bank account' : 'online banking bill payment';
  return `<p class="accepted">${escapeHtml(school.name)} accepts ${way}. ${link(school.source, 'See its payment page')}</p>`;
}

export function routeCard(route, currency) {
  const { mid, source: rateSource, date } = route.reference;
  const facts = [['School receives', money(route.cad, route.dest)], ['Time to reach the school', timing(route)]];
  const warnings = [...route.warnings];
  if (route.suspicious) warnings.unshift('This price is far from the real rate. Check the amount, the currency and any missing zeros.');
  if (route.chargedIn) warnings.push(`Charged in ${route.chargedIn}. What your bank charges to buy ${route.chargedIn} comes on top.`);
  else if (!route.feeKnown) warnings.push(`${route.name} adds its own fee on top. Ask for it before you send.`);
  if (STATUS[route.status]) warnings.unshift(STATUS[route.status]);
  const good = route.badges.map((badge) => [badge, badge === 'Cheapest' ? 'best' : 'good']);
  const daySource = route.daysSources.map((d) => link(d.source, d.sourceName)).join(', ');
  const elsewhere = route.daysSources.some((d) => d.school && d.school !== route.school.id);
  const id = `card-${slug(route.key)}`;
  const known = route.total !== null;

  return `<article class="card ${route.kind === 'school' ? 'own' : ''} ${route.badges.includes('Cheapest') ? 'cheapest' : ''}" aria-labelledby="${id}">
    <div class="card-head">
      <p class="method">${kindOf(route)}</p>
      <h2 id="${id}">${escapeHtml(route.name)}</h2>
    </div>
    ${accepted(route)}
    <p class="tags">${[...good, priceTag(route)].map(tag).join('')}</p>
    ${known ? `<div class="card-price">
      <p class="total"><span class="total-label">${route.feeKnown ? 'You pay in total' : route.chargedIn ? `You pay, before the cost of buying ${route.chargedIn}` : `You pay, plus ${escapeHtml(possessive(route.name))} fee`}</span> ${home(route.total, currency)}</p>
      ${route.options ? `<p class="hint">${route.chargedIn ? 'Paying by' : 'Using its cheapest way to pay'}: ${escapeHtml(inSentence(optionName(route.options[0])))}</p>` : ''}
      ${saving(route)}
    </div>
    ${route.why ? `<p class="why"><strong>${route.why.startsWith('Same') ? 'Tied:' : "Why it's cheaper:"}</strong> ${escapeHtml(route.why)}</p>` : ''}
    ${breakdown(route, currency)}
    ${portalOptions(route)}` : unknownPrice(route)}
    ${estimateNote(route)}
    ${portalNotes(route)}
    <dl class="card-facts">${facts.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
    ${warnings.length ? `<ul class="warnings">${warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>` : ''}
    <details>
      <summary>How this route works</summary>
      <ol>${route.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>
      ${route.note ? `<p>${escapeHtml(route.note)}${route.noteSource ? ` ${link(route.noteSource.source, route.noteSource.sourceName)}, checked ${day(route.noteSource.checked)}.` : ''}</p>` : ''}
      ${daySource ? `<p class="hint">Delivery time from ${daySource}.${elsewhere ? " Your school's may differ." : ''}</p>` : ''}
      <p class="hint">Real rate used: 1 ${route.dest} = ${rate(route.mid)} ${currency} on ${route.mid === mid ? `${day(date)}. Source: ${link(rateSource.url, rateSource.name)}` : `${day(route.checked)}, from the same quote`}.</p>
    </details>
    ${known ? `<p class="source">${source(route)}</p>` : ''}
  </article>`;
}
