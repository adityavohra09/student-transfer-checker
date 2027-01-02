import { test, equal, finish } from './check.js';
import { CORRIDORS } from '../corridors.js';

test('covers every country we have researched', () => {
  equal(CORRIDORS.map((c) => c.code), ['INR', 'CNY', 'NGN', 'PHP', 'EUR', 'NPR', 'VND', 'DZD', 'BDT', 'MXN', 'USD', 'KRW', 'GHS', 'UAH', 'BRL', 'COP', 'MAD', 'HKD', 'XAF', 'PKR', 'AED', 'KES']);
});
test('every country rule has a short label, a full text and an https source', () => {
  for (const { rule } of CORRIDORS) {
    if (rule) equal([Boolean(rule.short), Boolean(rule.text), rule.source.startsWith('https://')], [true, true, true]);
  }
});
test('Nigeria and Pakistan warn about tuition going through your own account', () => {
  equal(CORRIDORS.filter((c) => c.ownAccountWarning).map((c) => c.code), ['NGN', 'PKR']);
});
test('sanctioned countries are never listed', () => {
  for (const name of ['Iran', 'Cuba', 'North Korea', 'Russia', 'Syria']) equal(CORRIDORS.some((c) => c.country === name), false);
});

test('India portal prices say what may be added later', () => {
  equal(CORRIDORS.find((c) => c.code === 'INR').portalNote, 'GST and TCS may be added by the bank later. Not included above.');
});

test('the note about India agrees with the totals, which leave GST out', () => {
  const { text } = CORRIDORS.find((c) => c.code === 'INR').rule;
  equal([/We also add/.test(text), /GST/.test(text), /not in any total/.test(text)], [false, true, true]);
});

finish('corridors');
