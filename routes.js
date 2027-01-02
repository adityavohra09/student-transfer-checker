// Builds the search results: every way to get the money to the school, with its price and timing.
import { rateOn } from './rates.js';
import { midSentence, money, percent, possessive } from './format.js';
import { looksWrong, markup } from './math.js';
import { hasPortalPrice, portalPrice } from './portals.js';
import { priceTransfer, taxLines, upfrontTax, wireExtras } from './costs.js';
import { daysBetween } from './dates.js';
import { arrivalWindow, businessDaysBetween, deadlineStatus } from './deadline.js';
import { CORRIDORS, findCorridor } from './corridors.js';
import { DESTINATIONS, forDestination } from './destinations.js';

const MAX_PRICE_AGE = 30;
const sumOf = (lines) => lines.reduce((all, line) => all + line.amount, 0);
const CHECK_ACH = 'Check that your school accepts eCheck/ACH from a US bank account before using this route.';
const NO_PORTALS = { quotes: [], notOffered: [] };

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

// One card per official portal, or a single card for the person's own quote.
function schoolRoutes({ school, schools = [], corridor, cad, quote, providers, portals = NO_PORTALS, today }, reference) {
  const card = (names) => {
    const known = names.map((name) => school.portalDays?.[name] ?? providers.typicalDays[name]).filter(Boolean);
    const days = known.length === names.length
      ? { min: Math.min(...known.map((d) => d.min)), max: Math.max(...known.map((d) => d.max)) }
      : null;
    return { kind: 'school', method: 'school', direct: !school.officialChannels.length, official: school.officialChannels.length > 0, name: names.join(' or '), days, daysSources: known, feeKnown: true, mid: reference.mid };
  };
  const channels = school.officialChannels.length ? school.officialChannels : [school.directWire]; // one US school only takes wires
  if (quote) return [{ ...card(channels), total: quote.total, fee: quote.fee, priceType: 'yours', sourceName: 'the quote you typed in' }];

  return channels.flatMap((portal) => {
    const price = portalPrice({ schoolId: school.id, portal, country: corridor, portals, today });
    if (price.status === 'not offered') return [];
    // Payment services don't publish a price or a range, so we don't guess one.
    if (price.status === 'unknown') return [{ ...card([portal]), total: null, fee: null, priceType: 'unknown', everChecked: price.everChecked }];
    const [cheapest] = price.options;
    const checkedAt = schools.find((s) => s.id === price.checkedAt);
    const abroad = cheapest.currency !== corridor;
    return [{
      ...card([portal]),
      total: cad * reference.mid * (1 + cheapest.markup), fee: null,
      feeKnown: !abroad, chargedIn: abroad ? cheapest.currency : null,
      priceType: price.priceType, checked: cheapest.date, options: price.options,
      checkedAt: price.checkedAt && (checkedAt?.shortName ?? checkedAt?.name ?? price.checkedAt),
    }];
  });
}

// Only show a provider once we've confirmed that people living in the country can send with it.
const usable = (provider) => provider?.availableToResidents?.value === true;

const otherPrices = ({ providers, live }, code, today) => [
  ...livePrices({ corridor: code, cad: 10000, live, providers, today }),
  ...providers.providers.filter((p) => p.currency === code && usable(p)).map((p) => ({ name: p.name, feeKnown: Boolean(p.fee) })),
];

// The countries we can show: a portal price from the last 60 days, or at least two full prices for other routes.
// Runs on the current data, so a country comes and goes by itself.
export function listedCorridors({ providers, live, portals, dest = 'CAD' }, today) {
  return CORRIDORS.filter(({ code }) => {
    if (code === dest) return false;
    const full = otherPrices({ providers, live }, code, today).filter((price) => price.feeKnown);
    return new Set(full.map((price) => price.name)).size >= 2 || hasPortalPrice(portals, code, today);
  });
}

// What to say about a country that is only listed because of its portal prices. Empty for every other country.
export function portalsOnlyNote(data, { code, country }, today) {
  const others = otherPrices(data, code, today);
  if (others.some((price) => price.feeKnown)) return '';
  return others.length
    ? `We have no complete price for other routes from ${country} yet, because the banks below don't publish their full fee.`
    : `We haven't priced other routes from ${country} yet.`;
}

