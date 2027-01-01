import { test, equal, near, finish } from './check.js';
import { dataFor, forDestination } from '../destinations.js';
import { money } from '../format.js';
import { findRoutes, headline, listedCorridors } from '../routes.js';
import { routeCard } from '../ui/route-card.js';

const today = '2026-12-31';
const from = { sourceName: 'S', source: 'https://s', checked: today };
const yes = { value: true, ...from };
const quote = (school, portal, markup, changes = {}) => ({ school, portal, country: 'INR', option: 'Bank transfer', category: 'bank_transfer', currency: 'INR', date: today, time: '10:00', cad: 10000, markup, ...changes });
const wise = (mid) => ({ INR: { Wise: { type: 'app', sourceName: 'Wise quote', source: 'https://w', points: [{ cad: 10000, total: 10000 * mid * 1.01, fee: 0, mid, date: today, delivery: null }] } } });
const data = {
  schools: [{ id: 'laurier', name: 'Laurier', officialChannels: ['PayMyTuition'], acceptsCanadianBillPayment: true }],
  usSchools: [
    { id: 'nyu', name: 'NYU', officialChannels: ['Flywire', 'Convera'], usBankPayment: null },
    { id: 'harvard', name: 'Harvard', officialChannels: ['Convera'], usBankPayment: true },
    { id: 'columbia', name: 'Columbia', officialChannels: ['Flywire', 'PayMyTuition', 'Convera'], usBankPayment: null },
    { id: 'westchester', name: 'West Chester University of Pennsylvania', shortName: 'West Chester', officialChannels: ['PayMyTuition'], usBankPayment: true },
    { id: 'utaustin', name: 'UT Austin', officialChannels: [], directWire: 'International wire through Texas Global', usBankPayment: null },
  ],
  rates: { sources: { x: { name: 'X', url: 'https://x' } }, days: { [today]: { source: 'x', INR: 65, NGN: 965, USD: 0.7 } }, usdDays: { [today]: { source: 'x', INR: 93, NGN: 1380, USD: 1 } } },
  live: { quotes: wise(65), usdQuotes: wise(93) },
  portals: {
    CAD: { quotes: [quote('laurier', 'PayMyTuition', 0.015)], notOffered: [] },
    USD: { quotes: [quote('nyu', 'Flywire', 0.0196), quote('nyu', 'Convera', 0.0169), quote('nyu', 'Flywire', 0.137, { country: 'NGN', currency: 'NGN' }), quote('nyu', 'Flywire', 0.02, { country: 'USD', currency: 'USD' })], notOffered: [] },
  },
  providers: {
    typicalDays: {}, taxes: [], liveProviders: [{ currency: 'INR', name: 'Wise', availableToResidents: yes }],
    wireCosts: { incoming: { cad: 15, min: 14, max: 17, ...from }, intermediary: { usd: 25, min: 15, max: 50, ...from } },
    usIncomingWire: { cad: 10, min: 0, max: 16, name: "Your US bank's incoming wire fee (typical)", ...from },
    providers: [
      { currency: 'INR', name: 'CAD only bank', type: 'bank', availableToResidents: yes, markup: { value: 0.02, ...from }, fee: { fixed: 0, percent: 0, ...from } },
      { currency: 'INR', name: 'Both bank', type: 'bank', availableToResidents: yes, markup: { value: 0.03, ...from }, usd: { value: 0.01, ...from }, fee: { fixed: 930, percent: 0, ...from } },
    ],
  },
};
data.providers.providers.push({ currency: 'INR', name: 'USD only bank', type: 'bank', availableToResidents: yes, markup: null, usd: { value: 0.02, ...from }, fee: null });
const search = (id, changes = {}, dest = 'USD') => {
  const view = dataFor(data, dest);
  return findRoutes({ ...view, school: view.schools.find((s) => s.id === id), corridor: 'INR', cad: 10000, quote: null, today, ...changes });
};
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replaceAll('&#39;', "'").replace(/\s+/g, ' ');
const has = (html, part) => equal([part, plain(html).includes(part)], [part, true]);

