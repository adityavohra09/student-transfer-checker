import { test, equal, finish } from './check.js';
import { presetHint, presetsFor } from '../presets.js';
import { gapList } from '../ui/results.js';
import { schoolCard } from '../ui/school-card.js';
import { schoolItem } from '../ui/school-pages.js';

const text = (html) => html.replace(/<[^>]+>/g, ' ').replaceAll('&#39;', "'").replace(/\s+/g, ' ');
const has = (html, part) => equal([part, text(html).includes(part)], [part, true]);
const school = { id: 'purdue', name: 'Purdue', officialChannels: ['Flywire', 'TransferMate'], usBankPayment: null, source: 'https://p', lastChecked: '2026-12-31', notes: 'A note.' };

test('a US school card shows its portals and whether eCheck/ACH is confirmed', () => {
  has(schoolCard(school), 'Flywire, TransferMate');
  has(schoolCard(school), 'Not confirmed yet. Ask the school');
  has(schoolCard({ ...school, usBankPayment: true }), 'Accepted from a US bank account');
  has(schoolCard({ ...school, recheck: 'May be old.' }), 'May be old.');
  equal(/Canadian|undefined/.test(schoolCard(school)), false);
});
test('a school with only a wire says so', () => {
  has(schoolCard({ ...school, officialChannels: [], directWire: 'International wire through Texas Global' }), 'International wire through Texas Global');
});
test('a Canadian school card is unchanged', () => {
  const html = schoolCard({ id: 'x', name: 'X', officialChannels: ['Flywire'], acceptsCanadianBillPayment: true, wireAccepted: null, canadianCreditCard: 'Not accepted', source: 'https://x' }, '2026-12-31');
  for (const part of ['Online banking bill payment', 'Direct wire transfer', 'Credit card', 'Checked Dec 31, 2026']) has(html, part);
});
test('the school list shows portals and, for US schools, the source', () => {
  equal(schoolItem(school).includes('href="https://p"'), true);
  has(schoolItem(school), 'Flywire, TransferMate');
});
test('the GIC amount is only offered for Canada', () => {
  equal(presetsFor('USD').map((p) => p.id), ['deposit', 'tuition', 'living', 'custom']);
  equal(presetsFor('CAD').length, 5);
  equal(presetHint('custom', 'USD'), 'Type the amount you need to arrive in the United States.');
  equal(presetHint('custom', 'CAD'), 'Type the amount you need to arrive in Canada.');
});
test('the gaps list what is missing for the chosen destination', () => {
  const where = { source: 'https://s', checked: '2026-12-31' };
  const providers = {
    providers: [{ currency: 'INR', name: 'SBI', markup: {}, usd: {} }, { currency: 'INR', name: 'ICICI', markup: {} }, { currency: 'CNY', name: 'BOC', markup: {} }],
    noPrice: [{ currency: 'INR', name: 'HDFC', why: 'No CAD rate.', ...where }, { currency: 'INR', name: 'Axis', why: 'No USD rate.', dest: 'USD', ...where }, { currency: 'INR', name: 'Wise', why: 'Closed.', dest: 'all', ...where }],
  };
  equal(gapList(providers, 'INR', 'CAD').map((g) => g.name), ['HDFC', 'Wise']);
  equal(gapList(providers, 'INR', 'USD').map((g) => [g.name, g.why]), [['Axis', 'No USD rate.'], ['Wise', 'Closed.'], ['ICICI', "We haven't confirmed a US dollar rate yet."]]);
});

test('a bank with only a US dollar rate is a gap for Canada, not for the US', () => {
  const providers = { noPrice: [], providers: [{ currency: 'GHS', name: 'CalBank', markup: null, usd: {} }] };
  equal(gapList(providers, 'GHS', 'USD'), []);
  equal(gapList(providers, 'GHS', 'CAD').map((g) => [g.name, g.why]), [['CalBank', "We haven't confirmed a Canadian dollar rate yet."]]);
});

finish('us-page');
