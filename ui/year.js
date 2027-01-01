// "Your full-year money map"
import { byId } from '../html.js';
import { cad, percent } from '../format.js';
import { parseAmount } from '../math.js';
import { GIC_AMOUNT } from '../presets.js';
import { state, onChange } from '../state.js';
import { yearMap } from '../year.js';
import { field, clearErrorsOnInput } from './quote-fields.js';

const AMOUNTS = ['tuition', 'gic', 'rent', 'living', 'months'];

export function setupYear() {
  const form = byId('year-form');
  const number = 'inputmode="decimal"';
  byId('year-fields').innerHTML = [
    field({ prefix: 'year', name: 'tuition', label: 'Tuition for the year (CAD)', attributes: number }),
    field({ prefix: 'year', name: 'gic', label: 'Proof of funds / GIC (CAD)', hint: 'Use 0 if you have already sent it.', attributes: `${number} value="${GIC_AMOUNT.toLocaleString('en-CA')}"` }),
    field({ prefix: 'year', name: 'months', label: 'Months in Canada', attributes: `${number} value="8"` }),
    field({ prefix: 'year', name: 'rent', label: 'Rent sent from home, per month (CAD)', hint: 'Your GIC is paid back to you monthly, so only count money sent on top of it.', attributes: `${number} value="0"` }),
    field({ prefix: 'year', name: 'living', label: 'Other money from home, per month (CAD)', attributes: `${number} value="0"` }),
    field({ prefix: 'year', name: 'markup', label: "Your school portal's true cost (%)", hint: 'Filled in from your last comparison. You can change it.', attributes: number }),
    field({ prefix: 'year', name: 'alternative', label: "Best alternative's true cost (%)", hint: 'Filled in from your last comparison. You can change it.', attributes: number }),
  ].join('');
  clearErrorsOnInput(form);

  // Percentages follow the comparison until the person types their own.
  const typed = new Set();
  const fillFromComparison = () => {
    const routes = state.dest === 'CAD' ? state.routes : null; // this tool is about money sent to Canada
    const best = (isSchool) => (routes ?? [])
      .filter((r) => (r.kind === 'school') === isSchool && !r.suspicious && !r.uncertain && r.feeKnown && r.total !== null)
      .map((r) => r.markup)
      .sort((a, b) => a - b)[0];
    for (const [name, isSchool] of [['markup', true], ['alternative', false]]) {
      const share = best(isSchool);
      if (!typed.has(name)) form.elements[name].value = share === undefined ? '' : (Math.max(share, 0) * 100).toFixed(2);
    }
  };

  const show = () => { byId('year-result').innerHTML = result(form); };
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', ({ target }) => {
    if (target.value) typed.add(target.name);
    else typed.delete(target.name);
    show();
  });
  const refresh = () => {
    fillFromComparison();
    show();
  };
  onChange(refresh);
  refresh();
}

function result(form) {
  const values = {};
  const errors = {};
  for (const name of [...AMOUNTS, 'markup', 'alternative']) {
    const text = form.elements[name].value.trim();
    values[name] = text ? parseAmount(text.replace('%', '')) : null;
    if (text && values[name] === null) errors[name] = 'Enter a number.';
  }
  if (Object.keys(errors).length) {
    for (const name of Object.keys(errors)) form.querySelector(`#year-${name}-error`).textContent = errors[name];
    return '<p class="empty">Fix the highlighted number to see your year.</p>';
  }
  const plan = Object.fromEntries(AMOUNTS.map((name) => [name, values[name] ?? 0]));
  const share = (value) => (value === null ? null : value / 100);
  const map = yearMap(plan, share(values.markup) ?? 0, share(values.alternative));
  if (!plan.tuition) return '<p class="empty">Enter your yearly tuition to start.</p>';

  const lines = map.lines.filter((l) => l.cad).map((l) => `<dt>${l.label}</dt><dd>${cad(l.cad)}</dd>`).join('');
  const total = `<dl class="facts">${lines}<dt>Total sent to Canada</dt><dd><strong>${cad(map.totalCad)}</strong></dd></dl>`;
  if (values.markup === null) return `${total}<p class="empty">Compare your options first, or type a percentage, to see what the transfers cost.</p>`;
  const compared = map.saving > 0
    ? `<p>With the best alternative (${percent(share(values.alternative))}) it would be ${cad(map.lostWithAlternative)}. That keeps ${cad(map.saving)} with you.</p>`
    : '';
  return `<p class="big bad">${cad(map.lost)} lost to fees and exchange rates this year.</p>${compared}${total}
    <p class="hint">An estimate: it assumes every transfer costs the same percentage.</p>`;
}
