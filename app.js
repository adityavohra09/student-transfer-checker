// Starts the page. Each feature is set up from its own file in ui/.
import { loadAnalytics } from './analytics.js';
import { dataFor } from './destinations.js';
import { setupShare } from './ui/share.js';
import { setupSearch } from './ui/search.js';
import { setupResults } from './ui/results.js';
import { setupReceipt } from './ui/receipt.js';
import { setupMethods } from './ui/methods.js';
import { setupYear } from './ui/year.js';
import { setupSavings } from './ui/savings.js';
import { setupSchoolPages } from './ui/school-pages.js';
import { setupAbout } from './ui/about.js';
import { setupGuides } from './ui/guides.js';
import { setupGlobe } from './ui/globe.js';
import { setupRows } from './ui/rows.js';
import { setupViews } from './ui/views.js';

loadAnalytics();
setupShare();
setupRows();
setupViews();

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

try {
  const [schoolData, usSchoolData, rates, providers, live, portals, { guides }] = await Promise.all([
    loadJson('data/schools.json'),
    loadJson('data/us-schools.json'),
    loadJson('data/rates.json'),
    loadJson('data/providers.json'),
    loadJson('data/live-quotes.json'),
    loadJson('data/portal-quotes.json'),
    loadJson('data/guides.json'),
  ]);
  const data = { rates, providers, live, portals, guides, schools: schoolData.schools, usSchools: usSchoolData.schools };
  const views = { CAD: dataFor(data, 'CAD'), USD: dataFor(data, 'USD') };
  const showSchool = setupSearch(views);
  setupResults(schoolData, views);
  setupReceipt(views.CAD);
  setupMethods(schoolData);
  setupYear();
  setupSavings();
  setupSchoolPages(data, showSchool);
  setupAbout(data);
  setupGuides(guides);
  setupGlobe(views);
} catch (error) {
  console.error(error);
  document.getElementById('load-error').hidden = false;
} finally {
  document.documentElement.classList.remove('opening', 'filling'); // see index.html
}