function livePrices({ corridor, cad, live, providers, today }) {
  return Object.entries(live[corridor] ?? {}).flatMap(([name, entry]) => {
    if (!usable(providers.liveProviders.find((p) => p.currency === corridor && p.name === name))) return [];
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

// What the school itself adds for taking a wire.
const schoolCharge = (school, kind) => (kind === 'wire' && school.wireFee ? { name: `${school.name}'s charge for a wire`, ...school.wireFee } : null);

// The quote the person's own bank gave them: one more row, next to all the others. The bank pays the school
// directly if the school takes wires, or else the person's own account abroad.
function bankRoute({ school, cad, bankQuote, rates, providers, today }, { mid }) {
  const kind = school.wireAccepted || school.directWire ? 'wire' : 'own-account';
  const extras = wireExtras({
    mid, homePerUsd: mid / rateOn(rates, 'USD', today).mid, wireCosts: providers.wireCosts,
    incomingWire: kind === 'own-account', schoolCharge: schoolCharge(school, kind),
  });
  const sender = bankQuote.name?.trim() || 'Your bank';
  const days = providers.typicalDays.bank;
  return {
    bankQuote: true, kind, method: 'bank', name: `${possessive(sender)} quote`, sender, feeKnown: true, mid,
    total: bankQuote.total + extras.extraCad * mid, fee: bankQuote.fee, wireLines: extras.lines, sendCad: cad + extras.extraCad,
    priceType: 'yours', sourceName: 'the quote you typed in', days: days && { min: days.min, max: days.max }, daysSources: days ? [days] : [],
  };
}

// Banks price their rate and fee separately, so we add up the whole route ourselves.
function publishedPrices({ school, corridor, cad, rates, providers, today }, reference, kind) {
  const usd = rateOn(rates, 'USD', today);
  return providers.providers.filter((p) => p.currency === corridor && usable(p)).map((p) => {
    const price = priceTransfer({
      name: p.name, cad, mid: reference.mid, homePerUsd: reference.mid / usd.mid, markup: p.markup.value, fee: p.fee,
      wireCosts: p.localPayout ? null : providers.wireCosts, incomingWire: kind === 'own-account', middleWaived: p.middleWaived,
      schoolCharge: schoolCharge(school, kind),
      taxes: countedTaxes(providers, corridor),
    });
    const days = p.localPayout ? null : providers.typicalDays.bank;
    return {
      ...price, name: p.name, method: p.type, feeKnown: Boolean(p.fee), mid: reference.mid,
      priceType: p.markup.reported ? 'estimate' : 'published', sourceName: p.markup.sourceName, source: p.markup.source, checked: p.markup.checked,
      note: [p.markup.note, p.fee?.note].filter(Boolean).join(' '), noteSource: p.markup.noteSource,
      days: days && { min: days.min, max: days.max }, daysSources: days ? [days] : [],
    };
  });
}

// A total we were given whole, split into its fee and everything else over the real rate.
// wireLines: what other banks and the school charge on top of a quote from the person's bank.
function splitTotal({ name, sender = name, total, fee, mid, wireLines = [] }, cad) {
  if (total === null) return null;
  const above = total - cad * mid - sumOf(wireLines);
  const own = fee === null ? [] : [{ name: `${sender.includes(' or ') && sender === name ? "Your portal's" : possessive(sender)} fee`, amount: fee }];
  const fees = [...own, ...wireLines];
  return { markup: above - (fee ?? 0), fees: fees.length ? fees : null, feeInside: fee === null, taxes: [] };
}

// Taxes that belong in the total. 'upfront' ones are claimed back later, and we aren't sure every route charges
// the 'separate' ones, so both are shown apart from the total.
const countedTaxes = ({ taxes }, corridor) => taxes.filter((tax) => tax.currency === corridor && tax.kind !== 'upfront' && !tax.separate);

// Portal prices, live prices and typed quotes are one total without the taxes on the money sent, so add those here.
// A tax on a bank's own fee doesn't apply: these totals have no separate bank fee.
function withTaxes(route, cad, providers, corridor) {
  if (route.costs || route.total === null) return route;
  const taxes = taxLines(countedTaxes(providers, corridor).filter((tax) => tax.kind !== 'fee'), route.total, 0);
  const total = route.total + taxes.reduce((sum, line) => sum + line.amount, 0);
  return { ...route, exchanged: route.total, total, costs: { ...splitTotal(route, cad), taxes } };
}

function steps(route, school, dest) {
  const { account, dollars } = DESTINATIONS[dest];
  const sender = midSentence(route.sender ?? route.name);
  if (route.direct) return [`Get the wire instructions from ${school.name}.`, `Ask your bank to send the wire in ${dollars}, with your student details as the school asks.`];
  if (route.kind === 'school') {
    return [`Start the payment from ${school.name}'s payment page.`, `Pay ${route.name} in your own currency.`, 'They convert it and pay the school for you.'];
  }
  if (route.kind === 'wire') {
    return [`Ask ${sender} for a wire in ${dollars} to the school's account.`, 'Put your student number in the message, as the school asks.',
      ...(school.wireFee ? [`Send ${money(school.wireFee.charge, dest)} extra: the school adds that charge to your student account.`] : [])];
  }
  const send = route.sendCad > route.cad ? ` Send about ${money(Math.ceil(route.sendCad), dest)}, so ${money(route.cad, dest)} is left after the banks take their fees.` : '';
  const first = `Send the money with ${sender} to your own ${account} bank account.${send}`;
  if (dest === 'USD') return [first, `When it lands, open ${school.name}'s payment page and choose eCheck/ACH.`, 'Pay from your US bank account. The school gets it in 1 to 3 business days.'];
  return [first, `When it lands, add ${school.name} as a bill payee in your Canadian bank's app.`, 'Pay the bill. The school gets it in 1 to 3 business days.'];
}

// The mid-market rate every worked-out price uses. A live quote carries its own, newer one, and comparing
// prices made with two different rates would show savings that aren't real.
export function referenceRate({ corridor, cad = 10000, rates, live, providers, today }) {
  const daily = rateOn(rates, corridor, today);
  const [quote] = livePrices({ corridor, cad, live, providers, today });
  if (!quote || (daily && quote.checked < daily.date)) return daily;
  return { mid: quote.mid, date: quote.checked, source: { name: quote.sourceName, url: quote.source } };
}

// search: { dest: 'CAD' or 'USD', school, schools, corridor, cad, quote: { total, fee } or null, bankQuote: { name, total, fee } or null, funding: 'own' or 'loan', rates, providers, live, portals, today, dueDate }
export function findRoutes(search) {
  const { dest = 'CAD', school, corridor, cad, rates, providers, today, dueDate, funding = 'own' } = search;
  const reference = referenceRate(search);
  if (!reference || !rateOn(rates, 'USD', today)) return [];

  const live = livePrices(search);
  const others = (kind) => {
    const isLive = (price) => live.some((l) => l.name === price.name); // a daily price beats a worked-out one
    return [...live, ...publishedPrices(search, reference, kind).filter((p) => !isLive(p))].map((price) => ({ ...price, kind }));
  };
  const routes = schoolRoutes(search, reference);
  if (dest === 'USD' ? school.usBankPayment !== false : school.acceptsCanadianBillPayment) routes.push(...others('own-account'));
  if (school.wireAccepted) routes.push(...others('wire').filter((p) => p.method === 'bank'));

  if (search.bankQuote) routes.push(bankRoute(search, reference));

  const { rule, ownAccountWarning } = findCorridor(corridor);
  const upfront = providers.taxes.find((tax) => tax.currency === corridor && tax.kind === 'upfront');
  const unsure = providers.taxes.filter((tax) => tax.currency === corridor && tax.separate);
  const complete = routes.map((bare) => {
    const route = withTaxes(bare, cad, providers, corridor);
    const added = route.priceType === 'yours' ? route.costs.taxes : [];
    const share = route.total === null ? null : markup(route.total, cad, route.mid);
    const arrival = arrivalWindow(route, today, school.allowDays);
    const own = route.kind === 'own-account';
    const uncertain = own && Boolean(ownAccountWarning);
    const unconfirmed = own && dest === 'USD' && school.usBankPayment !== true;
    return {
      ...route,
      key: `${route.kind}-${route.name}`,
      dest, cad, reference, arrival, uncertain, unconfirmed, school: { id: school.id, name: school.name, source: school.source },
      costs: route.costs ?? null,
      maybeTaxes: route.total === null ? [] : taxLines(unsure, route.exchanged, route.fee ?? 0),
      upfront: upfront && route.total !== null ? { ...upfront, amount: upfrontTax(upfront, route.exchanged, funding) } : null,
      markup: share,
      suspicious: share !== null && !route.options && looksWrong(share), // a portal price was checked by hand
      status: dueDate ? deadlineStatus(arrival, dueDate) : null,
      warnings: [
        ...(unconfirmed ? [CHECK_ACH] : []),
        ...(own && dest === 'USD' ? ['You need your own US bank account for this route.'] : []),
        ...(uncertain ? [forDestination(ownAccountWarning, dest)] : []),
        ...(rule ? [rule.short] : []),
        ...(route.bankQuote ? [`We added what other banks${route.wireLines.some((line) => line.charge) ? ' and the school' : ''} usually charge for a wire to your quote. If your quote already had it, this total is too high.`] : []),
        ...added.map((tax) => `We added the ${tax.share * 100}% ${tax.name} to your quote. If your quote already had it, this total is too high.`),
      ],
      steps: steps({ ...route, cad }, school, dest),
    };
  });
  return sortRoutes(addBadges(complete), 'price');
}

const canWin = (route) => route.total !== null && route.feeKnown && !route.suspicious && !route.uncertain;

// What savings are measured against: the cheapest complete price at the school's own portals.
function schoolBase(routes) {
  const portals = routes.filter((r) => r.kind === 'school' && r.total !== null && r.feeKnown);
  return portals.sort((a, b) => a.total - b.total)[0] ?? null;
}

// A portal price is a markup, so compare markups. A typed quote is a real total, so compare totals.
function savingOver(own, route) {
  return own.options ? route.cad * (own.markup - route.markup) : (own.total - route.total) / own.mid;
}

function addBadges(routes) {
  const own = schoolBase(routes);
  const priced = routes.filter(canWin);
  const lowest = priced.length > 1 ? Math.min(...priced.map((r) => r.total)) : null;
  const timed = routes.filter((r) => r.arrival && !r.uncertain);
  const soonest = timed.length > 1 ? timed.map((r) => r.arrival.latest).sort()[0] : null;
  return routes.map((route) => {
    const comparable = own && route.kind !== 'school' && !own.suspicious && !route.suspicious;
    const estimated = comparable && own.options && own.priceType !== 'checked';
    const badges = [];
    if (canWin(route) && route.total === lowest && !route.unconfirmed) badges.push('Cheapest');
    if (timed.includes(route) && route.arrival.latest === soonest) badges.push('Fastest');
    if (route.status === 'in time') badges.push('Arrives in time');
    return {
      ...route, badges,
      why: badges.includes('Cheapest') ? whyCheaper(route, routes) : null,
      savingCad: comparable ? savingOver(own, route) : null,
      roughSaving: estimated || ['published', 'estimate'].includes(route.priceType),
      estimateKey: comparable && own.priceType === 'elsewhere' ? own.key : null,
    };
  });
}

// The biggest reason the cheapest route beats the school's quote, or the next full price if there is no quote.
function whyCheaper(best, routes) {
  const own = schoolBase(routes);
  const rivals = routes.filter((r) => canWin(r) && r !== best).sort((a, b) => a.total - b.total);
  const rival = own && best.kind !== 'school' && canWin(own) ? own : rivals[0];
  const isOwn = rival === own;
  const name = isOwn ? "your school's portal" : midSentence(rival.name);
  if (rival.total === best.total) return `Same total as ${name}. Pick the one you already bank with.`;
  if (rival.costs.feeInside || best.costs.feeInside) {
    return `${best.name} charges ${percent(best.markup)} over the real rate. ${isOwn ? "Your school's portal" : rival.name} charges ${percent(rival.markup)}.`;
  }
  const gaps = [
    ['Smaller markup on the exchange rate', rival.costs.markup - best.costs.markup],
    ['Lower fees', sumOf(rival.costs.fees) - sumOf(best.costs.fees)],
    ['Less tax added on top', sumOf(rival.costs.taxes) - sumOf(best.costs.taxes)],
  ].sort((a, b) => b[1] - a[1]);
  return `${gaps[0][0]} than ${name}.`;
}

// Complete prices first. A price without its own fee looks cheaper than it is, so it goes below them.
const GROUPS = [null, 'Fee not published', 'Charged in another currency', 'No price yet'];
const groupOf = (route) => (route.total === null ? 3 : route.feeKnown ? 0 : route.chargedIn ? 2 : 1);

// Splits sorted routes under those headings, leaving out empty groups.
export function groupRoutes(routes) {
  return GROUPS.map((heading, group) => ({ heading, routes: routes.filter((r) => groupOf(r) === group) })).filter((g) => g.routes.length);
}

export function sortRoutes(routes, by) {
  const price = (r) => (r.total === null || r.suspicious ? Infinity : r.total);
  const arrives = (r) => r.arrival?.latest ?? '9999';
  const compare = (a, b) => (a === b ? 0 : a < b ? -1 : 1);
  const order = ['school', 'app', 'exchange', 'bank'];
  const orders = {
    price: (a, b) => compare(price(a), price(b)),
    speed: (a, b) => compare(arrives(a), arrives(b)) || compare(price(a), price(b)),
    method: (a, b) => order.indexOf(a.method) - order.indexOf(b.method) || compare(price(a), price(b)),
  };
  return [...routes].sort((a, b) => groupOf(a) - groupOf(b) || orders[by](a, b));
}

export function filterRoutes(routes, { method = 'all', inTime = false }) {
  return routes.filter((r) => (method === 'all' || r.method === method) && (!inTime || r.status === 'in time'));
}

// How much the best complete, allowed alternative saves over the school's portal, in the school's currency. Null if none does.
export function bestSaving(routes) {
  const savings = routes.filter((r) => canWin(r) && r.savingCad > 0).map((r) => r.savingCad);
  return savings.length ? Math.max(...savings) : null;
}

const IF_ACH = ', if your school takes eCheck/ACH';

export function headline(routes) {
  const own = schoolBase(routes);
  const others = routes.filter((r) => r.kind !== 'school');
  if (own?.suspicious) return "Check the numbers in your school's quote";
  if (!own) {
    const best = routes.find((r) => r.badges.includes('Cheapest'));
    const lowest = routes.find(canWin); // routes are sorted by price
    if (!best && lowest?.unconfirmed) return `${lowest.name} has the lowest price we found${IF_ACH}`;
    return best ? `${best.name} is the cheapest option we found` : "We don't have a full price to compare yet";
  }
  // A school that hasn't confirmed eCheck/ACH may not take the cheaper route, so don't promise that saving.
  const saving = bestSaving(routes.filter((r) => !r.unconfirmed));
  if (saving) {
    const best = routes.find((r) => r.savingCad === saving);
    return `Save ${best.roughSaving ? 'about ' : ''}${money(Math.round(saving), best.dest)} with ${midSentence(best.name)}`;
  }
  if (!others.length) return "We only have your school's portal prices for this country";
  if (routes.some((r) => (r.uncertain ? r.feeKnown : r.unconfirmed) && !r.suspicious && r.savingCad > 0)) return `Cheapest option we can confirm: ${own.name}`;
  const maybe = routes.find((r) => !r.feeKnown && !r.uncertain && r.savingCad > 0);
  if (maybe) return `${maybe.name} may be cheaper, depending on its fee`;
  return "Your school's portal is the cheapest option here.";
}
