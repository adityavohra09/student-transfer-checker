// Lookups and plain-language labels for data/schools.json.
export function findSchool(schools, id) {
  return schools.find((school) => school.id === id) ?? null;
}

export function wireRule(accepted) {
  if (accepted === null) return 'Not stated by the school';
  return accepted ? 'Accepted' : 'Not accepted';
}

export function billPaymentRule(accepted) {
  return accepted ? 'Accepted from a Canadian bank account' : 'Not accepted';
}
