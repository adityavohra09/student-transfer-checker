// The last search, shared by every part of the page.
export const state = {
  dest: 'CAD', // where the school is: 'CAD' for Canada, 'USD' for the United States
  corridor: '', // the country's currency code, or empty before the first search
  schoolId: '',
  cad: 10000, // the amount the school receives, in the dest currency
  dueDate: '',
  funding: 'own', // 'loan' changes the tax India collects upfront
  quote: null, // what the school quoted: { total, fee } in home currency
  bankQuote: null, // what their own bank quoted: { name, total, fee }. Never leaves the page
  routes: null, // the results, or null before the first search
  step: 'form', // 'results' after a search, until the person edits it
};

const listeners = [];

export function onChange(listener) {
  listeners.push(listener);
}

export function setState(changes) {
  Object.assign(state, changes);
  listeners.forEach((listener) => listener(state));
}
