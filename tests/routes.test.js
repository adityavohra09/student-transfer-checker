import { test, equal, near, finish } from './check.js';
import { schoolTotal, priceAt, findRoutes, sortRoutes, filterRoutes, bestSaving, headline } from '../routes.js';

const today = '2026-12-31';
const rates = { sources: { x: { name: 'X', url: 'https://x' } }, days: { '2026-12-31': { source: 'x', INR: 65, NGN: 965 } } };
const checked = { sourceName: 'S', source: 'https://s', checked: today };
const providers = {
  school: { value: 0.03, isAssumption: true, ...checked },
  typicalDays: { PayMyTuition: { min: 2, max: 10, ...checked }, bank: { min: 1, max: 10, ...checked } },
  providers: [
    { currency: 'INR', name: 'ICICI', type: 'bank', markup: { value: 0.02, ...checked }, fee: { fixed: 750, percent: 0, ...checked } },
    { currency: 'INR', name: 'SBI', type: 'bank', markup: { value: 0.001, ...checked }, fee: null },
  ],
  noPrice: [],
};
const point = (cad, total, fee) => ({ cad, total, fee, mid: 65, date: today, delivery: '2027-01-04' });
const live = { INR: { Wise: { type: 'app', sourceName: 'Wise quote', source: 'https://wise.com', points: [point(5000, 328000, 4000), point(10000, 655000, 7600)] } } };
const laurier = { id: 'laurier', name: 'Laurier', officialChannels: ['PayMyTuition'], acceptsCanadianBillPayment: true, wireAccepted: false };
const base = { school: laurier, corridor: 'INR', cad: 10000, quote: { total: 669500, fee: null }, rates, providers, live, today, dueDate: '2027-01-21' };
const routes = (changes = {}) => findRoutes({ ...base, ...changes });
const named = (list, name) => list.find((r) => r.name === name);

test('a rate plus a fee becomes a total', () => equal(schoolTotal({ rate: 67, fee: 500 }, 10000, 65), 670500));
test('a rate typed the other way round still works', () => near(schoolTotal({ rate: 0.02, fee: 0 }, 100, 51), 5000));
test('amounts between two daily prices are interpolated', () => {
  equal(priceAt(live.INR.Wise.points, 7500), { total: 491500, fee: 5800, exact: false });
});
test('an amount we have a price for is exact', () => equal(priceAt(live.INR.Wise.points, 10000), { total: 655000, fee: 7600, exact: true }));
test('amounts outside the range follow the closest two prices', () => equal(Math.round(priceAt(live.INR.Wise.points, 20000).total), 1309000));

