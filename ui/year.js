// "Your full-year money map"
import { byId } from '../html.js';
import { cad, percent } from '../format.js';
import { parseAmount } from '../math.js';
import { GIC_AMOUNT } from '../presets.js';
import { state, onChange } from '../state.js';
import { yearMap } from '../year.js';
import { preview, usNote } from './preview.js';
import { field, clearErrorsOnInput } from './quote-fields.js';

const AMOUNTS = ['tuition', 'gic', 'rent', 'living', 'months'];

export function setupYear() {
  const form = byId('year-form');
  const number = 'inputmode="decimal"';
  const money = `${number} data-money="CAD"`;
  byId('year-fields').innerHTML = [
    field({ prefix: 'year', name: 'tuition', label: 'Tuition for the year (CAD)', attributes: `${money} placeholder="e.g. 40,000"` }),
    field({ prefix: 'year', name: 'gic', label: 'Proof of funds / GIC (CAD)', hint: 'Use 0 if you have already sent it.', attributes: `${money} value="${GIC_AMOUNT.toLocaleString('en-CA')}"` }),
    field({ prefix: 'year', name: 'months', label: 'Months in Canada', attributes: `${number} value="8"` }),
    field({ prefix: 'year', name: 'rent', label: 'Rent sent from home, per month (CAD)', hint: 'Your GIC is paid back to you monthly, so only count money sent on top of it.', attributes: `${money} value="0"` }),
    field({ prefix: 'year', name: 'living', label: 'Other money from home, per month (CAD)', attributes: `${money} value="0"` }),
    field({ prefix: 'year', name: 'markup', label: "Markup on your school's portal (%)", hint: 'Filled in from your last comparison. You can change it.', attributes: `${number} placeholder="e.g. 1.5"` }),
    field({ prefix: 'year', name: 'alternative', label: "Markup on the cheapest other route (%)", hint: 'Filled in from your last comparison. You can change it.', attributes: `${number} placeholder="e.g. 1.2"` }),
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
  if (!plan.tuition) {
    return preview('Enter your yearly tuition to start.', [
      'Everything you send this year, split by type', 'How much of it goes to exchange-rate markup', "What you'd save with the cheapest other route",
    ], usNote(state.dest, "This tool covers money sent to Canada. It doesn't add up US dollar payments yet."));
  }
  return yearAnswer(plan, share(values.markup), share(values.alternative));
}

const COLOURS = { 'Proof of funds / GIC': 'slate', Rent: 'pale', 'Monthly money': 'blue' }; // tuition is black

// markup and alternative are shares, such as 0.015, or null when we don't know them.
export function yearAnswer(plan, markup, alternative) {
  const map = yearMap(plan, markup ?? 0, alternative);
  const lines = map.lines.filter((line) => line.cad);
  const title = markup === null
    ? `<p class="big">You will send ${cad(map.totalCad)} to Canada this year.</p><p>Compare your options first, or type a percentage, to see what the transfers cost.</p>`
    : `<p class="big">The exchange-rate markup takes about <span class="accent">${cad(map.lost)}</span> of your year.</p>`;
  const compared = markup !== null && map.saving > 0
    ? `<p>With the cheapest other route (${percent(alternative)}) it's ${cad(map.lostWithAlternative)}. You save ${cad(map.saving)}.</p>`
    : '';
  return `<div class="res lift">${title}${compared}
    <div class="bar tall" aria-hidden="true">${lines.map((line) => `<i class="${COLOURS[line.label] ?? ''}" style="width: ${(line.cad / map.totalCad) * 100}%"></i>`).join('')}</div>
    <dl class="facts">${lines.map((line) => `<dt><i class="${COLOURS[line.label] ?? ''}"></i>${line.label}</dt><dd>${cad(line.cad)}</dd>`).join('')}
      <dt class="strong">Sent this year</dt><dd class="strong">${cad(map.totalCad)}</dd></dl>
    ${markup === null ? '' : '<p class="hint">An estimate: it assumes every transfer costs the same percentage.</p>'}</div>`;
}
