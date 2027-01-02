import { test, equal, near, finish } from './check.js';
import { dotStrip, extraCost, roundedMax } from '../strip.js';
import { summary } from '../summary.js';
import { dataFor } from '../destinations.js';
import { findRoutes, groupRoutes, headline, listedCorridors } from '../routes.js';
import { escapeHtml } from '../html.js';
import { home } from '../format.js';
import { kindOf, priceTag, routeCard } from '../ui/route-card.js';
import { routeRow } from '../ui/route-row.js';
import schools from '../data/schools.json' with { type: 'json' };
import usSchools from '../data/us-schools.json' with { type: 'json' };
import rates from '../data/rates.json' with { type: 'json' };
import providers from '../data/providers.json' with { type: 'json' };
import live from '../data/live-quotes.json' with { type: 'json' };
import portals from '../data/portal-quotes.json' with { type: 'json' };

// A route as findRoutes() returns it, costing `extra` dollars over the real rate on CA$10,000.
const route = (name, extra, changes = {}) => ({
  key: `own-account-${name}`, name, kind: 'own-account', dest: 'CAD', cad: 10000, mid: 65, feeKnown: true, badges: [], savingCad: null,
  total: extra === null ? null : 65 * (10000 + extra), markup: extra === null ? null : extra / 10000, ...changes,
});
const portal = (name, extra, changes = {}) => route(name, extra, { key: `school-${name}`, kind: 'school', official: true, ...changes });
const wise = (changes) => route('Wise', 118, { badges: ['Cheapest'], savingCad: 32, ...changes });
const list = [wise(), portal('PayMyTuition', 150), route('ICICI', 313, { savingCad: -163 })];

test('dots sit at their extra cost over the real rate, from zero to a rounded maximum', () => {
  const { max, dots } = dotStrip(list);
  equal(max, 320);
  equal(dots.map((d) => [d.name, Math.round(d.extra), Number(d.x.toFixed(1))]), [['Wise', 118, 36.9], ['PayMyTuition', 150, 46.9], ['ICICI', 313, 97.8]]);
});
test('the maximum is a round number at or above the dearest route', () => {
  equal([0, 7, 99, 313, 320, 1012, 4300].map(roundedMax), [10, 10, 100, 320, 320, 1200, 4400]);
});
test('the cheapest dot, the cheapest portal dot and every other portal dot are marked', () => {
  const { dots } = dotStrip([...list, portal('Convera', 200)]);
  equal(dots.map((d) => [d.name, d.role]), [['Wise', 'best'], ['PayMyTuition', 'portal'], ['ICICI', ''], ['Convera', 'official']]);
  equal(dotStrip([portal('Flywire', 50, { badges: ['Cheapest'] }), route('ICICI', 313)]).dots[0].role, 'best');
});
test('only routes with a complete price are on the strip', () => {
  const { dots } = dotStrip([...list,
    route('No fee yet', 100, { feeKnown: false }),
    portal('No price', null),
    portal('Typed wrong', 90000, { suspicious: true }),
  ]);
  equal(dots.map((d) => d.name), ['Wise', 'PayMyTuition', 'ICICI']);
  equal(dotStrip([portal('No price', null)]), null);
});
test('a price just under the real rate sits at zero', () => {
  equal([extraCost(route('X', -3)), dotStrip([route('X', -3), route('Y', 50)]).dots[0].x], [0, 0]);
});
test('the gap runs from the cheapest dot to the portal dot, with the saving the rules allow', () => {
  const { gap } = dotStrip(list);
  near(gap.from, 36.875, 1e-6);
  near(gap.to, 46.875, 1e-6);
  equal(gap.label, 'CA$32');
  equal(dotStrip([wise({ roughSaving: true }), list[1]]).gap.label, 'about CA$32');
});
test('there is no gap when no saving is allowed', () => {
  const none = (changes) => dotStrip([wise({ badges: [], ...changes }), list[1]]).gap;
  equal([none({ unconfirmed: true }), none({ uncertain: true }), none({ savingCad: null }), none({ savingCad: -5 })], [null, null, null, null]);
});
test('the summary names the cheapest route and its saving', () => {
  const { title, cheapest, route: shown, saving } = summary(list);
  equal([title, cheapest, shown.name, saving], ['Wise', true, 'Wise', "CA$32 less than your school's portal"]);
  equal(summary([wise({ roughSaving: true }), list[1]]).saving, "About CA$32 less than your school's portal");
});
test('with no saving, the summary keeps the headline and shows no saving', () => {
  const unconfirmed = summary([wise({ unconfirmed: true, badges: [] }), list[1]]);
  equal([unconfirmed.title, unconfirmed.route.name, unconfirmed.saving], ['Cheapest option we can confirm: PayMyTuition', 'PayMyTuition', null]);
  const own = summary([portal('Flywire', 50, { badges: ['Cheapest'] }), route('ICICI', 313, { savingCad: -263 })]);
  equal([own.title, own.route.name, own.saving], ["Your school's portal is the cheapest option here.", 'Flywire', null]);
  const wrong = summary([portal('Your quote', 90000, { suspicious: true }), wise()]);
  equal([wrong.title, wrong.route, wrong.saving], ["Check the numbers in your school's quote", null, null]);
});

