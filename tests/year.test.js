import { test, equal, near, finish } from './check.js';
import { yearMap } from '../year.js';

const plan = { tuition: 40000, gic: 23448, rent: 900, living: 600, months: 8 };

test('adds up a full year of transfers', () => {
  const map = yearMap(plan, 0.03, 0.01);
  equal(map.lines.map((l) => l.cad), [40000, 23448, 7200, 4800]);
  equal(map.totalCad, 75448);
});
test('shows what is lost at each markup and the difference', () => {
  const map = yearMap(plan, 0.03, 0.01);
  near(map.lost, 2263.44, 1e-6);
  near(map.lostWithAlternative, 754.48, 1e-6);
  near(map.saving, 1508.96, 1e-6);
});
test('works with no alternative yet', () => {
  const map = yearMap(plan, 0.03, null);
  equal([map.lostWithAlternative, map.saving], [null, null]);
});

finish('year');
