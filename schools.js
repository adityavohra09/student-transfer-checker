// Lookups and plain-language labels for data/schools.json.
import { cad } from './format.js';

export function findSchool(schools, id) {
  return schools.find((school) => school.id === id) ?? null;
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
