// Starts the page. Each feature is set up from its own file in ui/.
import { setupPayment } from './ui/setup.js';
import { setupCompare } from './ui/compare.js';
import { setupReceipt } from './ui/receipt.js';
import { setupMethods } from './ui/methods.js';
import { setupYear } from './ui/year.js';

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
} catch (error) {
  console.error(error);
  document.getElementById('load-error').hidden = false;
}
