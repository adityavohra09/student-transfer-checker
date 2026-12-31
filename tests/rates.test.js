import { test, equal, finish } from './check.js';
import { rateOn } from '../rates.js';

const rates = {
  sources: { a: { name: 'Source A', url: 'https://a.example' } },
  days: {
    '2026-12-01': { source: 'a', INR: 60 },
    '2026-12-20': { source: 'a', INR: 64 },
    '2026-12-21': { source: 'a', INR: 65 },
  },
};

test('uses the rate for the exact date', () => {
  equal(rateOn(rates, 'INR', '2026-12-20'), { mid: 64, date: '2026-12-20', source: { name: 'Source A', url: 'https://a.example' } });
});
test('a missing day uses the closest earlier one, and says which', () => equal(rateOn(rates, 'INR', '2026-12-24').date, '2026-12-21'));
test('never uses a rate from after the quote', () => equal(rateOn(rates, 'INR', '2026-11-30'), null));
test('does not stretch an old rate past a week', () => {
  equal(rateOn(rates, 'INR', '2026-12-08').date, '2026-12-01');
  equal(rateOn(rates, 'INR', '2026-12-09'), null);
});
test('an unknown currency has no rate', () => equal(rateOn(rates, 'XXX', '2026-12-20'), null));

finish('rates');
