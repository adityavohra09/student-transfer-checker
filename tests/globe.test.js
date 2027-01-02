import { test, equal, finish } from './check.js';
import { CORRIDORS } from '../corridors.js';
import { DESTINATIONS, ORIGIN_POINTS } from '../globe.js';
import { globeDistance, setupGlobe } from '../ui/globe.js';

test('every country we could list has a starting point on the globe', () => {
  equal(CORRIDORS.filter((c) => !ORIGIN_POINTS[c.code]).map((c) => c.code), []);
});
test('the globe has a destination for Canada and the United States', () => {
  equal([DESTINATIONS.CAD.name, DESTINATIONS.USD.name, typeof setupGlobe], ['Toronto', 'New York', 'function']);
});

test('the animation is over within one screen of scrolling', () => {
  const phone = { isLaptop: false, heroHeight: 280, formBottom: 1600, screen: 812, canScroll: 1500 };
  const laptop = { isLaptop: true, heroHeight: 250, formBottom: 1000, screen: 800, canScroll: 700 };
  equal([globeDistance(phone), globeDistance(laptop)], [304, 232]);
  equal(globeDistance({ ...laptop, formBottom: 3000 }) <= 800, true);
  equal(globeDistance({ ...laptop, canScroll: 40 }), 40); // a tall window that hardly scrolls
});

finish('globe');
