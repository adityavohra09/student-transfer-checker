import { test, equal, finish } from './check.js';
import { findSchool, readSchoolLink, wireRule, billPaymentRule } from '../schools.js';

const schools = [{ id: 'laurier', name: 'Laurier' }, { id: 'uoft', name: 'Toronto' }];

test('finds a school by its link id', () => equal(findSchool(schools, 'uoft').name, 'Toronto'));
test('an unknown id finds nothing', () => equal(findSchool(schools, 'compare'), null));
const linked = [{ id: 'uottawa', name: 'Ottawa', aliases: ['ottawa'] }, { id: 'umontreal', name: 'Montréal', aliases: ['montreal'] }];
const link = (hash) => readSchoolLink(linked, hash, (name) => name === 'receipt');
test('a school link works with its id or a common name, however it is typed', () => {
  equal(['#uottawa', '#ottawa', '#Ottawa', '#U-Ottawa', '#montr%C3%A9al'].map((hash) => link(hash).school?.id), ['uottawa', 'uottawa', 'uottawa', 'uottawa', 'umontreal']);
});
test('only a link that leads nowhere is an unknown school', () => {
  equal(['#hogwarts', '#%E0%A4%A', '#receipt', '#', ''].map((hash) => link(hash).unknown), [true, true, false, false, false]);
});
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
