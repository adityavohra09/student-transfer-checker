// Puts the globe on the home page: one line from every country we list to the place you study in.
import { byId } from '../html.js';
import { todayIso } from '../dates.js';
import { listedCorridors } from '../routes.js';
import { state, onChange } from '../state.js';

// views: the data for each destination, as { CAD, USD }.
export function setupGlobe(views) {
  const countries = () => listedCorridors(views[state.dest], todayIso());
  const label = () => { byId('caps-count').textContent = countries().length; };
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
        const stopThis = await mountGlobe({ canvas, track: { getBoundingClientRect: trackBox }, origins, dest, covered, countAbove: isPhone });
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

// How far to scroll for the whole animation, always less than one screen. On a phone it ends as the globe reaches
// the top, before the white sheet covers it. On a laptop it ends when the bottom of the form comes into view, and never in less than 320px.
export function globeDistance({ isLaptop, heroHeight, formBottom, screen, canScroll }) {
  const wanted = isLaptop ? Math.max(formBottom + 32 - screen, 320) : heroHeight + 24;
  return Math.max(0, Math.min(wanted, screen * 0.9, canScroll));
}

const isPhone = () => !matchMedia('(min-width: 768px)').matches;

// On a phone the white sheet slides up over the globe. It would hide a count below the globe, so that goes above.
function covered() {
  return isPhone() && document.querySelector('.sheet').getBoundingClientRect().top <= byId('globe').getBoundingClientRect().top;
}

function trackBox() {
  const distance = globeDistance({
    isLaptop: !isPhone(),
    heroHeight: byId('hero').offsetHeight,
    formBottom: byId('search-box').getBoundingClientRect().bottom + scrollY,
    screen: innerHeight,
    canScroll: document.documentElement.scrollHeight - innerHeight,
  });
  return { top: -scrollY, height: innerHeight + distance };
}
