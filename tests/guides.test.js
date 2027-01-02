import { test, equal, finish } from './check.js';
import { findCorridor } from '../corridors.js';
import { guideFor, guideHtml, questions } from '../guides.js';
import { pageTitle, viewOf } from '../ui/views.js';
import guides from '../data/guides.json' with { type: 'json' };

const text = (html) => html.replace(/<[^>]+>/g, ' ').replaceAll('&#39;', "'").replaceAll('&quot;', '"').replace(/\s+/g, ' ');
const all = guides.guides;

test('the four countries have a guide, and no other country borrows one', () => {
  equal(all.map((g) => g.currency), ['NGN', 'PKR', 'DZD', 'XAF']);
  equal([guideFor(all, 'NGN').id, guideFor(all, 'INR')], ['pay-from-nigeria', undefined]);
  for (const g of all) equal(g.id, `pay-from-${findCorridor(g.currency).country.toLowerCase()}`);
});
test('every guide has at least one source, each with a link, a checked date and what it covers', () => {
  for (const g of all) {
    equal([g.id, g.sources.length > 0], [g.id, true]);
    for (const s of g.sources) equal([s.name, s.url.startsWith('https://'), /^\d{4}-\d\d-\d\d$/.test(s.checked), Boolean(s.covers)], [s.name, true, true, true]);
  }
});
test('a guide shows its parts in order, ending with the sources and the not-legal-advice line', () => {
  for (const g of all) {
    const words = text(guideHtml(g, { dest: 'CAD', onResults: true }));
    const parts = ['Who can send, and limits', 'Documents to bring', 'Steps at the bank', 'What to ask your bank', "Enter their answer above to compare it with your school's portal.", 'tuition discount', 'Sources', 'Checked Jan 2, 2027', 'not legal advice'];
    const places = parts.map((part) => words.indexOf(part));
    equal([g.id, places.includes(-1), places.every((p, i) => !i || p > places[i - 1])], [g.id, false, true]);
  }
});
test('the questions name the currency the school is paid in', () => {
  equal(questions('USD')[0], 'What is your USD selling rate for a transfer today?');
  equal(questions()[0], 'What is your CAD (or USD) selling rate for a transfer today?');
  equal(questions('CAD').slice(1), ['What is your transfer fee?', 'Do banks in the middle take a charge, and who pays it?', 'How many days until the school receives it?']);
});
test('a guide takes less than a minute to read, in plain words', () => {
  for (const g of all) {
    const words = text(guideHtml(g, { dest: 'CAD' })).split('Sources')[0];
    equal([g.id, Math.max(240, words.trim().split(' ').length)], [g.id, 240]);
    equal([g.id, /—|recommended|true cost|hidden cost|undefined|null/.test(words)], [g.id, false]);
  }
});
test('a page that is not official says so', () => {
  for (const g of all) for (const s of g.sources) equal([s.name, s.official || /not an official page/.test(text(guideHtml(g, {})))], [s.name, true]);
});
test('each guide has its own page and title', () => {
  for (const g of all) {
    equal(viewOf(g.id, (id) => id), g.id);
    equal(pageTitle(g.id, 'York University'), `How to pay tuition from ${findCorridor(g.currency).country} | Clorne`);
  }
});

finish('guides');
