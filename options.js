// Turns quotes into comparable options for one currency and amount.
import { trueCost, looksWrong } from './math.js';
import { rateOn } from './rates.js';
import { daysBetween } from './dates.js';

const OLD_AFTER_DAYS = 14;

export function buildOption(quote, { cad, rates, today }) {
  const scale = cad / quote.cad;
  const total = quote.total * scale;
  const fee = quote.fee === null ? null : quote.fee * scale;
  const reference = rateOn(rates, quote.currency, quote.date);
  const cost = reference && trueCost({ total, cad, mid: reference.mid, fee });
  return {
    ...quote,
    total,
    fee,
    cadDelivered: cad,
    quotedCad: quote.cad,
    estimated: scale !== 1,
    reference,
    cost,
    old: daysBetween(quote.date, today) > OLD_AFTER_DAYS,
    suspicious: Boolean(cost) && looksWrong(cost.markup),
  };
}

// Our own collected quotes: the newest day per provider, then the closest amount.
export function pickReferenceQuotes(quotes, corridor, cad) {
  const best = new Map();
  for (const quote of quotes.filter((q) => q.currency === corridor)) {
    const current = best.get(quote.provider);
    const closer = current && Math.abs(quote.cad - cad) < Math.abs(current.cad - cad);
    if (!current || quote.date > current.date || (quote.date === current.date && closer)) {
      best.set(quote.provider, quote);
    }
  }
  return [...best.values()];
}

export function compareOptions({ corridor, cad, userQuotes, referenceQuotes, rates, today, appRouteUncertain = false }) {
  const mine = userQuotes.filter((q) => q.currency === corridor);
  const typed = new Set(mine.map((q) => q.provider));
  const ours = pickReferenceQuotes(referenceQuotes, corridor, cad).filter((q) => !typed.has(q.provider));
  const options = [
    ...mine.map((q) => ({ ...q, isUserQuote: true })),
    ...ours.map((q) => ({ ...q, isUserQuote: false })),
  ].map((quote) => ({
    ...buildOption(quote, { cad, rates, today }),
    uncertain: appRouteUncertain && quote.kind === 'alternative',
  }));

  const best = cheapestOf(options);
  const comparable = options.filter(trusted).length > 1;
  return options.map((option) => ({ ...option, cheapest: comparable && option === best }));
}

// Only prices we can stand behind: no likely typos, old prices, or routes that may not be allowed.
function trusted(option) {
  return Boolean(option.cost) && !option.suspicious && !option.old && !option.uncertain;
}

function cheapestOf(options) {
  return options.filter(trusted).sort((a, b) => a.cost.extraCad - b.cost.extraCad)[0];
}

export function sortOptions(options, by) {
  const cost = (option) => (option.cost && !option.suspicious ? option.cost.extraCad : Infinity);
  const speed = (option) => option.days?.max ?? Infinity;
  const compare = (a, b) => (a === b ? 0 : a - b);
  const orders = {
    cost: (a, b) => compare(cost(a), cost(b)),
    speed: (a, b) => compare(speed(a), speed(b)) || compare(cost(a), cost(b)),
    method: (a, b) => b.kind.localeCompare(a.kind) || a.provider.localeCompare(b.provider),
  };
  return [...options].sort(orders[by]);
}

// How much less the best alternative costs than the school's quote, in CAD. Null if it doesn't.
export function possibleSaving(options) {
  const school = cheapestOf(options.filter((option) => option.kind === 'school'));
  const other = cheapestOf(options.filter((option) => option.kind === 'alternative'));
  const saving = school && other ? school.cost.extraCad - other.cost.extraCad : 0;
  return saving > 0 ? saving : null;
}
