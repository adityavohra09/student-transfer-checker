// One line in the list of routes. Pressing it opens the full details.
import { escapeHtml } from '../html.js';
import { day, home, money } from '../format.js';
import { extraCost } from '../strip.js';
import { kindOf, priceTag, STATUS } from './route-card.js';

// The warnings that change whether a route is worth opening. The details hold all of them in full.
function flags(route) {
  return [
    route.suspicious && 'Far from the market rate. Check the numbers',
    STATUS[route.status],
    route.unconfirmed && 'If your school takes eCheck/ACH',
    route.uncertain && 'May not be allowed. Read the warning first',
  ].filter(Boolean);
}

function figures(route, currency) {
  if (route.total === null) return ['Price unknown', 'Add your own quote'];
  const before = route.chargedIn ? ` before buying ${route.chargedIn}` : ' before its own fee';
  return [`+${money(Math.round(extraCost(route)), route.dest)}`, `${home(route.total, currency)}${route.feeKnown ? '' : before}`];
}

// role is 'best' for the cheapest route and 'portal' for the school's cheapest portal, as on the strip.
export function routeRow(route, currency, role = '') {
  const [extra, pay] = figures(route, currency);
  const facts = [kindOf(route), priceTag(route)[0], route.arrival && `by ${day(route.arrival.latest)}`];
  return `<button type="button" class="row press" data-key="${escapeHtml(route.key)}" aria-haspopup="dialog">
    <i class="${role}" aria-hidden="true"></i>
    <span class="${role}"><b>${escapeHtml(route.name)}</b><span class="sub">${facts.filter(Boolean).map(escapeHtml).join(' · ')}</span>${flags(route).map((text) => `<span class="flag">${escapeHtml(text)}</span>`).join('')}</span>
    <span class="figures"><span class="extra">${extra}</span><span class="pay">${pay}</span></span>
    <svg class="icon" viewBox="0 0 9 15" aria-hidden="true"><path d="m1.5 1.5 6 6-6 6"/></svg>
  </button>`;
}
