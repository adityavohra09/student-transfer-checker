// The fields shared by the quote form and the receipt checker.
import { escapeHtml } from '../html.js';
import { channelGroups, checkQuote } from '../quotes.js';
import { todayIso } from '../dates.js';

export function field({ prefix, name, label, hint = '', type = 'text', attributes = '' }) {
  const id = `${prefix}-${name}`;
  const input = `<input id="${id}" name="${name}" type="${type}" autocomplete="off" aria-describedby="${id}-hint ${id}-error" ${attributes}>`;
  // An empty date or time says what to do, instead of the browser's own placeholder.
  const empty = { date: 'Choose date', time: 'Add' }[type];
  return `<div class="field${empty ? ' wide' : ''}">
    <label for="${id}">${label}</label>
    ${empty ? `<span class="due-box unset" data-empty="${empty}">${input}</span>` : input}
    <p id="${id}-hint" class="hint">${hint}</p>
    <p id="${id}-error" class="error"></p>
  </div>`;
}

export function providerField(prefix, label) {
  const id = `${prefix}-provider`;
  return `<div class="field wide">
    <label for="${id}">${label}</label>
    <select id="${id}" name="provider" aria-describedby="${id}-error"></select>
    <p id="${id}-error" class="error"></p>
  </div>`;
}

export function fillProviders(form, school) {
  const select = form.elements.provider;
  const chosen = select.value;
  const groups = channelGroups(school).map(({ label, channels }) => {
    const options = channels.map((c) => `<option>${escapeHtml(c)}</option>`).join('');
    return `<optgroup label="${escapeHtml(label)}">${options}</optgroup>`;
  });
  select.innerHTML = `<option value="">Choose provider</option>${groups.join('')}`;
  select.value = chosen;
  if (select.selectedIndex < 0) select.value = '';
}

export function showErrors(form, errors) {
  for (const input of form.elements) {
    const message = input.name && form.querySelector(`#${input.id}-error`);
    if (!message) continue;
    message.textContent = errors[input.name] ?? '';
    input.setAttribute('aria-invalid', String(Boolean(errors[input.name])));
  }
  form.querySelector('[aria-invalid=true]')?.focus();
}

// Clears a field's error as soon as the person starts fixing it.
export function clearErrorsOnInput(form) {
  form.addEventListener('input', ({ target }) => {
    const message = form.querySelector(`#${target.id}-error`);
    if (message) message.textContent = '';
    target.removeAttribute('aria-invalid');
    target.closest('.due-box')?.classList.toggle('unset', !target.value);
  });
}

export function readQuote(form) {
  const values = Object.fromEntries(new FormData(form));
  return checkQuote({ fee: '', time: '', days: '', ...values }, todayIso());
}
