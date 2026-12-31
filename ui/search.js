// The search form: amount, country, school, the school's quote and the due date.
import { track } from '../analytics.js';
import { CORRIDORS, RESTRICTED, findCorridor, isRestricted } from '../corridors.js';
import { byId, escapeHtml, link } from '../html.js';
import { findSchool } from '../schools.js';
import { PRESETS, presetHint } from '../presets.js';
import { parseAmount } from '../math.js';
import { rateOn } from '../rates.js';
import { todayIso } from '../dates.js';
import { cad, home, day, rate } from '../format.js';
import { findRoutes, schoolTotal } from '../routes.js';
import { state, setState } from '../state.js';

export function setupSearch({ schools }, data) {
  const form = byId('search-form');
  const fields = form.elements;

  fields.corridor.innerHTML = `
    ${CORRIDORS.map((c) => `<option value="${c.code}">${c.country} (${c.code})</option>`).join('')}
    <optgroup label="Under sanctions">${RESTRICTED.map((name) => `<option>${name}</option>`).join('')}</optgroup>`;
  fields.school.innerHTML += [...schools]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`)
    .join('');
  fields.due.min = todayIso();

  setupPresets(form);

  const showHints = () => {
    const code = fields.corridor.value;
    const restricted = isRestricted(code);
    byId('quote-box').hidden = restricted;
    byId('quote-total-box').hidden = fields.quoteType.value !== 'total';
    byId('quote-rate-box').hidden = fields.quoteType.value !== 'rate';
    form.querySelectorAll('[data-currency]').forEach((span) => { span.textContent = code; });
    byId('reference').innerHTML = restricted ? '' : referenceText(data.rates, code, parseAmount(fields.amount.value));
  };
  form.addEventListener('input', ({ target }) => {
    const message = byId(`${target.id}-error`);
    if (message) message.textContent = '';
    target.removeAttribute('aria-invalid');
    showHints();
  });
  form.addEventListener('change', showHints);
  showHints();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { errors, search } = readSearch(form, data.rates);
    showErrors(form, errors);
    if (!search) return;
    run(search);
    track('comparison');
    byId('results-title').focus({ preventScroll: true });
    byId('results').scrollIntoView({ block: 'start' });
  });

  const run = (search) => {
    const { corridor, schoolId } = search;
    const routes = isRestricted(corridor)
      ? []
      : findRoutes({ ...search, ...data, school: findSchool(schools, schoolId), today: todayIso() });
    setState({ ...search, routes });
  };

  form.querySelector('.go').disabled = false; // off until the data has loaded

  // Adding or removing a price on the results repeats the last search with it.
  document.addEventListener('extras-changed', () => run({ ...state }));
}

function setupPresets(form) {
  const amount = form.elements.amount;
  const box = byId('presets');
  box.innerHTML = PRESETS
    .map((p) => `<label><input type="radio" name="preset" value="${p.id}"><span>${p.label}</span></label>`)
    .join('');
  const choose = (id) => {
    box.querySelector(`[value=${id}]`).checked = true;
    byId('amount-hint').textContent = presetHint(id);
  };
  box.addEventListener('change', ({ target }) => {
    const preset = PRESETS.find((p) => p.id === target.value);
    choose(preset.id);
    if (preset.cad) amount.value = preset.cad.toLocaleString('en-CA');
    else amount.select();
  });
  amount.addEventListener('input', () => choose('custom'));
  choose('custom');
  amount.value = state.cad.toLocaleString('en-CA');
}

function readSearch(form, rates) {
  const { amount, corridor, school, due, quoteType, total, rate: rateField, fee } = form.elements;
  const errors = {};
  const cadAmount = parseAmount(amount.value);
  if (!(cadAmount > 0)) errors.amount = 'Enter an amount in numbers, for example 10,000.';
  if (!school.value) errors.school = 'Choose your school.';
  if (due.value && due.value < todayIso()) errors.due = 'This date has passed. Choose today or later.';

  let quote = null;
  const restricted = isRestricted(corridor.value);
  if (!restricted && quoteType.value === 'total' && total.value.trim()) {
    const value = parseAmount(total.value);
    if (value > 0) quote = { total: value, fee: null };
    else errors.total = 'Enter the total in numbers, for example 669,000.';
  }
  if (!restricted && quoteType.value === 'rate' && (rateField.value.trim() || fee.value.trim())) {
    const quotedRate = parseAmount(rateField.value);
    const quotedFee = fee.value.trim() ? parseAmount(fee.value) : 0;
    const reference = rateOn(rates, corridor.value, todayIso());
    if (!(quotedRate > 0)) errors.rate = 'Enter the rate in numbers, for example 66.9.';
    if (quotedFee === null) errors.fee = 'Enter the fee in numbers, or leave it empty.';
    if (quotedRate > 0 && quotedFee !== null && cadAmount > 0 && reference) {
      quote = { total: schoolTotal({ rate: quotedRate, fee: quotedFee }, cadAmount, reference.mid), fee: quotedFee };
    }
  }
  if (Object.keys(errors).length) return { errors, search: null };
  return {
    errors,
    search: { cad: cadAmount, corridor: corridor.value, schoolId: school.value, dueDate: due.value, quote, extras: state.extras },
  };
}

function showErrors(form, errors) {
  for (const input of form.elements) {
    const message = input.id && byId(`${input.id}-error`);
    if (!message) continue;
    message.textContent = errors[input.name] ?? '';
    if (errors[input.name]) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  form.querySelector('[aria-invalid=true]')?.focus();
}

function referenceText(rates, code, amount) {
  const reference = rateOn(rates, code, todayIso());
  if (!reference) return `We don't have a recent mid-market rate for ${findCorridor(code).name}.`;
  const { mid, date, source } = reference;
  const fair = amount > 0 ? ` ${cad(amount)} is ${home(amount * mid, code)} before any fees or markup.` : '';
  return `Mid-market rate for ${day(date)}: 1 CAD = ${rate(mid)} ${code} (${link(source.url, source.name)}).${fair}`;
}
