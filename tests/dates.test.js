import { test, equal, finish } from './check.js';
import { todayIso, addDays, daysBetween } from '../dates.js';

test('today uses the local calendar day', () => equal(todayIso(new Date(2026, 0, 5, 23, 59)), '2026-01-05'));
test('adding days crosses months and years', () => equal([addDays('2026-12-31', 1), addDays('2026-03-01', -1)], ['2027-01-01', '2026-02-28']));
test('counts days between dates', () => equal(daysBetween('2026-12-25', '2027-01-01'), 7));

finish('dates');
