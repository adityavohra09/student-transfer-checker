// The last search, shared by every part of the page.
export const state = {
  corridor: 'INR',
  schoolId: '',
  cad: 10000,
  dueDate: '',
  quote: null, // what the school quoted: { total, fee } in home currency
  extras: [], // other prices the person typed in, kept only in this tab
  routes: null, // the results, or null before the first search
};

const listeners = [];

export function onChange(listener) {
  listeners.push(listener);
}

export function setState(changes) {
  Object.assign(state, changes);
  listeners.forEach((listener) => listener(state));
}
