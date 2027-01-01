// Shows one tab at a time, following the address (#receipt, #year and so on).
// Anything else, including school links like #laurier, is the main search page.
import { byId } from '../html.js';

export const TABS = ['receipt', 'methods', 'year', 'schools', 'about'];

export function setupViews() {
  const show = () => {
    const hash = location.hash.slice(1);
    const current = TABS.includes(hash) ? hash : 'search';
    for (const id of ['search', ...TABS]) byId(id).hidden = id !== current;
    document.querySelectorAll('.tabs a').forEach((tab) => {
      if (tab.dataset.view !== current) {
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
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (current !== 'search') byId(`${current}-title`).focus({ preventScroll: true });
  });
  show();
}
