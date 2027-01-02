// One route in the list, in two short lines. Pressing it opens the details, which hold the full wording of everything here.
import { escapeHtml } from '../html.js';
import { home, money, shortDay } from '../format.js';
import { todayIso } from '../dates.js';
import { extraCost } from '../strip.js';
import { STATUS } from './route-card.js';

const KINDS = { school: 'Portal', app: 'Transfer app', bank: 'Bank', exchange: 'Exchange' };

// Where the price comes from, in a word or a date. An estimate always says so.
function priceNote({ priceType, checked }, today) {
  return { unknown: '', live: 'Live', yours: 'Your quote', measured: 'Estimate', elsewhere: 'Estimate', estimate: 'Estimate' }[priceType] ?? shortDay(checked, today);
}

// The warnings that change whether a route is worth opening. The details hold all of them in full.
function flags(route) {
  return [
    route.suspicious && 'Far from the market rate. Check the numbers',
    STATUS[route.status],
    route.unconfirmed && 'If your school takes eCheck/ACH',
    route.chargedIn && route.total !== null && `Before the cost of buying ${route.chargedIn}`,
    route.uncertain && 'May not be allowed. Read the warning first',
  ].filter(Boolean);
}

function figures(route, currency) {
  if (route.total === null) return ['Price unknown', 'Add your own quote'];
  // The heading above these rows says it too.
  const before = route.feeKnown || route.chargedIn ? '' : '<span class="visually-hidden"> before its own fee</span>';
  return [`+${money(Math.round(extraCost(route)), route.dest)}`, `${home(route.total, currency)}${before}`];
}

const SCHOOL = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18M5 21V10m14 11V10M2 10l10-6 10 6zM10 21v-5h4v5"/></svg>';

// role is 'best' for the cheapest route, and 'portal' or 'official' for the school's own portals, as on the strip.
export function routeRow(route, currency, role = '', today = todayIso()) {
  const [extra, pay] = figures(route, currency);
  const facts = [route.direct || route.kind === 'wire' ? 'Wire' : KINDS[route.method], priceNote(route, today), route.arrival && `by ${shortDay(route.arrival.latest, today)}`];
  return `<button type="button" class="row press" data-key="${escapeHtml(route.key)}" aria-haspopup="dialog">
    <i class="${role}" aria-hidden="true"></i>
    <span class="${role}"><b>${escapeHtml(route.name)}</b>${route.official ? ` <span class="badge">${SCHOOL}Official</span>` : ''}<span class="sub">${facts.filter(Boolean).map(escapeHtml).join(' · ')}</span>${flags(route).map((text) => `<span class="flag">${escapeHtml(text)}</span>`).join('')}</span>
    <span class="figures"><span class="extra">${extra}</span><span class="pay">${pay}</span></span>
    <svg class="icon" viewBox="0 0 9 15" aria-hidden="true"><path d="m1.5 1.5 6 6-6 6"/></svg>
  </button>`;
}
