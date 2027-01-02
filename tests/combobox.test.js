import { test, equal, finish } from './check.js';
import { matchRows, schoolOption } from '../ui/combobox.js';
import canadian from '../data/schools.json' with { type: 'json' };
import american from '../data/us-schools.json' with { type: 'json' };

const rowsOf = (schools) => schools.map((s) => ({ name: s.name, note: s.province ?? s.state, words: [s.id, ...(s.aliases ?? [])] }));
const [canada, us] = [rowsOf(canadian.schools), rowsOf(american.schools)];
const names = (rows, words) => matchRows(rows, words).map((row) => row.name);
const countries = [['Ghana', 'GHS'], ['India', 'INR'], ['China', 'CNY'], ['United States', 'USD'], ['France', 'EUR']].map(([name, note]) => ({ name, note, words: [] }));

test('typing finds any part of a name, in any case', () => {
  equal(names(countries, 'iNd'), ['India']);
  equal(names(countries, 'hin'), ['China']);
  equal(names(countries, '  states '), ['United States']);
});
test('typing a currency code finds its country', () => equal(names(countries, 'inr'), ['India']));
test('nothing typed shows everything, in the same order', () => equal(names(countries, ' '), countries.map((c) => c.name)));
test('no match gives an empty list', () => equal([names(countries, 'xyz'), names(countries, '...')], [[], []]));
test('the common names of a school find it', () => {
  equal(names(canada, 'uoft')[0], 'University of Toronto');
  equal(names(canada, 'U of T')[0], 'University of Toronto');
  equal(names(canada, 'ottawa')[0], 'University of Ottawa');
  equal(names(us, 'nyu')[0], 'New York University (NYU)');
});
test('accents and punctuation do not matter', () => {
  equal(names(canada, 'montreal').includes('Université de Montréal'), true);
  equal(names(canada, 'Montréal').includes('Université de Montréal'), true);
  equal(names(us, 'texas at austin').length, 1);
});
test('names that start with the words come first', () => {
  equal(names([{ name: 'New York University', words: [] }, { name: 'York University', words: [] }], 'york'), ['York University', 'New York University']);
});
test('two letters for a province find only whole matches', () => {
  equal(matchRows(canada, 'bc').every((row) => row.note === 'BC' || row.words.some((w) => w.includes('bc'))), true);
});
test('a school option carries its province and other names, safely', () => {
  equal(schoolOption({ id: 'x', name: 'A & B', province: 'ON', aliases: ['ab'] }), '<option value="x" data-note="ON" data-words="x ab">A &amp; B</option>');
});

finish('combobox');
