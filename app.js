// Starts the page. Each feature is set up from its own file in ui/.
import { loadAnalytics } from './analytics.js';
import { setupShare } from './ui/share.js';
import { setupPayment } from './ui/setup.js';
import { setupCompare } from './ui/compare.js';
import { setupReceipt } from './ui/receipt.js';
import { setupMethods } from './ui/methods.js';
import { setupYear } from './ui/year.js';
import { setupSavings } from './ui/savings.js';
import { setupSchoolPages } from './ui/school-pages.js';

loadAnalytics();
setupShare();

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

try {
  const [schoolData, rates, quoteData] = await Promise.all([
    loadJson('data/schools.json'),
    loadJson('data/rates.json'),
    loadJson('data/quotes.json'),
  ]);
  setupPayment(schoolData, rates);
  const getOptions = setupCompare(schoolData, rates, quoteData.quotes);
  setupReceipt(rates);
  setupMethods(schoolData);
  setupYear(getOptions);
  setupSavings(getOptions);
  setupSchoolPages(schoolData);
} catch (error) {
  console.error(error);
  document.getElementById('load-error').hidden = false;
}
