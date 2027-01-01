import { test, equal, finish } from './check.js';
import { CORRIDORS } from '../corridors.js';
import { DESTINATIONS, ORIGIN_POINTS } from '../globe.js';
import { setupGlobe } from '../ui/globe.js';

test('every country we could list has a starting point on the globe', () => {
  equal(CORRIDORS.filter((c) => !ORIGIN_POINTS[c.code]).map((c) => c.code), []);
});
test('the globe has a destination for Canada and the United States', () => {
  equal([DESTINATIONS.CAD.name, DESTINATIONS.USD.name, typeof setupGlobe], ['Toronto', 'New York', 'function']);
});

finish('globe');
