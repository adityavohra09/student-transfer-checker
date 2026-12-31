import { test, equal, finish } from './check.js';
import { CORRIDORS, findCorridor } from '../corridors.js';

test('covers the seven launch currencies', () => {
  equal(CORRIDORS.map((c) => c.code), ['INR', 'CNY', 'NGN', 'PKR', 'AED', 'KES', 'VND']);
});
test('every country rule links to an https source', () => {
  for (const { rule } of CORRIDORS) if (rule) equal(rule.source.startsWith('https://'), true);
});
test('India, China and Nigeria carry a rule', () => {
  equal(CORRIDORS.filter((c) => c.rule).map((c) => c.code), ['INR', 'CNY', 'NGN']);
});
test('only Nigeria is marked as uncertain for the transfer-app route', () => {
  equal(CORRIDORS.filter((c) => c.appRouteUncertain), [findCorridor('NGN')]);
});

finish('corridors');
