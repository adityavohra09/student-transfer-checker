// A list you can type in, in place of the browser's own dropdown: a panel under the field on a laptop, a sheet on a phone.
// The real <select> stays in the page, hidden, and keeps the value. Everything else reads and sets that <select> as before.
import { byId, escapeHtml } from '../html.js';
import { plain } from '../schools.js';
import { closeSheet, closesWith, openSheet } from './sheet.js';

const PANEL_HEIGHT = 360; // about 8 rows, as in style.css
const ENOUGH = 240; // with less room than this below its field, the panel goes above it if that is better
const GAP = 4;
const phone = globalThis.matchMedia?.('(max-width: 767.98px)');

// data-note is the grey text at the end of a row, and data-words holds other names that find it.
export const schoolOption = ({ id, name, province, state, aliases = [] }) =>
  `<option value="${id}" data-note="${escapeHtml(province ?? state ?? '')}" data-words="${escapeHtml([id, ...aliases].join(' '))}">${escapeHtml(name)}</option>`;
export const countryOption = ({ code, country }) => `<option value="${code}" data-note="${code}">${escapeHtml(country)}</option>`;

export const SEE_SCHOOLS = '<a href="#schools">See every school</a>';

// The rows that match, best first: a name that starts with the words, then a word in it, then any other match.
export function matchRows(rows, typed) {
  const wanted = plain(typed.trim());
  if (!wanted) return rows;
  const packed = wanted.replace(/[^a-z0-9]/g, '');
  const rank = ({ name, note = '', words }) => {
    const text = plain(name);
    if (text.startsWith(wanted)) return 0;
    if (packed && words.includes(packed)) return 1;
    if (text.includes(` ${wanted}`)) return 2;
    if (text.includes(wanted)) return 3;
    // A province is two letters, so only all of it counts. Part of a currency code is enough.
    const code = plain(note);
    if (code === wanted || (code.length > 2 && code.includes(wanted))) return 4;
    return packed && words.some((word) => word.includes(packed)) ? 5 : null;
  };
  return rows.map((row) => ({ row, rank: rank(row) })).filter((r) => r.rank !== null)
    .sort((a, b) => a.rank - b.rank).map((r) => r.row);
}

const readRows = (select) => [...select.options].filter((option) => option.value).map((option) => ({
  name: option.text, note: option.dataset.note ?? '', words: option.dataset.words?.split(' ') ?? [],
  value: option.value, group: option.closest('optgroup')?.label ?? '',
}));

const SEARCH_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
const CHECK_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const CLOSE_ICON = '<svg class="icon" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg>';

let now = null; // the list that is open: { select, field, input, box, list, rows, shown, at, touched, above, room }