// The real data, to catch what made-up routes would hide.
const data = { rates, providers, live, portals, schools: schools.schools, usSchools: usSchools.schools };
const today = Object.keys(rates.days).sort().at(-1);
const everySearch = ['CAD', 'USD'].flatMap((dest) => {
  const view = dataFor(data, dest);
  return listedCorridors(view, today).flatMap(({ code }) => view.schools.map((school) => [`${school.id} from ${code}`, findRoutes({ ...view, school, corridor: code, cad: 10000, quote: null, today })]));
});
test('on the real data, every dot is on the line and the strip has every complete price', () => {
  for (const [name, routes] of everySearch) {
    const strip = dotStrip(routes);
    const complete = routes.filter((r) => r.total !== null && r.feeKnown && !r.suspicious).length;
    equal([name, strip?.dots.length ?? 0, (strip?.dots ?? []).every((d) => d.x >= 0 && d.x <= 100)], [name, complete, true]);
  }
});
test('on the real data, the strip and the summary show a saving only when the headline does', () => {
  for (const [name, routes] of everySearch) {
    const saves = headline(routes).startsWith('Save ');
    equal([name, Boolean(summary(routes).saving), Boolean(dotStrip(routes)?.gap)], [name, saves, saves]);
  }
});
test('each row of the list shows the price, its label and anything to watch out for', () => {
  const html = (r) => routeRow(r, 'INR').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const nyu = everySearch.find(([name]) => name === 'nyu from INR')[1];
  const rowOf = (test) => html(nyu.find(test));
  equal(rowOf((r) => r.name === 'Wise').includes('If your school takes eCheck/ACH'), true);
  equal(/\+US\$\d+ .*INR [\d,]+/.test(rowOf((r) => r.name === 'Convera')), true);
  equal(rowOf((r) => !r.feeKnown).includes('+ its fee'), true);
  for (const [, routes] of everySearch) for (const r of routes) equal(/undefined|null|NaN/.test(routeRow(r, 'INR')), false);
});

const words = (r, today) => routeRow(r, 'INR', '', today).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const wiseRow = { key: 'w', name: 'Wise', method: 'app', kind: 'own-account', priceType: 'daily', checked: '2027-01-01', arrival: { latest: '2027-01-08' }, total: 656350, feeKnown: true, cad: 10000, markup: 0.0118, dest: 'CAD', badges: [] };
test('a row says everything in one short line, and drops the year when it is this year', () => {
  equal(words(wiseRow, '2027-01-02').includes('Wise Transfer app · Jan 1 · by Jan 8 +CA$118 INR 6,56,350'), true);
  equal(words({ ...wiseRow, method: 'bank', priceType: 'published', checked: '2026-12-31' }, '2027-01-02').includes('Bank · Dec 31 · by Jan 8'), true);
});
test('a short row still says when a price is an estimate, a quote or unfinished', () => {
  for (const priceType of ['estimate', 'elsewhere', 'measured']) equal(words({ ...wiseRow, priceType }, '2027-01-02').includes('· Estimate ·'), true);
  equal(words({ ...wiseRow, priceType: 'yours', checked: null }, '2027-01-02').includes('· Your quote ·'), true);
  equal(words({ ...wiseRow, feeKnown: false, chargedIn: 'USD' }, '2027-01-02').includes('Before the cost of buying USD'), true);
});
test('every row has its full wording in the details', () => {
  for (const [, routes] of everySearch) for (const r of routes) {
    const details = routeCard(r, 'INR');
    for (const full of [escapeHtml(kindOf(r)).replaceAll('&#39;', "'"), priceTag(r)[0]]) equal([r.name, details.replaceAll('&#39;', "'").includes(full)], [r.name, true]);
    if (r.total !== null) equal([r.name, details.includes(home(r.total, 'INR'))], [r.name, true]);
  }
});

