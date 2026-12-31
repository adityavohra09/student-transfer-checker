import { test, equal, near, finish } from './check.js';
import { buildOption, pickReferenceQuotes, compareOptions, sortOptions, possibleSaving } from '../options.js';

const rates = { sources: { a: { name: 'A', url: 'https://a.example' } }, days: { '2026-12-30': { source: 'a', INR: 65 } } };
const quote = { provider: 'Convera', kind: 'school', currency: 'INR', cad: 1000, total: 66950, fee: 650, date: '2026-12-30', time: null, days: null };
const context = { cad: 1000, rates, today: '2026-12-31' };

test('an option carries its fee, exchange markup, total cost and CAD delivered', () => {
  const option = buildOption(quote, context);
  near(option.cost.feeCad, 10);
  near(option.cost.exchangeCad, 20);
  near(option.cost.extraCad, 30);
  equal([option.cadDelivered, option.total, option.estimated], [1000, 66950, false]);
});
test('a quote for another amount is scaled and marked as an estimate', () => {
  const option = buildOption(quote, { ...context, cad: 2000 });
  equal([option.total, option.estimated], [133900, true]);
  near(option.cost.extraCad, 60);
});
test('without a rate for the date there is no cost, rather than a wrong one', () => {
  equal(buildOption({ ...quote, date: '2026-01-01' }, context).cost, null);
});
test('likely typos are flagged', () => {
  equal([66950, 6695, 669500].map((total) => buildOption({ ...quote, total, fee: null }, context).suspicious), [false, true, true]);
});

const wise = { provider: 'Wise', kind: 'alternative', currency: 'INR', cad: 1000, total: 65650, fee: null, date: '2026-12-30', time: null, days: { min: 1, max: 2 } };
const slow = { ...wise, provider: 'Bank wire', total: 67600, days: { min: 3, max: 5 } };

test('reference quotes: newest per provider, then closest amount', () => {
  const list = [
    { ...wise, date: '2026-12-20', cad: 1000 },
    { ...wise, date: '2026-12-27', cad: 5000 },
    { ...wise, date: '2026-12-27', cad: 20000 },
    { ...wise, currency: 'CNY', date: '2026-12-30' },
  ];
  equal(pickReferenceQuotes(list, 'INR', 6000).map((q) => [q.date, q.cad]), [['2026-12-27', 5000]]);
});
test("a person's own quote replaces our reference quote for that provider", () => {
  const mine = { ...wise, total: 66000, id: 1 };
  const options = compareOptions({ ...context, corridor: 'INR', userQuotes: [mine], referenceQuotes: [wise, slow] });
  equal(options.map((o) => [o.provider, o.total, o.isUserQuote]), [['Wise', 66000, true], ['Bank wire', 67600, false]]);
});
const compare = (quotes, extra = {}) => compareOptions({ ...context, corridor: 'INR', userQuotes: quotes, referenceQuotes: [], ...extra });

test('the cheapest option is highlighted', () => {
  equal(compare([quote, wise, slow]).filter((o) => o.cheapest).map((o) => o.provider), ['Wise']);
});
test('one option alone is not called cheapest', () => equal(compare([quote]).some((o) => o.cheapest), false));
test('a likely typo is never the cheapest', () => {
  equal(compare([quote, slow, { ...wise, total: 6500 }]).filter((o) => o.cheapest).map((o) => o.provider), ['Convera']);
});
test('a route that may not be allowed is never the cheapest', () => {
  equal(compare([quote, wise], { appRouteUncertain: true }).map((o) => [o.uncertain, o.cheapest]), [[false, false], [true, false]]);
});
test('sorts by cost, speed and method, with unknowns last', () => {
  const options = compare([quote, wise, slow, { ...slow, provider: 'Remitly', date: '2025-01-01', days: null }]);
  const names = (by) => sortOptions(options, by).map((o) => o.provider);
  equal(names('cost'), ['Wise', 'Convera', 'Bank wire', 'Remitly']);
  equal(names('speed').slice(0, 2), ['Wise', 'Bank wire']);
  equal(names('method'), ['Convera', 'Bank wire', 'Remitly', 'Wise']);
});
test('possible saving is the school quote minus the best trusted alternative', () => {
  near(possibleSaving(compare([quote, wise, slow])), 20);
  equal(possibleSaving(compare([quote])), null);
  equal(possibleSaving(compare([wise, slow])), null);
  equal(possibleSaving(compare([quote, slow])), null);
});

test('prices older than two weeks are marked old and not recommended', () => {
  const aged = compare([quote, slow, wise], { today: '2027-01-14' });
  equal(aged.map((o) => o.old), [true, true, true]);
  equal(aged.some((o) => o.cheapest), false);
});
test('a price is not old at exactly two weeks', () => equal(buildOption(quote, { ...context, today: '2027-01-13' }).old, false));

test('a likely typo does not sort to the top as the lowest cost', () => {
  const options = compare([quote, wise, { ...slow, total: 1300 }]);
  equal(sortOptions(options, 'cost').map((o) => o.provider), ['Wise', 'Convera', 'Bank wire']);
});

finish('options');
