import { test, equal, finish } from './check.js';
import { savingEvent, readCount, estimateSavings } from '../savings.js';

test('a saving is rounded down to a rough bucket', () => {
  equal([49, 50, 570, 9999].map(savingEvent), [null, 'saved-50', 'saved-500', 'saved-2500']);
});
test('no saving sends no event', () => equal(savingEvent(null), null));
test('reads GoatCounter numbers with separators', () => equal([readCount({ count: '1\u2009234' }), readCount({ count: '12' }), readCount({})], [1234, 12, 0]));
test('the estimate counts each bucket at its lowest value', () => {
  equal(estimateSavings({ 'saved-50': 10, 'saved-500': 2 }), 1500);
});

finish('savings');
