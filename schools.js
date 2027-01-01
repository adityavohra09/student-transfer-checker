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

// Reads a link such as #laurier or #ottawa. isPagePart says whether a name is a tab or another part of the page.
// unknown is true for a link that leads nowhere.
export function readSchoolLink(schools, hash, isPagePart) {
  const name = linkName(hash);
  const school = schools.find((s) => s.id === name || s.aliases?.includes(name)) ?? null;
  return { school, unknown: !school && hash.length > 1 && !isPagePart(hash.slice(1)) };
}

const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Finds schools by name, short name, common name (the aliases), province or state.
export function searchSchools(schools, words) {
  const wanted = plain(words.trim());
  const packed = wanted.replace(/[^a-z0-9]/g, '');
  return schools.filter((s) => plain(`${s.name} ${s.shortName ?? ''} ${s.province ?? s.state ?? ''}`).includes(wanted)
    || (packed && [s.id, ...(s.aliases ?? [])].some((name) => name.includes(packed))));
}

export function wireRule(accepted, fee) {
  if (accepted === null) return 'Not stated by the school';
  if (accepted && fee) return `Accepted, with a ${cad(fee.charge)} charge`;
  return accepted ? 'Accepted' : 'Not accepted';
}

export function usBankRule(accepted) {
  return accepted ? 'Accepted from a US bank account' : 'Not confirmed yet. Ask the school before you use a US bank account';
}

export function billPaymentRule(accepted) {
  return accepted ? 'Accepted from a Canadian bank account' : 'Not accepted';
}
