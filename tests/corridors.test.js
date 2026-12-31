import { test, equal, finish } from './check.js';
import { CORRIDORS, findCorridor, RESTRICTED, isRestricted } from '../corridors.js';

test('covers the ten currencies', () => {
  equal(CORRIDORS.map((c) => c.code), ['INR', 'CNY', 'NGN', 'PKR', 'AED', 'KES', 'VND', 'PHP', 'NPR', 'BDT']);
});
test('every country rule has a short label, a full text and an https source', () => {
  for (const { rule } of CORRIDORS) {
    if (rule) equal([Boolean(rule.short), Boolean(rule.text), rule.source.startsWith('https://')], [true, true, true]);
  }
});
test('Nigeria and Pakistan warn about tuition going through your own account', () => {
  equal(CORRIDORS.filter((c) => c.ownAccountWarning).map((c) => c.code), ['NGN', 'PKR']);
});
test('countries that payment services refuse are never treated as a corridor', () => {
  equal(RESTRICTED.includes('Iran'), true);
  equal([isRestricted('Iran'), isRestricted('INR')], [true, false]);
  equal(findCorridor('Iran'), undefined);
});

finish('corridors');
