// Puts the globe on the home page: one line from every country we list to the place you study in.
import { byId } from '../html.js';
import { todayIso } from '../dates.js';
import { listedCorridors } from '../routes.js';
import { state, onChange } from '../state.js';

// views: the data for each destination, as { CAD, USD }.
export function setupGlobe(views) {
  const countries = () => listedCorridors(views[state.dest], todayIso());
  const label = () => {
    byId('caps-country').textContent = state.dest === 'USD' ? 'US' : 'Canadian';
    byId('caps-count').textContent = countries().length;
  };
  label();

  // Loaded after everything else, so it never slows down the first view.
  const start = async () => {
    try {
      const { mountGlobe, ORIGIN_POINTS, DESTINATIONS } = await import('../globe.js');
      const canvas = byId('globe');
      let stop = () => {};
      let latest = 0;
      const mount = async () => {
        const turn = latest += 1;
        const origins = countries().map((c) => ORIGIN_POINTS[c.code]).filter(Boolean);
        const dest = DESTINATIONS[state.dest];
        canvas.setAttribute('aria-label', `Globe with lines from ${origins.length} countries arriving in ${dest.name}.`);
        stop();
        stop = () => {};
        const stopThis = await mountGlobe({ canvas, track: { getBoundingClientRect: trackBox }, origins, dest });
        if (turn === latest) stop = stopThis;
        else stopThis(); // the destination changed again while this one was loading
      };
      let shown = state.dest;
      onChange(() => {
        if (state.dest === shown) return;
        shown = state.dest;
        label();
        mount();
      });
      await mount();
    } catch (error) {
      console.error(error); // the page works without it
    }
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

// The part of the page whose scrolling turns the globe: the headline and the three cards on a phone,
// the whole left column on a laptop.
function trackBox() {
  const { top } = byId('hero').getBoundingClientRect();
  const last = matchMedia('(min-width: 768px)').matches ? byId('trust') : byId('caps');
  return { top, height: last.getBoundingClientRect().bottom - top };
}
