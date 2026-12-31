// Builds the search results: every way to get the money to the school, with its price and timing.
import { rateOn } from './rates.js';
import { cad as cadText } from './format.js';
import { looksWrong, markup } from './math.js';
import { daysBetween } from './dates.js';
import { arrivalWindow, businessDaysBetween, deadlineStatus } from './deadline.js';
import { findCorridor } from './corridors.js';

const MAX_PRICE_AGE = 30;

// Turns a quoted rate and fee into a total. People type rates both ways round
// (65 INR per CAD, or 0.0154 CAD per INR), so use whichever is closer to the market.
export function schoolTotal({ rate, fee }, cad, mid) {
  const distance = (value) => Math.abs(Math.log(value / mid));
  const homePerCad = distance(1 / rate) < distance(rate) ? 1 / rate : rate;
  return cad * homePerCad + fee;
}

// Draws a straight line between the two daily prices closest to the amount.
export function priceAt(points, cad) {
  const sorted = [...points].sort((a, b) => a.cad - b.cad);
  const exact = sorted.find((p) => p.cad === cad);
  if (exact) return { total: exact.total, fee: exact.fee, exact: true };
  if (sorted.length === 1) {
    const [only] = sorted;
    return { total: (only.total * cad) / only.cad, fee: (only.fee * cad) / only.cad, exact: false };
  }
  const above = sorted.findIndex((p) => p.cad > cad);
  const end = above === -1 ? sorted.length - 1 : Math.max(above, 1);
  const [low, high] = [sorted[end - 1], sorted[end]];
  const along = (cad - low.cad) / (high.cad - low.cad);
  const between = (key) => low[key] + (high[key] - low[key]) * along;
  return { total: between('total'), fee: Math.max(between('fee'), 0), exact: false };
}

function feeFor(fee, amount) {
  const share = Math.min(Math.max(amount * fee.percent, fee.min ?? 0), fee.max ?? Infinity);
  return fee.fixed + share;
}

function schoolRoute({ school, cad, quote, providers }, reference) {
  const channels = school.officialChannels;
  const known = channels.map((name) => providers.typicalDays[name]).filter(Boolean);
  const days = known.length === channels.length
    ? { min: Math.min(...known.map((d) => d.min)), max: Math.max(...known.map((d) => d.max)) }
    : null;
  const route = {
    kind: 'school', method: 'school', name: channels.join(' or '), days, daysSources: known,
    feeKnown: true, mid: reference.mid,
  };
  if (!quote) {
    const { value, sourceName, source, checked } = providers.school;
    return { ...route, total: cad * reference.mid * (1 + value), fee: null, priceType: 'estimate', sourceName, source, checked };
  }
  return { ...route, total: quote.total, fee: quote.fee, priceType: 'yours', sourceName: 'the quote you typed in' };
}

function livePrices({ corridor, cad, live, today }) {
  return Object.entries(live[corridor] ?? {}).flatMap(([name, entry]) => {
    const points = entry.points.filter((p) => daysBetween(p.date, today) <= MAX_PRICE_AGE);
    if (!points.length) return [];
    const { total, fee, exact } = priceAt(points, cad);
    const { date, delivery, mid } = points[0];
    const wait = delivery && businessDaysBetween(date, delivery);
    return [{
      name, method: entry.type, total, fee, feeKnown: true, mid, exact,
      priceType: daysBetween(date, today) <= 0 ? 'live' : 'daily',
      sourceName: entry.sourceName, source: entry.source, checked: date,
      days: delivery ? { min: wait, max: wait } : null, daysSources: [],
    }];
  });
}

function estimatedPrices({ corridor, cad, providers }, reference) {
  return providers.providers.filter((p) => p.currency === corridor).map((p) => {
    const exchanged = cad * reference.mid * (1 + p.markup.value);
    const fee = p.fee ? feeFor(p.fee, exchanged) : null;
    const days = p.type === 'bank' ? providers.typicalDays.bank : null;
    return {
      name: p.name, method: p.type, total: exchanged + (fee ?? 0), fee, feeKnown: Boolean(p.fee), mid: reference.mid,
      priceType: 'estimate', sourceName: p.markup.sourceName, source: p.markup.source, checked: p.markup.checked,
      note: [p.markup.note, p.fee?.note].filter(Boolean).join(' '),
      days: days && { min: days.min, max: days.max }, daysSources: days ? [days] : [],
    };
  });
}

function foundPrices({ corridor, cad, extras = [], today }, reference) {
  return extras.filter((e) => e.currency === corridor && e.cad === cad).map((e) => ({
    id: e.id, name: e.name, method: 'app', total: e.total, fee: null, feeKnown: true, mid: reference.mid,
    priceType: 'yours', sourceName: 'the price you typed in', checked: today, days: null, daysSources: [],
  }));
}

