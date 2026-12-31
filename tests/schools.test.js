import { test, equal, finish } from './check.js';
import { findSchool, wireRule, billPaymentRule } from '../schools.js';

const schools = [{ id: 'laurier', name: 'Laurier' }, { id: 'uoft', name: 'Toronto' }];

test('finds a school by its link id', () => equal(findSchool(schools, 'uoft').name, 'Toronto'));
test('an unknown id finds nothing', () => equal(findSchool(schools, 'compare'), null));
test('wire rule tells "not stated" apart from "no"', () => {
  equal([true, false, null].map(wireRule), ['Accepted', 'Not accepted', 'Not stated by the school']);
});
test('bill payment is described in plain words', () => {
  equal([true, false].map(billPaymentRule), ['Accepted from a Canadian bank account', 'Not accepted']);
});

finish('schools');
