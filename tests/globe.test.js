import { test, equal, finish } from './check.js';
import { CORRIDORS } from '../corridors.js';
import { DESTINATIONS, ORIGIN_POINTS, arcTimes } from '../globe.js';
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
  equal([globeDistance(phone), globeDistance(laptop)], [304, 320]);
  equal(globeDistance({ ...laptop, formBottom: 1200 }), 432);
  equal(globeDistance({ ...laptop, screen: 300, formBottom: 200 }), 270); // never more than 0.9 of the screen
  equal(globeDistance({ ...laptop, formBottom: 3000 }) <= 800, true);
  equal(globeDistance({ ...laptop, canScroll: 40 }), 40); // a tall window that hardly scrolls
});

test('every line gets time to draw, one after the other, and the last is done when the scroll is', () => {
  for (const count of [1, 2, 15, 22, 40]) {
    const times = arcTimes(count);
    equal(times.length, count);
    equal(times.every(([from, to]) => Math.abs(to - from - 0.45) < 1e-9), true);
    equal(times.every(([from], i) => i === 0 || from > times[i - 1][0]), true);
    equal(times.at(-1)[1] <= 1 + 1e-9, true);
  }
  equal(arcTimes(15)[1][0] - arcTimes(15)[0][0] > 0.0349, true); // fewer lines are spread out more
});

finish('globe');
