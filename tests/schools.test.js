import { test, equal, finish } from './check.js';
import { findSchool, wireRule, billPaymentRule } from '../schools.js';

const schools = [{ id: 'laurier', name: 'Laurier' }, { id: 'uoft', name: 'Toronto' }];

test('finds a school by its link id', () => equal(findSchool(schools, 'uoft').name, 'Toronto'));
test('an unknown id finds nothing', () => equal(findSchool(schools, 'compare'), null));
test('wire rule tells "not stated" apart from "no"', () => {
  equal([true, false, null].map((accepted) => wireRule(accepted)), ['Accepted', 'Not accepted', 'Not stated by the school']);
});
test('a charge for taking a wire is spelled out', () => {
  equal(wireRule(true, { charge: 100 }), 'Accepted, with a CA$100 charge');
});
test('bill payment is described in plain words', () => {
  equal([true, false].map(billPaymentRule), ['Accepted from a Canadian bank account', 'Not accepted']);
});

finish('schools');
