import { test, equal, near, finish } from './check.js';
import { buildOption } from '../options.js';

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

finish('options');