test('amounts show which dollar they are in', () => {
  equal([money(10000, 'USD'), money(10000, 'CAD'), money(-12.5, 'USD')], ['US$10,000', 'CA$10,000', '-US$12.50']);
});
test('US portal prices use US quotes at the US dollar rate', () => {
  const list = search('nyu').filter((r) => r.kind === 'school');
  equal(list.map((r) => [r.name, r.priceType]), [['Convera', 'checked'], ['Flywire', 'checked']]);
  near(list[0].total, 10000 * 93 * 1.0169, 1e-6);
});
test('US quotes never reach a Canadian school, or the other way round', () => {
  equal(search('laurier', {}, 'CAD').filter((r) => r.kind === 'school').map((r) => r.total), [10000 * 65 * 1.015]);
  const columbia = search('columbia').filter((r) => r.kind === 'school');
  equal(columbia.map((r) => [r.name, r.priceType, r.checkedAt]), [['Convera', 'elsewhere', 'NYU'], ['Flywire', 'elsewhere', 'NYU'], ['PayMyTuition', 'unknown', undefined]]);
  has(routeCard(columbia[2], 'INR'), "PayMyTuition prices aren't checked yet.");
});
const PAYMYTUITION = {
  USD: {
    quotes: [quote('westchester', 'PayMyTuition', 0.0185), quote('westchester', 'PayMyTuition', 0.003, { country: 'GHS', currency: 'USD', option: 'Bank transfer (USD)' })],
    notOffered: [{ portal: 'PayMyTuition', country: 'UAH', date: today, time: '10:00' }],
  },
};
test('US PayMyTuition prices come from West Chester and are an estimate at Columbia', () => {
  const at = (id) => search(id, { portals: PAYMYTUITION.USD }).find((r) => r.name === 'PayMyTuition');
  equal([at('westchester').priceType, at('columbia').priceType], ['checked', 'elsewhere']);
  near(at('westchester').total, 10000 * 93 * 1.0185, 1e-6);
  has(routeCard(at('columbia'), 'INR'), 'Estimate: PayMyTuition price checked at West Chester on Dec 31, 2026.');
});
test('a card charged only in US dollars never says cheapest', () => {
  const card = search('westchester', { portals: PAYMYTUITION.USD, corridor: 'GHS', rates: { ...data.rates, days: { [today]: { source: 'x', GHS: 11.8, USD: 1 } } } }).find((r) => r.name === 'PayMyTuition');
  equal(card.chargedIn, 'USD');
  equal(/cheapest/i.test(plain(routeCard(card, 'GHS'))), false);
});
test('only banks with a US dollar rate are priced, with US wire costs', () => {
  const list = search('harvard').filter((r) => r.kind === 'own-account');
  equal(list.map((r) => r.name), ['Wise', 'Both bank', 'USD only bank']);
  near(list[1].total, (10000 + 25 + 10) * 93 * 1.01 + 930, 1e-6);
  has(routeCard(list[1], 'INR'), "Your US bank's incoming wire fee (typical)");
  has(routeCard(list[1], 'INR'), 'Usually US$0 to US$16.');
});
test('a school confirmed to take eCheck/ACH gets the route with no check-first warning', () => {
  const [best] = search('harvard');
  equal([best.name, best.badges.includes('Cheapest')], ['Wise', true]);
  equal(best.warnings, ['You need your own US bank account for this route.', 'India may collect tax upfront (TCS). We show it separately.']);
  equal(headline(search('harvard')), 'Save about US$69 with Wise');
});
test('an unconfirmed school gets the warning, and the route is never labelled cheapest', () => {
  const list = search('nyu');
  equal([list[0].name, list[0].badges.includes('Cheapest'), list[0].why], ['Wise', false, null]);
  equal(list.some((r) => r.badges.includes('Cheapest')), false);
  equal(list[0].warnings[0], 'Check that your school accepts eCheck/ACH from a US bank account before using this route.');
  near(list[0].savingCad, 69, 1e-6);
  equal(headline(list), 'Cheapest option we can confirm: Convera');
  const html = plain(routeCard(list[0], 'INR'));
  equal([html.includes('Save'), html.includes("US$69 less than your school's portal, if it takes eCheck/ACH")], [false, true]);
  has(html, 'Check that your school accepts eCheck/ACH');
  has(routeCard(search('harvard')[0], 'INR'), 'Save');
});
test('a portal that beats every other route can still be called cheapest', () => {
  const list = search('nyu', { live: {} , portals: { quotes: [quote('nyu', 'Convera', 0.001)], notOffered: [] } });
  equal([list[0].name, list[0].badges.includes('Cheapest')], ['Convera', true]);
  equal(headline(list), "Your school's portal is the cheapest option here.");
});
test('a school with no portal says its wire is not checked and asks for a quote', () => {
  const list = search('utaustin');
  const html = routeCard(list.find((r) => r.kind === 'school'), 'INR');
  has(html, "International wire through Texas Global prices aren't checked yet. Enter your own quote to compare.");
  equal(headline(list), 'Wise has the lowest price we found, if your school takes eCheck/ACH');
  equal(search('utaustin', { quote: { total: 960000, fee: null } }).find((r) => r.kind === 'school').total, 960000);
});
test('the card speaks about US dollars and a US account', () => {
  const html = routeCard(search('harvard')[0], 'INR');
  for (const part of ['US$10,000 at the mid-market rate', 'your own US bank account', 'eCheck/ACH', '1 USD = 93']) has(html, part);
  equal(/CA\$|Canadian/.test(plain(html)), false);
});
test('Nigeria is warned about a US account, not a Canadian one', () => {
  equal(forDestination('to your own Canadian account', 'USD'), 'to your own US account');
  equal(forDestination('to your own Canadian account', 'CAD'), 'to your own Canadian account');
});
test('the US list follows US prices, and never includes the United States', () => {
  equal(listedCorridors(dataFor(data, 'USD'), today).map((c) => c.code), ['INR', 'NGN']);
  equal(listedCorridors(dataFor(data, 'CAD'), today).map((c) => c.code), ['INR']);
});

test('a bank with only a US dollar rate never shows for Canada', () => {
  const names = (dest) => dataFor(data, dest).providers.providers.map((p) => p.name);
  equal(names('CAD'), ['CAD only bank', 'Both bank']);
  equal(names('USD'), ['Both bank', 'USD only bank']);
});

finish('us');
