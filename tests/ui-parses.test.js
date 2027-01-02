import { test, equal, finish } from './check.js';
import { setupSearch } from '../ui/search.js';
import { setupResults } from '../ui/results.js';
import { setupReceipt } from '../ui/receipt.js';
import { setupYear } from '../ui/year.js';
import { setupMethods } from '../ui/methods.js';
import { setupSavings } from '../ui/savings.js';
import { setupSchoolPages } from '../ui/school-pages.js';
import { setupShare } from '../ui/share.js';
import { setupCombobox } from '../ui/combobox.js';
import { setupViews } from '../ui/views.js';

test('every part of the page loads without a syntax error', () => {
  const parts = [setupSearch, setupResults, setupReceipt, setupYear, setupMethods, setupSavings, setupSchoolPages, setupShare, setupCombobox, setupViews];
  equal(parts.every((part) => typeof part === 'function'), true);
});

finish('ui');
