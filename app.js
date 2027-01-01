// Starts the page. Each feature is set up from its own file in ui/.
import { loadAnalytics } from './analytics.js';
import { setupShare } from './ui/share.js';
import { setupSearch } from './ui/search.js';
import { setupResults } from './ui/results.js';
import { setupReceipt } from './ui/receipt.js';
import { setupMethods } from './ui/methods.js';
import { setupYear } from './ui/year.js';
import { setupSavings } from './ui/savings.js';
import { setupSchoolPages } from './ui/school-pages.js';
import { setupViews } from './ui/views.js';

loadAnalytics();
setupShare();
setupViews();

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

try {
  const [schoolData, rates, providers, live, portals] = await Promise.all([
    loadJson('data/schools.json'),
    loadJson('data/rates.json'),
    loadJson('data/providers.json'),
    loadJson('data/live-quotes.json'),
    loadJson('data/portal-quotes.json'),
  ]);
  const data = { rates, providers, live: live.quotes, portals: portals.CAD, schools: schoolData.schools };
  setupSearch(schoolData, data);
  setupResults(schoolData, data);
  setupReceipt(data);
  setupMethods(schoolData);
  setupYear();
  setupSavings();
  setupSchoolPages(schoolData);
} catch (error) {
  console.error(error);
  document.getElementById('load-error').hidden = false;
}
