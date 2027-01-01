import { test, equal, near, finish } from './check.js';
import { portalPrice } from '../portals.js';
import { bestSaving, findRoutes, headline } from '../routes.js';

const today = '2027-01-31';
const quote = (school, portal, option, markup, date = '2027-01-20', changes = {}) => ({ school, portal, country: 'INR', option, category: 'bank_transfer', currency: 'INR', date, time: '10:00', markup, ...changes });
const quotes = [
  quote('uoft', 'Flywire', 'Visa', 0.05),
  quote('uoft', 'Flywire', 'Bank transfer', 0.02),
  quote('waterloo', 'Convera', 'Bank transfer', 0.03),
];
const portals = { quotes, notOffered: [{ portal: 'PayMyTuition', country: 'UAH', date: '2027-01-20', time: '10:00' }] };
const price = (changes) => portalPrice({ schoolId: 'uoft', portal: 'Flywire', country: 'INR', portals, today, ...changes });
const only = (...list) => ({ quotes: list, notOffered: [] });

test("the school's own price comes first, cheapest option on top", () => {
  const found = price();
  equal([found.status, found.priceType, found.options.map((o) => o.option)], ['priced', 'checked', ['Bank transfer', 'Visa']]);
});
test('another school on the same portal gives an estimate', () => {
  const found = price({ schoolId: 'ucalgary' });
  equal([found.priceType, found.checkedAt, found.options.length], ['elsewhere', 'uoft', 2]);
});
test('with several other schools, the newest check is used', () => {
  const found = price({ schoolId: 'ucalgary', portals: only(...quotes, quote('sfu', 'Flywire', 'Bank transfer', 0.04, '2027-01-25')) });
  equal([found.checkedAt, found.options.length], ['sfu', 1]);
});
test('a price is checked up to 35 days, measured up to 60, then dropped', () => {
  const at = (date) => price({ portals: only(quote('uoft', 'Flywire', 'Bank transfer', 0.02, date)) });
  equal([at('2026-12-27').priceType, at('2026-12-26').priceType, at('2026-12-02').priceType, at('2026-12-01').status], ['checked', 'measured', 'measured', 'unknown']);
});
test('an old price at this school gives way to a recent one elsewhere', () => {
  const found = price({ portals: only(quote('uoft', 'Flywire', 'Bank transfer', 0.02, '2026-11-01'), quote('sfu', 'Flywire', 'Bank transfer', 0.04)) });
  equal(found.checkedAt, 'sfu');
});
test('a portal that does not serve the country is not an unknown price', () => {
  equal(price({ portal: 'PayMyTuition', country: 'UAH' }).status, 'not offered');
  equal(price({ country: 'KES' }), { status: 'unknown', everChecked: true });
  equal(price({ portal: 'TransferMate' }), { status: 'unknown', everChecked: false });
});
test('an option charged in another currency never leads if a home-currency one exists', () => {
  const found = price({ portals: only(quote('uoft', 'Flywire', 'USD wire', 0.01, today, { currency: 'USD' }), quote('uoft', 'Flywire', 'Visa', 0.05)) });
  equal(found.options.map((o) => o.option), ['Visa', 'USD wire']);
});

const checked = { sourceName: 'S', source: 'https://s', checked: today };
const providers = { typicalDays: {}, providers: [], liveProviders: [], taxes: [], wireCosts: { incoming: { cad: 15, ...checked }, intermediary: { usd: 25, ...checked } } };
const rates = { sources: { x: {} }, days: { [today]: { source: 'x', INR: 65, USD: 0.7, UAH: 31 } } };
const schools = [{ id: 'uoft', name: 'University of Toronto' }, { id: 'waterloo', name: 'University of Waterloo' }];
const toronto = { id: 'uoft', name: 'University of Toronto', officialChannels: ['Convera', 'Flywire'] };
const cards = (changes) => findRoutes({ school: toronto, schools, corridor: 'INR', cad: 20000, quote: null, rates, providers, live: {}, portals, today, ...changes }).filter((r) => r.kind === 'school');

