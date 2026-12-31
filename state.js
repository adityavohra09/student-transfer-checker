// The choices shared by every section of the page.
export const state = {
  corridor: 'INR',
  schoolId: '',
  cad: null,
  dueDate: '',
  quotes: [], // prices the user typed in, kept only in this tab
};

const listeners = [];

export function onChange(listener) {
  listeners.push(listener);
}

export function setState(changes) {
  Object.assign(state, changes);
  listeners.forEach((listener) => listener(state));
}
