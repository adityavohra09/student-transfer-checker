import { test, equal, finish } from './check.js';
import { cad, home, percent, day } from '../format.js';

test('Canadian dollars are labelled and rounded to the dollar', () => equal(cad(1234.6), 'CA$1,235'));
test('small Canadian amounts keep cents', () => equal(cad(12.345), 'CA$12.35'));
test('negative amounts keep their sign in front', () => equal(cad(-250), '-CA$250'));
test('home currency shows its code', () => equal(home(1345000, 'INR'), 'INR 1,345,000'));
test('percent keeps one or two useful digits', () => equal([percent(0.0312), percent(-0.004)], ['3.12%', '-0.40%']));
test('dates do not shift with the time zone', () => equal(day('2026-12-31'), 'Dec 31, 2026'));

finish('format');
