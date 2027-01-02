import { test, equal, finish } from './check.js';
import { optionLines } from '../portals.js';
import { findRoutes } from '../routes.js';
import { routeCard } from '../ui/route-card.js';

const today = '2026-12-31';
const option = (name, category, markup, changes = {}) => ({ option: name, category, markup, country: 'INR', currency: 'INR', date: today, ...changes });
const text = (lines) => lines.map((l) => [l.name, l.extra]);

test('options show what they cost on top of the cheapest', () => {
  const lines = optionLines([option('Bank transfer', 'bank_transfer', 0.015), option('Visa/Mastercard', 'card', 0.0455)], 10000);
  equal(text(lines), [['Bank transfer', 'Cheapest'], ['Card (Visa/Mastercard)', 'CA$305 more than bank transfer']]);
});
test('a name that already says what it is stays as it is', () => {
  const lines = optionLines([option('Online banking (EbixCash)', 'online_banking', 0.01), option('In person (Thomas Cook)', 'in_person', 0.01), option('PayPal', 'other', 0.05), option('Visa card in HKD', 'card', 0.06), option('PIX', 'online_banking', 0.07)], 10000);
  equal(text(lines), [
    ['Online banking (EbixCash)', 'Cheapest'], ['In person (Thomas Cook)', 'Same price'], ['PayPal', 'CA$400 more than online banking'],
    ['Visa card in HKD', 'CA$500 more than online banking'], ['Online banking (PIX)', 'CA$600 more than online banking'],
  ]);
});
test('another currency is not compared as if it were complete', () => {
  const lines = optionLines([option('Visa', 'card', 0.05), option('USD wire', 'bank_transfer', 0.02, { currency: 'USD' })], 10000);
  equal(lines[1].extra, "Charged in USD. Your bank's cost of buying USD comes on top");
});
test('an option checked on another day says so', () => {
  const lines = optionLines([option('Bank transfer', 'bank_transfer', 0.01), option('Visa', 'card', 0.05, { date: '2026-12-20' })], 10000);
  equal([lines[0].checked, lines[1].checked], [null, '2026-12-20']);
});

const checked = { sourceName: 'S', source: 'https://s', checked: today };
const search = {
  corridor: 'INR', cad: 10000, quote: null, today, live: {}, schools: [],
  rates: { sources: { x: { name: 'X', url: 'https://x' } }, days: { [today]: { source: 'x', INR: 65, USD: 0.7 } } },
  providers: { typicalDays: {}, taxes: [], liveProviders: [], wireCosts: { incoming: { cad: 15, ...checked }, intermediary: { usd: 25, ...checked } },
    providers: [{ currency: 'INR', name: 'ICICI', type: 'bank', availableToResidents: { value: true, ...checked }, markup: { value: 0.01, ...checked }, fee: { fixed: 0, percent: 0, ...checked } }] },
  portals: { notOffered: [], quotes: [{ ...option('<b>Visa</b>', 'card', 0.05), school: 'laurier', portal: 'PayMyTuition', country: 'INR', time: '10:00', cad: 10000 }, { ...option('Bank transfer', 'bank_transfer', 0.015), school: 'laurier', portal: 'PayMyTuition', country: 'INR', time: '10:00', cad: 10000 }] },
};
const cards = (changes) => findRoutes({ ...search, school: { id: 'laurier', name: 'Laurier', officialChannels: ['PayMyTuition'], acceptsCanadianBillPayment: true }, ...changes });
const has = (html, part) => equal([part, html.includes(part)], [part, true]);

