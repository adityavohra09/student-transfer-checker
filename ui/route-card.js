// One result: what it costs, how long it takes and how it works.
import { escapeHtml, link } from '../html.js';
import { cad, day, home, percent, rate } from '../format.js';

const METHODS = { school: "Your school's option", app: 'Transfer app', bank: 'Bank' };
const STATUS = {
  risky: 'May arrive after your due date',
  late: 'Arrives after your due date',
  unknown: "Ask how long it takes, so you don't miss your due date",
};

function priceTag({ priceType, checked }) {
  if (priceType === 'live') return ['Live', 'live'];
  if (priceType === 'daily') return [`Price from ${day(checked)}`, 'plain'];
  return {
    yours: ['Your quote', 'plain'],
    published: ["Bank's published rate (indicative)", 'plain'],
    unknown: ['Price unknown', 'warn'],
    estimate: ['Estimate', 'plain'],
  }[priceType];
}

function tag([text, style]) {
  return `<span class="tag ${style}">${escapeHtml(text)}</span>`;
}

function saving({ savingCad, feeKnown, kind, roughSaving }) {
  if (kind === 'school' || savingCad === null) return '';
  if (Math.abs(savingCad) < 1) return "<p class=\"save same\">About the same as your school's option</p>";
  if (savingCad < 0) return `<p class="save more">${cad(Math.round(-savingCad))} more than your school's option</p>`;
  return `<p class="save">Save ${feeKnown ? (roughSaving ? 'about ' : '') : 'up to '}${cad(Math.round(savingCad))}<span> vs your school's option</span></p>`;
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
  if (route.priceType === 'published') return `Worked out from ${from}, checked ${day(route.checked)}. The bank can change it before you send.`;
  if (route.priceType === 'estimate') return `Estimate, based on ${from}, checked ${day(route.checked)}.`;
  const nearby = route.exact ? '' : ' Worked out from their prices for nearby amounts.';
  return `${from}, bank transfer price fetched ${day(route.checked)}.${nearby}`;
}

// The school's own service, when the person hasn't typed in a quote. We don't guess its price.
function unknownPrice() {
  return `<div class="card-price">
      <p class="total unknown">Price unknown</p>
      <p class="hint">Payment services don't publish their markup, so we can't estimate it.</p>
    </div>
    <p class="ask"><a href="#total" data-ask>Enter your school's quote to see your real savings.</a></p>`;
}

export function routeCard(route, currency) {
  const { mid, source: rateSource, date } = route.reference;
  const fee = route.feeKnown ? (route.fee === null ? 'Included in the total' : home(route.fee, currency)) : 'Not published, so not included';
  const facts = [
    ['Hidden markup and fees', route.markup === null ? 'Unknown' : `${percent(route.markup)} above mid-market`],
    ['Fee', route.total === null ? 'Unknown' : fee],
    ['School receives', cad(route.cad)],
    ['Time to reach the school', timing(route)],
  ];
  const warnings = [...route.warnings];
  if (route.suspicious) warnings.unshift('This price is far from the market rate. Check the amount, the currency and any missing zeros.');
  if (!route.feeKnown) warnings.push("The bank's own fee comes on top. Ask before you send.");
  if (STATUS[route.status]) warnings.unshift(STATUS[route.status]);
  const good = route.badges.map((badge) => [badge, badge === 'Cheapest' ? 'best' : 'good']);
  const daySource = route.daysSources.map((d) => link(d.source, d.sourceName)).join(', ');
  const id = `card-${route.key.replace(/\W+/g, '-')}`;

  return `<article class="card ${route.kind === 'school' ? 'own' : ''} ${route.badges.includes('Cheapest') ? 'cheapest' : ''}" aria-labelledby="${id}">
    <div class="card-head">
      <p class="method">${METHODS[route.method]}${route.kind === 'wire' ? ', direct to the school' : ''}</p>
      <h3 id="${id}">${escapeHtml(route.name)}</h3>
      <p class="tags">${[...good, priceTag(route)].map(tag).join('')}</p>
    </div>
    ${route.total === null ? unknownPrice() : `<div class="card-price">
      <p class="total"><span class="total-label">${route.feeKnown ? 'You pay in total' : 'You pay, before the bank’s fee'}</span> ${home(route.total, currency)}</p>
      ${saving(route)}
    </div>`}
    <dl class="card-facts">${facts.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
    ${warnings.length ? `<ul class="warnings">${warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>` : ''}
    <details>
      <summary>How this route works</summary>
      <ol>${route.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>
      ${route.note ? `<p>${escapeHtml(route.note)}</p>` : ''}
      ${daySource ? `<p class="hint">Delivery time from ${daySource}.</p>` : ''}
      <p class="hint">Mid-market rate used: 1 CAD = ${rate(route.mid)} ${currency}${route.mid === mid ? `, ${day(date)}, ${link(rateSource.url, rateSource.name)}` : `, ${day(route.checked)}, from the same quote`}.</p>
    </details>
    ${route.total === null ? '' : `<p class="source">${source(route)}</p>`}
  </article>`;
}
