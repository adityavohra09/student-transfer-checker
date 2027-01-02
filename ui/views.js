// Shows one tab at a time, following the address (#receipt, #year and so on).
// Anything else, including school links like #laurier, is the main search page.
import { byId } from '../html.js';

export const TABS = ['receipt', 'methods', 'year', 'schools', 'about'];
// Pages of their own, listed on the How it works tab.
export const GUIDES = { 'pay-from-nigeria': 'Nigeria', 'pay-from-pakistan': 'Pakistan', 'pay-from-algeria': 'Algeria', 'pay-from-cameroon': 'Cameroon' };
const PAGES = [...TABS, ...Object.keys(GUIDES)];

const HOME_TITLE = 'Clorne: what paying tuition from abroad really costs'; // the same as in index.html
const TITLES = {
  receipt: 'Check your tuition payment receipt | Clorne',
  methods: 'Bank transfer or credit card for tuition? | Clorne',
  year: 'Your full-year money map | Clorne',
  schools: 'Tuition payment rules by school | Clorne',
  about: 'How Clorne works out what a route really costs',
};

export function pageTitle(view, schoolName) {
  if (GUIDES[view]) return `How to pay tuition from ${GUIDES[view]} | Clorne`;
  return TITLES[view] ?? (schoolName ? `${schoolName}: what paying from abroad really costs | Clorne` : HOME_TITLE);
}

// The view an address opens. tabOf finds the tab that holds a part of the page, such as #about-sum.
export function viewOf(hash, tabOf = (id) => byId(id)?.closest('.tab-page')?.id) {
  return PAGES.includes(hash) ? hash : (hash && tabOf(hash)) || 'search';
}

const hashNow = () => location.hash.slice(1);

let school = '';
export function showTitle(schoolName = school) {
  school = schoolName;
  document.title = pageTitle(viewOf(hashNow()), school);
}

export function setupViews() {
  const show = () => {
    const current = viewOf(hashNow());
    showTitle();
    for (const id of ['search', ...PAGES]) byId(id).hidden = id !== current;
    document.querySelectorAll('.tabs a').forEach((tab) => {
      if (tab.dataset.view !== (GUIDES[current] ? 'about' : current)) {
        tab.removeAttribute('aria-current');
        return;
      }
      tab.setAttribute('aria-current', 'page');
      const row = tab.parentElement; // on a phone the row scrolls sideways, so bring the current tab into view
      row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
    });
    return current;
  };
  window.addEventListener('hashchange', () => {
    const current = show();
    const section = current !== 'search' && current !== hashNow() && byId(hashNow());
    if (section) section.scrollIntoView({ behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
    if (current !== 'search') (section || byId(`${current}-title`)).focus({ preventScroll: true });
  });
  show();
}