test("the school's own quote is kept exactly as typed", () => {
  const school = routes().find((r) => r.kind === 'school');
  equal([school.total, school.priceType, school.name], [669500, 'yours', 'PayMyTuition']);
  near(school.markup, 0.03, 1e-9);
});
test('a blank school quote is estimated and says so', () => {
  const school = routes({ quote: null }).find((r) => r.kind === 'school');
  equal([school.total, school.priceType], [669500, 'estimate']);
});
test('an estimate is amount x mid x (1 + markup) + fee', () => {
  const bank = named(routes(), 'ICICI');
  equal([Math.round(bank.total), bank.priceType], [663750, 'estimate']);
});
test('savings compare each route with the school option, in CAD', () => {
  near(named(routes(), 'Wise').savingCad, 14500 / 65, 1e-9);
  equal(routes().find((r) => r.kind === 'school').savingCad, null);
});
test('a price without a known fee is never called cheapest', () => {
  const list = routes();
  equal(named(list, 'SBI').feeKnown, false);
  equal(list.filter((r) => r.badges.includes('Cheapest')).map((r) => r.name), ['Wise']);
});
test('results start cheapest first', () => equal(routes().map((r) => r.name), ['SBI', 'Wise', 'ICICI', 'PayMyTuition']));
test('delivery adds 1 to 3 business days for the bill payment', () => {
  const wise = named(routes(), 'Wise');
  equal(wise.arrival, { earliest: '2027-01-05', latest: '2027-01-07' });
  equal([wise.status, wise.badges.includes('Arrives in time')], ['in time', true]);
});
test('the fastest route is the one with the earliest certain arrival', () => {
  equal(routes().filter((r) => r.badges.includes('Fastest')).map((r) => r.name), ['Wise']);
});
test('a price fetched today is live; an older one is not', () => {
  equal(named(routes(), 'Wise').priceType, 'live');
  equal(named(routes({ today: '2027-01-01' }), 'Wise').priceType, 'daily');
});
test('a daily price more than 30 days old is dropped', () => equal(named(routes({ today: '2027-02-05', rates: { ...rates, days: { '2027-02-05': rates.days[today] } } }), 'Wise'), undefined));
test('own-account routes need a school that takes bill payment', () => {
  equal(routes({ school: { ...laurier, acceptsCanadianBillPayment: false } }).map((r) => r.kind), ['school']);
});
test('a direct bank wire only shows if the school accepts wires', () => {
  const list = routes({ school: { ...laurier, wireAccepted: true } });
  equal(list.filter((r) => r.kind === 'wire').map((r) => r.name), ['SBI', 'ICICI']);
  equal(routes().some((r) => r.kind === 'wire'), false);
});
test('country rules reach every card, and the own-account warning only its routes', () => {
  const list = routes({ corridor: 'NGN', quote: null, extras: [{ currency: 'NGN', cad: 10000, name: 'My bank', total: 9700000 }] });
  equal(list.map((r) => [r.kind, r.warnings.length]).sort(), [['own-account', 2], ['school', 1]]);
});
test('a route that may not be allowed never wins a badge', () => {
  const list = routes({ corridor: 'NGN', quote: null, extras: [{ currency: 'NGN', cad: 10000, name: 'My bank', total: 9700000 }] });
  equal(list.flatMap((r) => r.badges).includes('Cheapest'), false);
});
test('a price the user found replaces ours for the same provider', () => {
  const wise = routes({ extras: [{ currency: 'INR', cad: 10000, name: 'Wise', total: 650000 }] }).filter((r) => r.name === 'Wise');
  equal(wise.map((r) => [r.total, r.priceType]), [[650000, 'yours']]);
});
test("a found price for another amount isn't reused", () => {
  equal(named(routes({ extras: [{ currency: 'INR', cad: 5000, name: 'Other', total: 1 }] }), 'Other'), undefined);
});
test('a mistyped quote is flagged and gives no savings', () => {
  const list = routes({ quote: { total: 66950, fee: null } });
  equal(list.find((r) => r.kind === 'school').suspicious, true);
  equal(list.every((r) => r.savingCad === null), true);
});
test('no recent rate means no results', () => equal(routes({ rates: { ...rates, days: {} } }), []));
test('sorts by speed and method, and filters', () => {
  equal(sortRoutes(routes(), 'speed')[0].name, 'Wise');
  equal(filterRoutes(routes(), { method: 'app' }).map((r) => r.name), ['Wise']);
  equal(filterRoutes(routes({ dueDate: '2027-01-08' }), { inTime: true }).map((r) => r.name), ['Wise']);
});
test('the best saving uses complete, allowed prices only', () => near(bestSaving(routes()), 14500 / 65, 1e-9));
test('savings against our own school estimate are marked as rough', () => {
  equal(named(routes(), 'Wise').roughSaving, false);
  equal(named(routes({ quote: null }), 'Wise').roughSaving, true);
  equal(named(routes(), 'ICICI').roughSaving, true);
});
test('the headline names the best route, or says why there is none', () => {
  equal(headline(routes()), 'Save CA$223 with Wise');
  equal(headline(routes({ quote: null })), 'Save about CA$223 with Wise');
  equal(headline(routes({ live: {} , providers: { ...providers, providers: providers.providers.slice(1) } })), 'SBI may be cheaper, depending on its fee');
  equal(headline(routes({ live: {}, providers: { ...providers, providers: [] } })), "We only have a price for your school's option");
  equal(headline(routes({ quote: { total: 650100, fee: null } })), "We found nothing cheaper than your school's quote");
  equal(headline(routes({ quote: { total: 66950, fee: null } })), "Check the numbers in your school's quote");
});
test('each route explains itself in 2 or 3 steps', () => {
  for (const route of routes()) equal(route.steps.length >= 2 && route.steps.length <= 3, true);
});

finish('routes');