// noun: what the list holds, for "No school matches 'xyz'." more: a link shown after that.
export function setupCombobox(select, { noun, more = '' }) {
  addPanels();
  const field = document.createElement('input');
  Object.assign(field, { id: `${select.id}-combo`, type: 'text', autocomplete: 'off', spellcheck: false, className: 'combo', placeholder: select.options[0].text });
  field.setAttribute('role', 'combobox');
  field.setAttribute('aria-expanded', 'false');
  field.setAttribute('aria-describedby', select.getAttribute('aria-describedby') ?? '');
  select.after(field);
  const label = select.labels[0];
  label.htmlFor = field.id;
  select.tabIndex = -1;
  select.ariaHidden = 'true';
  select.classList.add('combo-source');

  const setKind = () => {
    field.readOnly = phone.matches; // a phone types in the sheet, so its keyboard must not open here
    field.setAttribute('aria-haspopup', phone.matches ? 'dialog' : 'listbox');
    field.setAttribute('aria-controls', phone.matches ? 'picker' : 'combo-list');
    field.setAttribute('aria-autocomplete', phone.matches ? 'none' : 'list');
  };
  setKind();
  phone.addEventListener('change', () => { close(false); setKind(); });

  // Other files set select.value directly, which fires no event, so the field listens in on it.
  const { get, set } = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const refresh = () => {
    if (now?.field !== field || phone.matches) field.value = get.call(select) ? select.selectedOptions[0].text : '';
  };
  Object.defineProperty(select, 'value', {
    configurable: true,
    get() { return get.call(select); },
    set(value) { set.call(select, value); refresh(); },
  });
  select.addEventListener('change', refresh);
  select.addEventListener('focus', () => field.focus()); // such as the first field with an error
  const copyError = () => {
    if (select.getAttribute('aria-invalid') === 'true') field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  };
  new MutationObserver(() => { refresh(); copyError(); }).observe(select, { childList: true, attributes: true, attributeFilter: ['aria-invalid'] });
  refresh();

  const start = () => { if (now?.field !== field) open({ select, field, title: label.textContent, noun, more }); };
  field.addEventListener('click', start);
  field.addEventListener('keydown', (event) => {
    if (now?.field === field) return;
    if (['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key) || (event.key === ' ' && phone.matches)) {
      event.preventDefault(); // Enter would send the form
      start();
      if (event.key.startsWith('Arrow') && now.at < 0) move(event.key === 'ArrowUp' ? now.shown.length - 1 : 0);
    }
  });
  listen(field, start);
}

// The field on a laptop and the search box in the sheet both drive the open list.
function listen(input, start = () => {}) {
  for (const type of ['input', 'change']) input.addEventListener(type, (event) => event.stopPropagation()); // only the select reports changes
  input.addEventListener('input', () => {
    const typed = input.value;
    start();
    if (now?.input !== input) return;
    now.touched = true;
    show(typed);
  });
  input.addEventListener('keydown', (event) => {
    if (now?.input !== input || event.isComposing || event.defaultPrevented) return;
    const last = now.shown.length - 1;
    const to = { ArrowDown: () => (now.at + 1 > last ? 0 : now.at + 1), ArrowUp: () => (now.at > 0 ? now.at - 1 : last), Home: () => 0, End: () => last }[event.key];
    if (to) move(to());
    else if (event.key === 'Enter') { if (now.at >= 0) choose(now.shown[now.at]); }
    else if (event.key === 'Escape') close();
    else if (event.key === 'Tab' && !phone.matches) return leave(event);
    else return;
    if (now) now.touched = true;
    event.preventDefault();
  });
  input.addEventListener('blur', ({ relatedTarget }) => {
    if (now?.input === input && now.box.id !== 'picker' && !now.box.contains(relatedTarget)) close(false);
  });
}

// Tab takes the highlighted row, as it does in a browser's own list, and moves on. With no match it goes to the link first.
function leave(event) {
  const link = now.box.querySelector('a');
  if (link && !event.shiftKey) {
    event.preventDefault();
    link.focus();
  } else if (now.touched && now.at >= 0) choose(now.shown[now.at]);
  else close(false);
}

function open({ select, field, title, noun, more }) {
  close(false);
  const box = byId(phone.matches ? 'picker' : 'combo-panel');
  now = { select, field, noun, more, box, list: box.querySelector('[role=listbox]'), input: phone.matches ? byId('picker-words') : field, rows: readRows(select), at: -1, touched: false };
  now.list.setAttribute('aria-label', title);
  field.setAttribute('aria-expanded', 'true');
  if (phone.matches) {
    byId('picker-title').textContent = title;
    now.input.value = '';
    now.input.setAttribute('aria-label', `Search: ${title}`);
    openSheet(box);
    now.input.focus({ preventScroll: true });
  } else {
    box.hidden = false;
    field.select();
  }
  show('');
  if (phone.matches) return;
  const { top, bottom } = field.closest('.field').getBoundingClientRect();
  const below = innerHeight - bottom;
  const over = top - document.querySelector('.site-header').getBoundingClientRect().bottom;
  now.above = below < Math.min(box.offsetHeight, ENOUGH) && over > below;
  now.room = (now.above ? over : below) - 3 * GAP;
  place();
}

function close(goBack = true) {
  if (!now) return;
  const { field, select, input, box } = now;
  now = null;
  field.setAttribute('aria-expanded', 'false');
  input.removeAttribute('aria-activedescendant');
  field.value = select.value ? select.selectedOptions[0].text : '';
  if (box.id === 'picker') closeSheet(box, () => { if (goBack) field.focus({ preventScroll: true }); }, goBack);
  else {
    box.hidden = true;
    if (goBack) field.focus({ preventScroll: true });
  }
}

function choose(row) {
  const { select } = now;
  const changed = select.value !== row.value;
  close();
  select.value = row.value;
  if (changed) for (const type of ['input', 'change']) select.dispatchEvent(new Event(type, { bubbles: true }));
}

// Draws the rows that match. Typing highlights the best one, so Enter takes it.
function show(typed) {
  const { rows, list, box, select, noun, more } = now;
  now.shown = matchRows(rows, typed);
  let group = '';
  list.innerHTML = now.shown.map((row, i) => {
    const heading = row.group && row.group !== group ? `<div class="combo-group" role="presentation">${escapeHtml(row.group)}</div>` : '';
    group = row.group;
    const chosen = row.value === select.value;
    return `${heading}<div id="combo-row-${i}" class="combo-row" role="option" data-at="${i}" aria-selected="${chosen}" aria-posinset="${i + 1}" aria-setsize="${now.shown.length}" aria-label="${escapeHtml([row.name, row.note].filter(Boolean).join(', '))}">
      <span>${escapeHtml(row.name)}</span>${row.note ? `<span class="note-text">${escapeHtml(row.note)}</span>` : ''}${chosen ? CHECK_ICON : '<i></i>'}</div>`;
  }).join('');
  list.scrollTop = 0;
  const none = box.querySelector('[role=status]');
  none.innerHTML = now.shown.length ? '' : `No ${noun} matches '${escapeHtml(typed.trim())}'.${more && ` ${more}`}`;
  list.hidden = !now.shown.length;
  place();
  if (typed.trim()) move(now.shown.length ? 0 : -1);
  else move(now.shown.findIndex((row) => row.value === select.value), true);
}

// Highlights a row, or none for -1. Scrolls the list only, never the page.
function move(at, centre = false) {
  const { list, input } = now;
  now.at = at;
  list.querySelector('.on')?.classList.remove('on');
  const row = list.querySelector(`[data-at="${at}"]`);
  if (!row) return input.removeAttribute('aria-activedescendant');
  row.classList.add('on');
  input.setAttribute('aria-activedescendant', row.id);
  const top = row.offsetTop;
  const end = top + row.offsetHeight;
  if (centre) list.scrollTop = top - (list.clientHeight - row.offsetHeight) / 2;
  else if (at === 0) list.scrollTop = 0; // with the heading above it
  else if (top < list.scrollTop) list.scrollTop = top;
  else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
}

// Puts the panel under its field, or above it when there is no room.
function place() {
  const { box, field, above, room } = now;
  if (box.id === 'picker' || !room) return;
  const { left, top, bottom, width } = field.closest('.field').getBoundingClientRect();
  const page = box.offsetParent.getBoundingClientRect();
  box.style.width = `${width}px`;
  box.style.maxHeight = `${Math.min(room, PANEL_HEIGHT)}px`;
  box.style.left = `${left - page.left}px`;
  box.style.top = `${(above ? top - GAP - box.offsetHeight : bottom + GAP) - page.top}px`;
  box.classList.toggle('above', above);
}

// One panel and one sheet, shared by every list.
function addPanels() {
  if (byId('combo-panel')) return;
  document.querySelector('main').insertAdjacentHTML('beforeend', `<div id="combo-panel" hidden><div id="combo-list" class="combo-list" role="listbox"></div><p class="combo-none" role="status"></p></div>`);
  document.body.insertAdjacentHTML('beforeend', `<dialog id="picker" aria-labelledby="picker-title">
    <div class="grab" aria-hidden="true"></div>
    <button type="button" class="close press" data-close aria-label="Close"><span>${CLOSE_ICON}</span></button>
    <h2 id="picker-title"></h2>
    <div class="find-box">${SEARCH_ICON}<input id="picker-words" type="text" role="combobox" aria-expanded="true" aria-controls="picker-list" aria-autocomplete="list" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Search"></div>
    <div id="picker-list" class="combo-list" role="listbox"></div><p class="combo-none" role="status"></p></dialog>`);
  const sheet = byId('picker');
  listen(byId('picker-words'));
  closesWith(sheet, () => close());
  for (const box of [byId('combo-panel'), sheet]) {
    box.addEventListener('mousedown', (event) => { if (!event.target.closest('input')) event.preventDefault(); }); // the field keeps the focus
    box.addEventListener('click', ({ target }) => {
      const row = target.closest('[role=option]');
      if (row) choose(now.shown[row.dataset.at]);
      else if (target.closest('a')) close(false);
    });
    box.addEventListener('pointermove', ({ target, pointerType }) => {
      const row = pointerType === 'mouse' && target.closest('[role=option]');
      if (row && now && Number(row.dataset.at) !== now.at) move(Number(row.dataset.at));
    });
  }
  byId('combo-panel').addEventListener('keydown', (event) => { // on the link
    if (event.key === 'Escape' || event.key === 'Tab') close();
  });
  byId('combo-panel').addEventListener('focusout', ({ relatedTarget }) => {
    if (now && relatedTarget !== now.input) close(false);
  });
  window.addEventListener('resize', () => { if (!phone.matches) close(false); });
  // The phone's keyboard covers the end of the list, so the list gets that much room to scroll.
  window.visualViewport?.addEventListener('resize', () => {
    byId('picker-list').style.paddingBottom = `${Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop)}px`;
  });
}
