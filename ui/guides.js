// The guides' own pages (#pay-from-nigeria), and the buttons inside every guide.
import { guideHtml } from '../guides.js';
import { byId } from '../html.js';
import { askForQuote } from './search.js';

export function setupGuides(guides) {
  for (const guide of guides) byId(guide.id).querySelector('.guide').innerHTML = guideHtml(guide, {});

  document.addEventListener('click', async (event) => {
    const copy = event.target.closest('[data-copy]');
    if (copy) {
      const copied = await navigator.clipboard.writeText(copy.dataset.copy).then(() => true, () => false);
      copy.nextElementSibling.textContent = copied ? 'Copied' : "Your browser didn't allow copying. Select the questions instead.";
      return;
    }
    const ask = event.target.closest('[data-bank-quote]');
    if (!ask) return;
    event.preventDefault();
    const open = () => askForQuote('bank-row', ask.dataset.bankQuote);
    if (!byId('search').hidden) open();
    else {
      window.addEventListener('hashchange', open, { once: true }); // after ui/views.js has shown the search
      location.hash = 'search';
    }
  });
}
