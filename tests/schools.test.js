import { test, equal, finish } from './check.js';
import { findSchool, linkStep, readSchoolLink, wireRule, billPaymentRule } from '../schools.js';
import canada from '../data/schools.json' with { type: 'json' };
import us from '../data/us-schools.json' with { type: 'json' };

const schools = [{ id: 'laurier', name: 'Laurier' }, { id: 'uoft', name: 'Toronto' }];

test('finds a school by its link id', () => equal(findSchool(schools, 'uoft').name, 'Toronto'));
test('an unknown id finds nothing', () => equal(findSchool(schools, 'compare'), null));
const linked = [{ id: 'uottawa', name: 'Ottawa', aliases: ['ottawa'] }, { id: 'umontreal', name: 'Montréal', aliases: ['montreal'] }];
const link = (hash) => readSchoolLink(linked, hash, (name) => name === 'receipt');
test('a school link works with its id or a common name, however it is typed', () => {
  equal(['#uottawa', '#ottawa', '#Ottawa', '#U-Ottawa', '#montr%C3%A9al'].map((hash) => link(hash).school?.id), ['uottawa', 'uottawa', 'uottawa', 'uottawa', 'umontreal']);
});
const all = [...canada.schools, ...us.schools];
const open = (hash) => readSchoolLink(all, hash, () => false).school?.id;
test('every school opens from its full name, with hyphens and without accents', () => {
  const typed = (name) => `#${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ /g, '-')}`;
  for (const { id, name } of all) {
    equal([name, open(typed(name))], [name, id]);
    equal([name, open(typed(name.replace(/ \(.*\)/, '')))], [name, id]); // "(NYU)" can be left out
  }
  equal(['#harvard-university', '#universite-de-montreal', '#texas-a&m-university'].map(open), ['harvard', 'umontreal', 'tamu']);
});
test('a school link shows the results or the form, as its step in the history says', () => {
  equal(linkStep({ entry: null, step: 'results', hasResults: true }), 'results'); // a new link, while results are on screen
  equal(linkStep({ entry: null, step: 'form', hasResults: false }), 'form');
  equal(linkStep({ entry: { form: true }, step: 'results', hasResults: true }), 'form'); // the back button
  equal(linkStep({ entry: { results: true }, step: 'form', hasResults: true }), 'results'); // the forward button
  equal(linkStep({ entry: { results: true }, step: 'form', hasResults: false }), 'form'); // a reloaded page has nothing to show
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