const everySchool = [...schools.schools, ...usSchools.schools];
test('every official portal has the badge and a black or blue dot, and no other route does', () => {
  for (const [name, routes] of everySearch) {
    const { officialChannels } = everySchool.find((s) => s.id === name.split(' ')[0]);
    const dots = dotStrip(routes)?.dots ?? [];
    for (const r of routes) {
      const official = officialChannels.includes(r.name);
      const role = dots.find((dot) => dot.key === r.key)?.role;
      equal([name, r.name, routeRow(r, 'INR').includes('>Official<')], [name, r.name, official]);
      if (role !== undefined && role !== 'best') equal([name, r.name, ['portal', 'official'].includes(role)], [name, r.name, official]);
    }
  }
});
test('a portal card links to the school payment page, and an own-account card says the school takes that payment', () => {
  const card = (search, test) => routeCard(everySearch.find(([name]) => name === search)[1].find(test), 'INR');
  const has = (html, part) => equal([part, html.replaceAll('&#39;', "'").includes(part)], [part, true]);
  const laurier = everySchool.find((s) => s.id === 'laurier');
  has(card('laurier from INR', (r) => r.kind === 'school'), `<a href="${laurier.source}" rel="noopener">One of Wilfrid Laurier University's official ways to pay</a>`);
  has(card('laurier from INR', (r) => r.name === 'Wise'), 'Wilfrid Laurier University accepts online banking bill payment.');
  has(card('columbia from INR', (r) => r.name === 'Wise'), 'Columbia University accepts eCheck/ACH from a US bank account.');
  const nyu = card('nyu from INR', (r) => r.name === 'Wise');
  has(nyu, 'Check that your school accepts eCheck/ACH');
  equal(nyu.includes('accepts eCheck/ACH from a US bank account.'), false); // not confirmed, so never stated
});
const cards = (search) => everySearch.find(([name]) => name === search)[1];
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replaceAll('&#39;', "'").replace(/\s+/g, ' ');
const cardOf = (search, name) => plain(routeCard(cards(search).find((r) => r.name === name), search.slice(-3)));
test('a delivery time from another school says so, and a school with its own uses that', () => {
  const at = (school) => cardOf(`${school} from INR`, 'PayMyTuition').match(/Delivery time from .*?(?=Real rate used)/)[0];
  equal(at('laurier').includes("Laurier's payment page"), true);
  equal(at('laurier').includes('may differ'), false);
  equal(at('mcmaster').includes("University of Manitoba . Your school's may differ."), true);
  equal(at('umanitoba').includes('may differ'), false);
});
test('cards name the provider, and say live only for a price fetched today', () => {
  const has = (html, part) => equal([part, html.includes(part)], [part, true]);
  has(cardOf('laurier from INR', 'State Bank of India'), "SBI's sending fee");
  has(cardOf('laurier from INR', 'BookMyForex'), "BookMyForex's sending fee");
  has(cardOf('laurier from INR', 'BookMyForex'), 'BookMyForex adds its own fee on top. Ask for it before you send.');
  const wise = cards('laurier from INR').find((r) => r.name === 'Wise');
  const line = (priceType) => plain(routeCard({ ...wise, priceType }, 'INR')).match(/(Live )?Wise price for a bank transfer, fetched/)[0];
  equal([line('live'), line('daily')].map((text) => text.startsWith('Live ')), [true, false]);
});
test('every card keeps to one name for the real rate', () => {
  for (const [name, routes] of everySearch) for (const r of routes) {
    const text = plain(routeCard(r, 'INR') + routeRow(r, 'INR'));
    equal([name, r.name, (text.match(/mid-market|true cost|hidden cost|\u2014/i) ?? text.match(/\bIts (own )?(sending )?fee/))?.[0]], [name, r.name, undefined]);
  }
});
test('a portal charged in another currency is not listed as having no published fee', () => {
  for (const [, routes] of everySearch) for (const { heading, routes: list } of groupRoutes(routes)) {
    for (const r of list) equal([heading === 'Charged in another currency'], [r.total !== null && Boolean(r.chargedIn)]);
  }
});
test('no route is ever called recommended', () => {
  for (const [, routes] of everySearch) for (const r of routes) equal(/recommend/i.test(routeRow(r, 'INR') + routeCard(r, 'INR')), false);
});

finish('strip');
