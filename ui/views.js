// Shows one tab at a time, following the address (#receipt, #year and so on).
// Anything else, including school links like #laurier, is the main search page.
import { byId } from '../html.js';

const TABS = ['receipt', 'methods', 'year', 'schools', 'about'];

export function setupViews() {
  const show = () => {
    const hash = location.hash.slice(1);
    const current = TABS.includes(hash) ? hash : 'search';
    for (const id of ['search', ...TABS]) byId(id).hidden = id !== current;
    document.querySelectorAll('.tabs a').forEach((tab) => {
      if (tab.dataset.view === current) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    return current;
  };
  window.addEventListener('hashchange', () => {
    const current = show();
    window.scrollTo(0, 0);
    if (current !== 'search') byId(`${current}-title`).focus({ preventScroll: true });
  });
  show();
}