test('nothing is called cheapest when every option is charged in a foreign currency', () => {
  const list = [option('Bank transfer (USD)', 'bank_transfer', 0.003, { currency: 'USD' }), option('Visa (USD)', 'card', 0.0275, { currency: 'USD' })];
  equal(optionLines(list, 10000, 'USD').map((line) => line.extra), ["Charged in USD. Your bank's cost of buying USD comes on top", 'US$245 more than bank transfer']);
});
test('the school card leads with the cheapest option and lists the rest', () => {
  const html = routeCard(cards().find((r) => r.kind === 'school'), 'INR');
  has(html, 'INR 6,59,750');
  has(html, 'CA$350 more than bank transfer');
  has(html, 'Checked by hand on Dec 31, 2026');
  equal(html.includes('<b>Visa</b>'), false);
});
test('UBC stays, says TransferMate is not checked, and claims no saving until a quote is typed', () => {
  const ubc = { id: 'ubc', name: 'University of British Columbia', officialChannels: ['TransferMate'], acceptsCanadianBillPayment: true };
  const list = cards({ school: ubc });
  const html = list.map((r) => routeCard(r, 'INR')).join('');
  has(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replaceAll('&#39;', "'"), "TransferMate prices aren't checked yet. Enter your own quote to compare.");
  equal([list.map((r) => r.name), html.includes('Save CA$'), html.includes('Save about')], [['ICICI', 'TransferMate'], false, false]);
  equal(list[0].total > 0, true);
  equal(cards({ school: ubc, quote: { total: 680000, fee: null } })[0].savingCad > 0, true);
});

test('a portal card keeps its measured markup apart from the tax, and names a tax that may be added', () => {
  const tax = (changes) => ({ ...search.providers, taxes: [{ currency: 'INR', kind: 'amount', name: 'Study fee', share: 0.03, note: 'N', ...checked, ...changes }] });
  const card = (changes) => routeCard(cards({ providers: tax(changes) }).find((r) => r.kind === 'school'), 'INR');
  has(card(), 'Study fee');
  has(card(), 'plus the 1.50% markup we saw');
  has(card(), 'CA$361 more than bank transfer');
  has(card({ separate: true }), 'May be added: about INR 19,792 Study fee.');
  has(card({ separate: true }), 'Not included above.');
});
test('a price before its own fee never says Save, but can say it costs more', () => {
  const [icici] = search.providers.providers;
  const card = (value) => routeCard(cards({ providers: { ...search.providers, providers: [{ ...icici, fee: null, markup: { ...icici.markup, value } }] } }).find((r) => r.name === 'ICICI'), 'INR');
  equal([card(0.001).includes('before its own fee'), card(0.001).includes('class="save"')], [true, false]);
  equal(card(0.00988).includes('About the same'), false);
  has(card(0.05), "more than your school's portal");
});
test('the markup line is a whole number and never negative', () => {
  const line = (total) => routeCard(cards({ quote: { total, fee: null } }).find((r) => r.kind === 'school'), 'INR').match(/Exchange-rate markup and fees.*?<dd>(.*?)<\/dd>/)[1];
  equal([line(650040.4), line(649000), line(660000)], ['INR 40', 'INR 0', 'INR 10,000']);
  has(routeCard(cards({ quote: { total: 649000, fee: null } }).find((r) => r.kind === 'school'), 'INR'), 'Slightly better than the mid-market rate');
});
test('India portal cards warn about taxes the bank adds', () => {
  const list = cards();
  const note = 'GST and TCS may be added by the bank later. Not included above.';
  for (const route of list) equal(routeCard(route, 'INR').includes(note), route.kind === 'school');
  equal(cards({ quote: { total: 680000, fee: null } }).some((r) => routeCard(r, 'INR').includes(note)), false);
});
test('a portal above 10% on every option explains the gap with official rates', () => {
  const note = 'Portals price at the market rate, which can be far from the official rate shown on rate sites.';
  const at = (...markups) => {
    const quotes = markups.map((m, i) => ({ ...search.portals.quotes[0], option: `Way ${i}`, markup: m }));
    return routeCard(cards({ portals: { quotes, notOffered: [] } }).find((r) => r.kind === 'school'), 'INR').includes(note);
  };
  equal([at(0.13, 0.4), at(0.05, 0.14), at(0.1)], [true, false, false]);
});

test('the lines of the breakdown add up to the total, to the last rupee', () => {
  const amount = (text) => Number(text.replace(/[^\d]/g, ''));
  for (const total of [658350.4, 658350.6, 663000.49, 701234.5]) for (const fee of [null, 7673.7]) {
    const html = routeCard(cards({ quote: { total, fee } }).find((r) => r.kind === 'school'), 'INR');
    const lines = [...html.split('Where the money goes')[1].split('</dl>')[0].matchAll(/<dd>(.*?)<\/dd>/g)].map((m) => amount(m[1]));
    const sum = lines.pop();
    equal([total, fee, lines.reduce((a, b) => a + b, 0)], [total, fee, sum]);
  }
});

finish('route-card');
