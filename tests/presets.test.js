import { test, equal, finish } from './check.js';
import { PRESETS, GIC_AMOUNT } from '../presets.js';

test('the GIC preset uses the official proof-of-funds amount', () => {
  equal(PRESETS.find((p) => p.id === 'gic').cad, 23448);
  equal(GIC_AMOUNT, 23448);
});
test('custom has no amount of its own', () => equal(PRESETS.find((p) => p.id === 'custom').cad, null));

finish('presets');
