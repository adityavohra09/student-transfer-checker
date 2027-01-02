import { test, equal, finish } from './check.js';
import { pageTitle, TABS, viewOf } from '../ui/views.js';

test('every tab and every school has its own title, and a tab wins over a school', () => {
  const titles = ['search', ...TABS].map((view) => pageTitle(view, ''));
  equal(new Set(titles).size, TABS.length + 1);
  equal(titles.every((title) => title.includes('Clorne')), true);
  equal(pageTitle('search', 'York University'), 'York University: what paying from abroad really costs | Clorne');
  equal(pageTitle('receipt', 'York University'), pageTitle('receipt', ''));
});

test('a link to a section of a tab opens that tab', () => {
  const tabOf = (id) => ({ 'about-sum': 'about', 'receipt-title': 'receipt' })[id];
  equal(['', 'about', 'about-sum', 'laurier', 'form-title'].map((hash) => viewOf(hash, tabOf)), ['search', 'about', 'about', 'search', 'search']);
});

finish('titles');
