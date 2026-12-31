// The share button and the privacy note.
import { analyticsOn, track } from '../analytics.js';
import { byId } from '../html.js';

export function setupShare() {
  byId('share').addEventListener('click', async () => {
    const page = { title: document.title, url: location.href }; // holds the school at most, never amounts
    try {
      if (navigator.share) {
        await navigator.share(page);
      } else {
        await navigator.clipboard.writeText(page.url);
        byId('share-status').textContent = 'Link copied.';
      }
      track('share');
    } catch (error) {
      if (error.name !== 'AbortError') byId('share-status').textContent = `Copy this link: ${page.url}`;
    }
  });

  if (analyticsOn) {
    byId('privacy-analytics').textContent = 'We use GoatCounter to count visits, comparisons and shares, without cookies or personal data. If you find a cheaper option, we count its rough size (such as "over $250"), never your exact numbers.';
  }
}
