import { test, equal, near, finish } from './check.js';
import * as math from '../math.js';

test('fair cost is CAD times the mid-market rate', () => near(math.fairCost(1000, 65), 65000));
test('markup is how far the total sits above fair cost', () => near(math.markup(66950, 1000, 65), 0.03));
test('markup is negative when the quote beats mid-market', () => near(math.markup(64350, 1000, 65), -0.01));
test('hidden cost in CAD is CAD times markup', () => near(math.trueCost({ total: 66950, cad: 1000, mid: 65 }).extraCad, 30));

test('true cost splits a known fee from the exchange markup', () => {
  const cost = math.trueCost({ total: 66950, cad: 1000, mid: 65, fee: 650 });
  near(cost.feeCad, 10);
  near(cost.exchangeCad, 20);
  near(cost.extraCad, 30);
});
test('fee and exchange parts are null when the fee is unknown', () => {
  const cost = math.trueCost({ total: 66950, cad: 1000, mid: 65 });
  equal([cost.feeCad, cost.exchangeCad], [null, null]);
});
test('a fee of zero counts as known', () => {
  const cost = math.trueCost({ total: 66950, cad: 1000, mid: 65, fee: 0 });
  equal(cost.feeCad, 0);
  near(cost.exchangeCad, 30);
});
test('missing or zero inputs give null, not Infinity', () => {
  equal(math.trueCost({ total: 100, cad: 0, mid: 65 }), null);
  equal(math.trueCost({ total: 100, cad: 10, mid: null }), null);
  equal(math.trueCost({ total: 0, cad: 10, mid: 65 }), null);
});

test('amounts accept Western and Indian commas', () => {
  equal(math.parseAmount('1,345,000.50'), 1345000.5);
  equal(math.parseAmount('13,45,000'), 1345000);
  equal(math.parseAmount(' 20 000 '), 20000);
});
test('several dots are read as thousands separators', () => equal(math.parseAmount('350.000.000'), 350000000));
test('text, negatives and blanks are not amounts', () => {
  for (const bad of ['', 'abc', '-5', '12abc', null]) equal(math.parseAmount(bad), null);
});
test('an implausible markup is flagged as a likely typo', () => {
  equal([-0.2, -0.02, 0.04, 0.6].map(math.looksWrong), [true, false, false, true]);
});

finish('math');