function steps(route, school) {
  if (route.kind === 'school') {
    return [`Start the payment from ${school.name}'s payment page.`, `Pay ${route.name} in your own currency.`, 'They convert it and pay the school for you.'];
  }
  if (route.kind === 'wire') {
    return [`Ask ${route.name} for a wire in Canadian dollars to the school's account.`, 'Put your student number in the message, as the school asks.'];
  }
  return [`Send the money with ${route.name} to your own Canadian bank account.`, `When it lands, add ${school.name} as a bill payee in your Canadian bank's app.`, 'Pay the bill. The school gets it in 1 to 3 business days.'];
}

// search: { school, corridor, cad, quote: { total, fee } or null, extras, rates, providers, live, today, dueDate }
export function findRoutes(search) {
  const { school, corridor, cad, rates, today, dueDate } = search;
  const reference = rateOn(rates, corridor, today);
  if (!reference) return [];

  const newest = new Map(); // a price the person found beats a daily price, which beats an estimate
  for (const price of [...estimatedPrices(search, reference), ...livePrices(search), ...foundPrices(search, reference)]) {
    newest.set(price.name, price);
  }
  const others = [...newest.values()];
  const routes = [schoolRoute(search, reference)];
  if (school.acceptsCanadianBillPayment) routes.push(...others.map((price) => ({ ...price, kind: 'own-account' })));
  if (school.wireAccepted) routes.push(...others.filter((p) => p.method === 'bank').map((price) => ({ ...price, kind: 'wire' })));

  const { rule, ownAccountWarning } = findCorridor(corridor);
  const complete = routes.map((route) => {
    const share = markup(route.total, cad, route.mid);
    const arrival = arrivalWindow(route, today, school.allowDays);
    const uncertain = route.kind === 'own-account' && Boolean(ownAccountWarning);
    return {
      ...route,
      key: `${route.kind}-${route.name}`,
      cad, reference, arrival, uncertain,
      markup: share,
      suspicious: looksWrong(share),
      status: dueDate ? deadlineStatus(arrival, dueDate) : null,
      warnings: [...(uncertain ? [ownAccountWarning] : []), ...(rule ? [rule.short] : [])],
      steps: steps(route, school),
    };
  });
  return sortRoutes(addBadges(complete), 'price');
}

const canWin = (route) => route.feeKnown && !route.suspicious && !route.uncertain;

function addBadges(routes) {
  const own = routes.find((r) => r.kind === 'school');
  const priced = routes.filter(canWin);
  const lowest = priced.length > 1 ? Math.min(...priced.map((r) => r.total)) : null;
  const timed = routes.filter((r) => r.arrival && !r.uncertain);
  const soonest = timed.length > 1 ? timed.map((r) => r.arrival.latest).sort()[0] : null;
  return routes.map((route) => {
    const comparable = route !== own && !own.suspicious && !route.suspicious;
    const badges = [];
    if (canWin(route) && route.total === lowest) badges.push('Cheapest');
    if (timed.includes(route) && route.arrival.latest === soonest) badges.push('Fastest');
    if (route.status === 'in time') badges.push('Arrives in time');
    return {
      ...route, badges,
      savingCad: comparable ? (own.total - route.total) / own.mid : null,
      roughSaving: own.priceType === 'estimate' || route.priceType === 'estimate',
    };
  });
}

export function sortRoutes(routes, by) {
  const price = (r) => (r.suspicious ? Infinity : r.total);
  const arrives = (r) => r.arrival?.latest ?? '9999';
  const compare = (a, b) => (a === b ? 0 : a < b ? -1 : 1);
  const order = ['school', 'app', 'bank'];
  const orders = {
    price: (a, b) => compare(price(a), price(b)),
    speed: (a, b) => compare(arrives(a), arrives(b)) || compare(price(a), price(b)),
    method: (a, b) => order.indexOf(a.method) - order.indexOf(b.method) || compare(price(a), price(b)),
  };
  return [...routes].sort(orders[by]);
}

export function filterRoutes(routes, { method = 'all', inTime = false }) {
  return routes.filter((r) => (method === 'all' || r.method === method) && (!inTime || r.status === 'in time'));
}

// How much the best complete, allowed alternative saves over the school option, in CAD. Null if none does.
export function bestSaving(routes) {
  const savings = routes.filter((r) => canWin(r) && r.savingCad > 0).map((r) => r.savingCad);
  return savings.length ? Math.max(...savings) : null;
}

export function headline(routes) {
  const own = routes.find((r) => r.kind === 'school');
  if (own.suspicious) return "Check the numbers in your school's quote";
  const saving = bestSaving(routes);
  if (saving) {
    const best = routes.find((r) => r.savingCad === saving);
    return `Save ${best.roughSaving ? 'about ' : ''}${cadText(Math.round(saving))} with ${best.name}`;
  }
  if (routes.length === 1) return "We only have a price for your school's option";
  const maybe = routes.find((r) => !r.feeKnown && !r.uncertain && r.savingCad > 0);
  if (maybe) return `${maybe.name} may be cheaper, depending on its fee`;
  return `We found nothing cheaper than ${own.priceType === 'yours' ? "your school's quote" : 'our estimate for your school'}`;
}
