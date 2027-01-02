import { test, equal, finish } from './check.js';
import { examples, tidyAmount } from '../quotes.js';
import { preview, usNote } from '../ui/preview.js';

test('an empty field shows an example in the right currency', () => {
  equal(examples(66.34, 'INR'), { total: 'e.g. 6,63,000', rate: 'e.g. 67.335', fee: 'e.g. 1,660' });
  equal(examples(18069, 'VND').total, 'e.g. 181,000,000');
  equal(examples(null, ''), { total: 'e.g. 10,000', rate: 'e.g. 1.25', fee: 'e.g. 20' }); // no country chosen yet
});
test('a typed amount is grouped the way its currency is, and never changes value', () => {
  equal([tidyAmount('663000', 'INR'), tidyAmount('1234567.5', 'CNY'), tidyAmount('10,000', 'CAD')], ['6,63,000', '1,234,567.5', '10,000']);
  equal([tidyAmount('', 'INR'), tidyAmount('12 dollars', 'CAD'), tidyAmount('1.005', 'CAD')], ['', '12 dollars', '1.005']); // left alone
});
test('a tool says what it will show, and that it only covers Canada when you study in the US', () => {
  const html = preview('Start here.', ['One', 'Two']);
  equal(["What you'll see", 'Start here.', '<li>One</li>', '<li>Two</li>'].every((part) => html.includes(part)), true);
  equal([usNote('CAD', 'Only Canada.'), usNote('USD', 'Only Canada.').includes('Only Canada.')], ['', true]);
});

finish('forms');
