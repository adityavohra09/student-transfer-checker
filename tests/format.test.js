import { test, equal, finish } from './check.js';
import { cad, exampleTotal, home, percent, day, number, rate, shortDay, possessive } from '../format.js';

test('Canadian dollars are labelled and rounded to the dollar', () => equal(cad(1234.6), 'CA$1,235'));
test('small Canadian amounts keep cents', () => equal(cad(12.345), 'CA$12.35'));
test('negative amounts keep their sign in front', () => equal(cad(-250), '-CA$250'));
test('home currency shows its code', () => equal(home(1345000, 'INR'), 'INR 13,45,000'));
test('India, Nepal and Bangladesh group digits in lakhs, every other currency in thousands', () => {
  equal([home(656350, 'INR'), home(1234567, 'NPR'), home(1234567, 'BDT')], ['INR 6,56,350', 'NPR 12,34,567', 'BDT 12,34,567']);
  for (const code of ['PKR', 'CNY', 'VND', 'KRW', 'EUR', 'AED', 'USD', 'NGN']) equal(home(1234567, code), `${code} 1,234,567`);
  equal([home(12.5, 'INR'), number(99999, 'INR'), number(100000, 'INR')], ['INR 12.5', '99,999', '1,00,000']);
});
test('a short date drops the year when it is this year, or so near that it is obvious', () => {
  equal([shortDay('2027-01-08', '2027-01-02'), shortDay('2026-12-31', '2027-01-02'), shortDay('2027-01-05', '2026-12-30')], ['Jan 8', 'Dec 31', 'Jan 5']);
  equal(shortDay('2026-05-01', '2027-01-02'), 'May 1, 2026');
});
test('an example total is a round number in the right currency', () => equal([exampleTotal(66.34, 'INR'), exampleTotal(18069, 'VND'), exampleTotal(0.62, 'EUR')], ['6,63,000', '181,000,000', '6,200']));
test('a tiny negative amount is shown as zero, without a minus sign', () => equal([home(-0.0004, 'INR'), home(-120, 'INR')], ['INR 0', 'INR -120']));
test('percent keeps one or two useful digits', () => equal([percent(0.0312), percent(-0.004)], ['3.12%', '-0.40%']));
test('dates do not shift with the time zone', () => equal(day('2026-12-31'), 'Dec 31, 2026'));

test('rates show five digits at any size', () => equal([rate(2.547279), rate(18069.11)], ['2.5473', '18,069']));

test('a name gets its apostrophe, and long names use their initials', () => {
  equal(['Wise', 'BNP Paribas', 'State Bank of India', 'Diamond Trust Bank (DTB)', 'ICBC (Asia)'].map(possessive), ["Wise's", "BNP Paribas'", "SBI's", "DTB's", "ICBC (Asia)'s"]);
});

finish('format');
