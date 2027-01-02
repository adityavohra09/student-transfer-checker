import { test, equal, finish } from './check.js';
import { receiptMessage } from '../receipt.js';

test('says how much was lost over the real rate', () => equal(receiptMessage({ extraCad: 709.2, markup: 0.0354 }).headline, 'You paid CA$709 more than the real rate.'));
test('does not invent a loss when the rate was at or below mid-market', () => {
  equal(receiptMessage({ extraCad: -20, markup: -0.001 }).headline, 'You paid nothing over the real rate.');
  equal(receiptMessage({ extraCad: 0.001, markup: 0 }).headline, 'You paid nothing over the real rate.');
});
test('likely typos ask for a check instead of an answer', () => {
  equal(receiptMessage({ extraCad: 9000, markup: 0.9 }).kind, 'check');
});
test('no reference rate is explained', () => equal(receiptMessage(null).kind, 'no-rate'));

finish('receipt');
