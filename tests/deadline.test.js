import { test, equal, finish } from './check.js';
import { addBusinessDays, arrivalWindow, deadlineStatus } from '../deadline.js';

const app = { kind: 'alternative', days: { min: 1, max: 2 } };
const school = { kind: 'school', days: { min: 3, max: 3 } };
const thursday = '2026-12-31';

test('business days skip weekends', () => {
  equal(addBusinessDays(thursday, 1), '2027-01-01');
  equal(addBusinessDays(thursday, 2), '2027-01-04');
});
test('zero business days from a weekend rolls to Monday', () => equal(addBusinessDays('2027-01-02', 0), '2027-01-04'));
test('alternatives add 1 to 3 business days for the bill payment', () => {
  equal(arrivalWindow(app, thursday), { earliest: '2027-01-04', latest: '2027-01-07' });
});
test('school services pay the school directly', () => {
  equal(arrivalWindow(school, thursday), { earliest: '2027-01-05', latest: '2027-01-05' });
});
test("falls back to the school's own advice, in calendar days", () => {
  equal(arrivalWindow({ kind: 'school', days: null }, thursday, 14), { earliest: null, latest: '2027-01-14' });
});
test("the school's advice wins when it is longer than the service's own estimate", () => {
  equal(arrivalWindow(school, thursday, 14), { earliest: '2027-01-05', latest: '2027-01-14' });
});
test('a wire goes straight to the school', () => {
  equal(arrivalWindow({ kind: 'wire', days: { min: 1, max: 1 } }, thursday), { earliest: '2027-01-01', latest: '2027-01-01' });
});
test("the school's advice is not applied to other routes", () => equal(arrivalWindow({ kind: 'alternative', days: null }, thursday, 14), null));
test('status compares the slowest and fastest arrival with the due date', () => {
  const window = { earliest: '2027-01-04', latest: '2027-01-07' };
  equal(['2027-01-07', '2027-01-05', '2027-01-03'].map((due) => deadlineStatus(window, due)), ['in time', 'risky', 'late']);
});
test('no delivery time means the status is unknown', () => equal(deadlineStatus(null, '2027-01-07'), 'unknown'));
test('with only a slowest date, missing it is risky rather than late', () => {
  equal(deadlineStatus({ earliest: null, latest: '2027-01-14' }, '2027-01-07'), 'risky');
});

finish('deadline');
