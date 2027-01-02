// Lookups and plain-language labels for data/schools.json.
import { cad } from './format.js';

export function findSchool(schools, id) {
  return schools.find((school) => school.id === id) ?? null;
}

// '#U-Ottawa' and '#montréal' become 'uottawa' and 'montreal'.
function linkName(hash) {
  let text = hash.slice(1);
  try { text = decodeURIComponent(text); } catch { /* keep a badly typed link as it is */ }
  return text.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// A school answers to its id, its common names and its full name, with or without the part in brackets: '(NYU)'.
const linkNames = ({ id, name, aliases = [] }) => [id, ...aliases, linkName(`#${name}`), linkName(`#${name.replace(/\(.*\)/, '')}`)];

// Reads a link such as #laurier or #ottawa. isPagePart says whether a name is a tab or another part of the page.
// unknown is true for a link that leads nowhere.
export function readSchoolLink(schools, hash, isPagePart) {
  const name = linkName(hash);
  const school = (name && schools.find((s) => linkNames(s).includes(name))) || null;
  return { school, unknown: !school && hash.length > 1 && !isPagePart(hash.slice(1)) };
}

// What a school link shows. entry is what this step in the browser's history remembers: { form: true } or
// { results: true }, or null for a link just opened, which keeps whatever is on screen.
export function linkStep({ entry, step, hasResults }) {
  if (!hasResults || entry?.form) return 'form';
  return entry?.results ? 'results' : step;
}

// Lower case, without accents.
export const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Finds schools by name, short name, common name (the aliases), province or state.
export function searchSchools(schools, words) {
  const wanted = plain(words.trim());
  const packed = wanted.replace(/[^a-z0-9]/g, '');
  return schools.filter((s) => plain(`${s.name} ${s.shortName ?? ''} ${s.province ?? s.state ?? ''}`).includes(wanted)
    || (packed && [s.id, ...(s.aliases ?? [])].some((name) => name.includes(packed))));
}

export function wireRule(accepted, fee) {
  if (accepted === null) return 'Not stated';
  if (accepted && fee) return `Accepted, with a ${cad(fee.charge)} charge`;
  return accepted ? 'Accepted' : 'Not accepted';
}

export function usBankRule(accepted) {
  return accepted ? 'Accepted from a US bank account' : 'Not confirmed yet. Ask the school before you use a US bank account';
}

export function billPaymentRule(accepted) {
  return accepted ? 'Accepted from a Canadian bank account' : 'Not accepted';
}
