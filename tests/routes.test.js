import { test, equal, near, finish } from './check.js';
import { groupRoutes, schoolTotal, priceAt, findRoutes, sortRoutes, filterRoutes, bestSaving, headline, listedCorridors, portalsOnlyNote } from '../routes.js';

const today = '2026-12-31';
const rates = { sources: { x: { name: 'X', url: 'https://x' } }, days: { '2026-12-31': { source: 'x', INR: 65, NGN: 965, USD: 0.5 } } };
const checked = { sourceName: 'S', source: 'https://s', checked: today };
const yes = { value: true, ...checked };
const providers = {
  typicalDays: { PayMyTuition: { min: 2, max: 10, ...checked }, bank: { min: 1, max: 10, ...checked } },
  providers: [
    { currency: 'INR', name: 'ICICI', type: 'bank', availableToResidents: yes, markup: { value: 0.02, ...checked }, fee: { fixed: 750, percent: 0, ...checked } },
    { currency: 'NGN', name: 'Naira Bank', type: 'bank', availableToResidents: yes, markup: { value: 0.005, ...checked }, fee: { fixed: 0, percent: 0, ...checked } },
    { currency: 'INR', name: 'SBI', type: 'bank', availableToResidents: yes, markup: { value: 0.001, ...checked }, fee: null },
  ],
  liveProviders: [{ currency: 'INR', name: 'Wise', availableToResidents: yes }],
  wireCosts: { incoming: { cad: 15, ...checked }, intermediary: { usd: 25, ...checked } },
  taxes: [{ currency: 'INR', kind: 'upfront', name: 'TCS', threshold: 500000, share: 0.02, loanShare: 0, ...checked }],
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
test('without a quote, the school price is unknown and nothing claims a saving', () => {
  const list = routes({ quote: null });
  const school = list.find((r) => r.kind === 'school');
  equal([school.total, school.markup, school.priceType], [null, null, 'unknown']);
  equal(list.every((r) => r.savingCad === null), true);
  equal(bestSaving(list), null);
  equal(list.at(-1).kind, 'school');
  equal(named(list, 'Wise').badges.includes('Cheapest'), true);
});
test('a provider people there cannot use, or that we could not confirm, is hidden', () => {
  const no = { value: false, ...checked };
  const hidden = { ...providers, liveProviders: [{ currency: 'INR', name: 'Wise', availableToResidents: no }], providers: providers.providers.map((p) => ({ ...p, availableToResidents: p.name === 'SBI' ? no : p.availableToResidents })) };
  equal(routes({ providers: hidden }).map((r) => r.name), ['ICICI', 'PayMyTuition']);
  equal(named(routes({ providers: { ...providers, liveProviders: [] } }), 'Wise'), undefined);
});
test("a bank's own rate is labelled as published; someone else's report of it is an estimate", () => {
  equal(named(routes(), 'ICICI').priceType, 'published');
  const reported = { ...providers, providers: [{ ...providers.providers[0], markup: { value: 0.02, reported: true, ...checked } }] };
  equal(named(routes({ providers: reported }), 'ICICI').priceType, 'estimate');
});
test('an estimate covers the wire costs, the markup and the fee', () => {
  const bank = named(routes(), 'ICICI');
  equal([Math.round(bank.total), bank.priceType], [668060, 'published']);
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
test('complete prices come first, cheapest first, then prices whose fee is not published', () => {
  for (const by of ['price', 'speed', 'method']) equal(sortRoutes(routes(), by).at(-1).name, 'SBI');
  equal(routes().map((r) => r.name), ['Wise', 'ICICI', 'PayMyTuition', 'SBI']);
  const noQuote = routes({ quote: null });
  equal(groupRoutes(noQuote).map((g) => [g.heading, g.routes.map((r) => r.name)]), [[null, ['Wise', 'ICICI']], ['Fee not published', ['SBI']], ['No price yet', ['PayMyTuition']]]);
});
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
  equal(list.filter((r) => r.kind === 'wire').map((r) => r.name), ['ICICI', 'SBI']);
  equal(routes().some((r) => r.kind === 'wire'), false);
});
test("a school's wire charge is on its wire routes only", () => {
  const wireFee = { charge: 100, ...checked };
  const plain = routes({ school: { ...laurier, wireAccepted: true } });
  const list = routes({ school: { ...laurier, wireAccepted: true, wireFee } });
  const sbi = (all, kind) => all.find((r) => r.name === 'SBI' && r.kind === kind);
  near(sbi(list, 'wire').total - sbi(plain, 'wire').total, 100 * 65 * 1.001, 1e-6);
  equal(sbi(list, 'own-account').total, sbi(plain, 'own-account').total);
  equal(sbi(list, 'wire').costs.fees.at(-1).name, "Laurier's charge for a wire");
  equal(sbi(list, 'wire').steps.some((step) => step.includes('$100')), true);
});
test('country rules reach every card, and the own-account warning only its routes', () => {
  const list = routes({ corridor: 'NGN', quote: null });
  equal(list.map((r) => [r.kind, r.warnings.length]).sort(), [['own-account', 2], ['school', 1]]);
});
test('a route that may not be allowed never wins a badge', () => {
  const list = routes({ corridor: 'NGN', quote: null });
  equal(list.flatMap((r) => r.badges).includes('Cheapest'), false);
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
test('a saving that rests on an indicative bank rate is marked as rough', () => {
  equal([named(routes(), 'Wise').roughSaving, named(routes(), 'ICICI').roughSaving], [false, true]);
});
test('the headline names the best route, or says why there is none', () => {
  equal(headline(routes()), 'Save CA$223 with Wise');
  equal(headline(routes({ quote: null })), 'Wise is the cheapest option we found');
  equal(headline(routes({ live: {} , providers: { ...providers, providers: providers.providers.slice(2) } })), 'SBI may be cheaper, depending on its fee');
  equal(headline(routes({ live: {}, providers: { ...providers, providers: [] } })), "We only have your school's portal prices for this country");
  equal(headline(routes({ quote: null, live: {}, providers: { ...providers, providers: [] } })), "We don't have a full price to compare yet");
  equal(headline(routes({ quote: { total: 650100, fee: null } })), "Your school's portal is the cheapest option here.");
  equal(headline(routes({ quote: { total: 66950, fee: null } })), "Check the numbers in your school's quote");
});
test('every price splits into markup, fees and taxes', () => {
  const list = routes({ quote: { total: 669500, fee: 1000 } });
  const parts = (name) => { const { markup, fees, taxes } = named(list, name).costs; return [Math.round(markup), fees.length, taxes.length]; };
  equal([parts('PayMyTuition'), parts('Wise'), parts('ICICI')], [[18500, 1, 0], [-2600, 1, 0], [13085, 3, 0]]);
  equal(routes().find((r) => r.kind === 'school').costs.fees, null);
  equal(routes({ quote: null }).find((r) => r.kind === 'school').costs, null);
});
test('tax collected upfront is shown apart from the total, and depends on how you pay', () => {
  equal(named(routes(), 'Wise').upfront.amount, 3100);
  equal(named(routes({ funding: 'loan' }), 'Wise').upfront.amount, 0);
  equal(named(routes(), 'Wise').total, 655000);
});
const fee = { currency: 'INR', kind: 'amount', name: 'Study fee', share: 0.03, ...checked };
const withTax = (tax) => ({ ...providers, taxes: [tax] });
test('a tax on all foreign currency bought for study is added to every route', () => {
  const list = routes({ providers: withTax(fee) });
  equal(list.every((r) => r.costs.taxes.length === 1), true);
  near(named(list, 'Wise').total, 655000 * 1.03, 1e-6);
  near(named(list, 'PayMyTuition').total, 669500 * 1.03, 1e-6);
  equal(named(list, 'PayMyTuition').warnings.some((w) => w.includes('added the 3% Study fee to your quote')), true);
  near(named(list, 'Wise').costs.markup, named(routes(), 'Wise').costs.markup, 1e-6);
});
test('a tax we are not sure about is in no total, and shown apart on every route', () => {
  const list = routes({ providers: withTax({ ...fee, separate: true }) });
  equal(list.every((r) => r.costs.taxes.length === 0 && r.maybeTaxes.length === 1), true);
  equal(named(list, 'Wise').total, 655000);
  near(named(list, 'Wise').maybeTaxes[0].amount, 655000 * 0.03, 1e-6);
});
test('a bank route says to send a little more, so the full amount is left after the wire costs', () => {
  equal(named(routes(), 'ICICI').steps[0], 'Send the money with ICICI to your own Canadian bank account. Send about CA$10,065, so CA$10,000 is left after the banks take their fees.');
  equal(named(routes(), 'Wise').steps[0], 'Send the money with Wise to your own Canadian bank account.');
});
test('each route explains itself in 2 or 3 steps', () => {
  for (const route of routes()) equal(route.steps.length >= 2 && route.steps.length <= 3, true);
});

test('a country is listed only with two full prices besides the school', () => {
  const none = { quotes: [], notOffered: [] };
  const codes = (changes) => listedCorridors({ providers: { ...providers, ...changes }, live, portals: none }, today).map((c) => c.code);
  equal(codes({}), ['INR']); // Wise and ICICI. SBI has no fee, and Nigeria has one price.
  equal(codes({ liveProviders: [] }), []);
  equal(listedCorridors({ providers, live, portals: none }, '2027-03-01').length, 0); // the daily price is too old
});
test('a country with a portal price from the last 60 days is listed too', () => {
  const portals = { quotes: [{ country: 'NGN', date: today }, { country: 'KES', date: '2026-11-01' }, { country: 'IRR', date: today }], notOffered: [{ country: 'UAH', date: today }] };
  const codes = (day) => listedCorridors({ providers, live, portals }, day).map((c) => c.code);
  equal(codes('2026-12-31'), ['INR', 'NGN', 'KES']);
  equal(codes('2027-02-28'), ['NGN']);
});
test('a country with no other priced route says so', () => {
  const note = (code, country, extra = []) => portalsOnlyNote({ providers: { ...providers, providers: [...providers.providers, ...extra] }, live }, { code, country }, today);
  equal(note('INR', 'India'), '');
  equal(note('KES', 'Kenya'), "We haven't priced other routes from Kenya yet.");
  const noFee = { ...providers.providers[0], currency: 'KES', name: 'Bank without a fee', fee: null };
  equal(note('KES', 'Kenya', [noFee]), 'We have no complete price for other routes from Kenya yet, because the banks below don\'t publish their full fee.');
});
test('the cheapest card says why it is cheaper', () => {
  equal(named(routes(), 'Wise').why, "Wise charges 0.77% over the real rate. Your school's portal charges 3.00%.");
  equal(named(routes({ quote: null }), 'Wise').why, 'Smaller markup on the exchange rate than ICICI.');
  equal(named(routes(), 'ICICI').why, null);
});

test('two options tied for cheapest say so', () => {
  const [icici] = providers.providers;
  const twins = { ...providers, liveProviders: [], providers: [icici, { ...icici, name: 'Twin' }] };
  equal(named(routes({ quote: null, providers: twins }), 'ICICI').why, 'Same total as Twin. Pick the one you already bank with.');
});

finish('routes');
