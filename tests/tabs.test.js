import { test, equal, finish } from './check.js';
import { cardAnswer } from '../ui/methods.js';
import { receiptAnswer } from '../ui/receipt.js';
import { yearAnswer } from '../ui/year.js';
import { schoolItem } from '../ui/school-pages.js';
import { searchSchools } from '../schools.js';
import { workedExample } from '../ui/about.js';
import schools from '../data/schools.json' with { type: 'json' };
import usSchools from '../data/us-schools.json' with { type: 'json' };

const text = (html) => html.replace(/<[^>]+>/g, '').replaceAll('&#39;', "'").replaceAll('&quot;', '"').replace(/\s+/g, ' ');
const has = (html, ...parts) => { for (const part of parts) equal([part, text(html).includes(part)], [part, true]); };
const school = (id) => schools.schools.find((s) => s.id === id);

const receipt = (changes = {}) => receiptAnswer({
  quote: { total: 663000, provider: 'PayMyTuition', date: '2027-01-01', time: '' }, amount: 10000, currency: 'INR', firstDay: '2026-01-01', country: 'India', next: null,
  reference: { mid: 64.5519, date: '2027-01-01', source: { url: 'https://s', name: 'S' } }, cost: { markup: 0.0271, extraCad: 271, extraHome: 17481 }, ...changes,
});
test('a receipt shows what was paid over the real rate, with the rate and its source', () => {
  has(receipt(), 'You paid CA$271 more than the real rate.', "That's a 2.71% markup on what arrived.", 'INR 6,45,519', 'INR 6,63,000', 'PayMyTuition', 'Jan 1, 2027', '1 CAD = 64.552 INR', 'includes any fees', 'one rate per day');
});
test('a receipt points to the cheapest route only when we have compared one', () => {
  has(receipt(), "See today's routes from India");
  equal(text(receipt()).includes('cheapest route'), false);
  has(receipt({ next: { name: 'Wise', cad: 10000, markup: 0.0118 } }), 'the cheapest route from India today is Wise, CA$118 over the real rate');
});
test('a receipt with nothing over the real rate, a strange total or no rate keeps its wording', () => {
  has(receipt({ cost: { markup: 0, extraCad: 0 } }), 'You paid nothing over the real rate.');
  has(receipt({ cost: { markup: 5, extraCad: 50000 } }), 'These numbers are far from the real rate.', 'missing or extra zeros');
  has(receipt({ cost: null, reference: null }), "We don't have a real rate for that date.", 'Jan 1, 2026');
});
test('the card answer adds the school fee and the foreign fee', () => {
  has(cardAnswer(school('uoft'), 10000, 0.035, '2026-12-31'), 'A credit card adds CA$600 to a CA$10,000 payment.', 'No card fee', '2.50%', '3.50%', 'School rule: "2.5% fee"');
});
test('schools that refuse cards, or do not say, keep their wording', () => {
  has(cardAnswer(school('laurier'), 10000, 0, '2026-12-31'), "Wilfrid Laurier University doesn't take credit cards for tuition.", 'School rule');
  has(cardAnswer(school('western'), 10000, 0, '2026-12-31'), "We don't know Western University's card fee.");
});
test('the year answer shows the cost, the alternative and every amount', () => {
  const html = yearAnswer({ tuition: 40000, gic: 20000, rent: 0, living: 500, months: 8 }, 0.015, 0.0118);
  has(html, 'The exchange-rate markup takes about CA$960 of your year.', "With the cheapest other route (1.18%) it's CA$755. You save CA$205.", 'Sent this year', 'CA$64,000', 'every transfer costs the same percentage');
  equal(text(html).includes('Rent'), false);
  has(yearAnswer({ tuition: 40000, gic: 0, rent: 0, living: 0, months: 8 }, null, null), 'CA$40,000', 'Compare your options first');
});
test('a school row shows its rules', () => {
  const html = schoolItem(school('mcmaster'));
  has(html, 'McMaster University', 'Convera, PayMyTuition', 'Accepted', '2.25% fee', 'CA$100');
  equal(html.includes('href="#mcmaster"'), true);
  has(schoolItem(usSchools.schools.find((s) => s.usBankPayment === true)), 'eCheck/ACH', 'Accepted');
  has(schoolItem(usSchools.schools.find((s) => s.usBankPayment === null)), 'Not confirmed');
  for (const s of [...schools.schools, ...usSchools.schools]) equal([s.id, /undefined|null/.test(schoolItem(s))], [s.id, false]);
});
test('school search finds names, common names and accents', () => {
  const ids = (words, list = schools.schools) => searchSchools(list, words).map((s) => s.id);
  equal([ids('ottawa'), ids('UofT'), ids('montreal'), ids('zzz')], [['uottawa'], ['uoft'], ['umontreal'], []]);
  equal(ids('').length, schools.schools.length);
});
test('the worked example uses a real price, or is left out', () => {
  const live = { quotes: { INR: { Wise: { points: [{ cad: 10000, total: 653158, mid: 64.5519, date: '2027-01-01' }] } } } };
  has(workedExample(live), 'Example: CA$10,000 from India with Wise on Jan 1, 2027', 'INR 6,53,158', 'INR 6,45,519', '1.18%', '(amount × real rate)');
  equal(workedExample({ quotes: {} }), '');
  const close = { quotes: { INR: { Wise: { points: [{ cad: 10000, total: 656350.4, mid: 64.86766, date: '2027-01-01' }] } } } };
  has(workedExample(close), 'INR 6,56,350', 'INR 6,48,677', 'INR 7,673'); // the lines add up, as in the details
});

finish('tabs');