test('each official portal gets its own card, priced at today\'s rate for the amount asked', () => {
  const list = cards();
  equal(list.map((r) => [r.name, r.priceType]), [['Flywire', 'checked'], ['Convera', 'elsewhere']]);
  near(list[0].total, 20000 * 65 * 1.02);
  equal([list[0].checked, list[1].checkedAt], ['2027-01-20', 'University of Waterloo']);
});
test("the person's own quote replaces every portal price", () => {
  const list = cards({ quote: { total: 1400000, fee: null } });
  equal(list.map((r) => [r.name, r.priceType, r.total]), [['Convera or Flywire', 'yours', 1400000]]);
});
test('a portal that does not serve the country has no card', () => {
  equal(cards({ corridor: 'UAH', school: { ...toronto, officialChannels: ['PayMyTuition'] } }), []);
});
test('a price in another currency is never complete', () => {
  const [card] = cards({ portals: only(quote('uoft', 'Flywire', 'USD wire', 0.02, today, { currency: 'USD' })), school: { ...toronto, officialChannels: ['Flywire'] } });
  equal([card.feeKnown, card.chargedIn], [false, 'USD']);
});
test('a very high checked price is not treated as a typing mistake by the visitor', () => {
  equal(cards({ portals: only(quote('uoft', 'Flywire', 'Visa', 0.4)) })[0].suspicious, false);
});

// Step 3: portals compared with every other route.
const yes = { value: true, ...checked };
const bank = (markup) => ({ ...providers, providers: [{ currency: 'INR', name: 'ICICI', type: 'bank', localPayout: true, availableToResidents: yes, markup: { value: markup, ...checked }, fee: { fixed: 0, percent: 0, ...checked } }] });
const compare = (changes) => findRoutes({ school: { ...toronto, acceptsCanadianBillPayment: true }, schools, corridor: 'INR', cad: 10000, quote: null, rates, providers: bank(0.01), live: {}, portals, today, ...changes });

test('portals and other routes share one list, cheapest first', () => {
  equal(compare().map((r) => r.name), ['ICICI', 'Flywire', 'Convera']);
  equal(compare({ providers: bank(0.025) }).map((r) => r.name), ['Flywire', 'ICICI', 'Convera']);
});
test("savings are measured against the cheapest option of the school's cheapest portal", () => {
  const list = compare();
  near(list[0].savingCad, 100, 1e-6);
  equal(list.slice(1).map((r) => r.savingCad), [null, null]);
});
test('a saving against an estimate is marked as about, and points to its note', () => {
  const list = compare({ school: { id: 'ucalgary', name: 'Calgary', officialChannels: ['Flywire'], acceptsCanadianBillPayment: true } });
  equal([list[0].roughSaving, list[0].estimateKey], [true, 'school-Flywire']);
  equal(compare()[0].estimateKey, null);
});
test('the headline says plainly when the portal wins', () => {
  equal(headline(compare({ providers: bank(0.025) })), "Your school's portal is the cheapest option here.");
  equal(headline(compare()), 'Save about CA$100 with ICICI');
});
test('with only portal prices, nothing is called the cheapest option overall', () => {
  const list = compare({ providers });
  equal(headline(list), "We only have your school's portal prices for this country");
});
test('nothing claims a saving against an unknown or incomplete portal price', () => {
  const list = compare({ portals: only() });
  equal([bestSaving(list), list[0].savingCad], [null, null]);
  const wire = compare({ portals: only(quote('uoft', 'Flywire', 'USD wire', 0.005, today, { currency: 'USD' })) });
  equal([bestSaving(wire), wire.every((r) => r.savingCad === null)], [null, true]);
});

test('a live price and a portal price are compared at the same mid-market rate', () => {
  const wise = (date, mid = 64) => ({ INR: { Wise: { type: 'app', sourceName: 'Wise quote', source: 'https://w', points: [{ cad: 10000, total: 10000 * mid * 1.01, fee: 0, mid, date, delivery: null }] } } });
  const withWise = { ...providers, liveProviders: [{ currency: 'INR', name: 'Wise', availableToResidents: yes }] };
  const list = compare({ providers: withWise, live: wise(today) });
  const portal = list.find((r) => r.name === 'Flywire');
  near(portal.total, 10000 * 64 * 1.02, 1e-6);
  near(list[0].savingCad, 100, 1e-6); // 2% against 1%, whatever the daily rate file says
  const old = compare({ providers: withWise, live: wise('2027-01-28') });
  near(old.find((r) => r.name === 'Flywire').total, 10000 * 65 * 1.02, 1e-6);
  near(old.find((r) => r.name === 'Wise').savingCad, 100, 1e-6);
});

finish('portals');
