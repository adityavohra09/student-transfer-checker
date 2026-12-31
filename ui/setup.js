// "Your payment": where the money comes from, which school, and how much.
import { CORRIDORS, findCorridor } from '../corridors.js';
import { byId, escapeHtml, link } from '../html.js';
import { findSchool } from '../schools.js';
import { schoolCard } from './school-card.js';
import { PRESETS, presetHint } from '../presets.js';
import { parseAmount } from '../math.js';
import { rateOn } from '../rates.js';
import { todayIso } from '../dates.js';
import { cad, home, day, rate } from '../format.js';
import { state, setState, onChange } from '../state.js';

export function setupPayment(schoolData, rates) {
  const corridor = byId('corridor');
  corridor.innerHTML = CORRIDORS
    .map((c) => `<option value="${c.code}">${c.country} (${c.code} to CAD)</option>`)
    .join('');
  corridor.value = state.corridor;
  corridor.addEventListener('change', () => setState({ corridor: corridor.value }));

  const school = byId('school');
  school.innerHTML += [...schoolData.schools]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`)
    .join('');
  school.addEventListener('change', () => setState({ schoolId: school.value }));

  setupAmount();

  const show = () => {
    showReference(rates);
    showCountryRule();
    showSchool(schoolData);
  };
  onChange(show);
  show();
}

function setupAmount() {
  const presets = byId('presets');
  const amount = byId('amount');

  presets.innerHTML = PRESETS
    .map((p) => `<label><input type="radio" name="preset" value="${p.id}">${p.label}</label>`)
    .join('');

  const choose = (id) => {
    presets.querySelector(`[value=${id}]`).checked = true;
    byId('amount-hint').textContent = presetHint(id);
  };

  const readAmount = () => {
    const cad = parseAmount(amount.value);
    const valid = cad > 0;
    amount.setAttribute('aria-invalid', String(!valid));
    byId('amount-error').textContent = valid ? '' : 'Enter an amount in numbers, for example 20,000.';
    setState({ cad: valid ? cad : null });
  };

  presets.addEventListener('change', (event) => {
    const preset = PRESETS.find((p) => p.id === event.target.value);
    choose(preset.id);
    if (preset.cad) {
      amount.value = preset.cad.toLocaleString('en-CA');
      readAmount();
    } else {
      amount.focus();
      amount.select();
    }
  });
  amount.addEventListener('input', () => {
    choose('custom');
    readAmount();
  });

  choose('tuition');
  amount.value = '20,000';
  readAmount();
}

function showSchool({ schools, lastChecked }) {
  const school = findSchool(schools, state.schoolId);
  const box = byId('school-info');
  byId('school').value = state.schoolId;
  box.hidden = !school;
  if (school) box.innerHTML = schoolCard(school, lastChecked);
}

function showCountryRule() {
  const { rule, country } = findCorridor(state.corridor);
  const box = byId('country-rule');
  box.hidden = !rule;
  if (rule) {
    box.innerHTML = `<strong>Sending from ${country}:</strong> ${escapeHtml(rule.text)}
      Rules change, and this is not legal advice. Source: ${link(rule.source, rule.sourceName)}.`;
  }
}

function showReference(rates) {
  const reference = rateOn(rates, state.corridor, todayIso());
  if (!reference) {
    byId('reference').textContent = `We don't have a recent mid-market rate for ${state.corridor}.`;
    return;
  }
  const { mid, date, source } = reference;
  const fair = state.cad ? ` At that rate, ${cad(state.cad)} is ${home(state.cad * mid, state.corridor)} before any fees or markup.` : '';
  byId('reference').innerHTML = `Mid-market rate for ${day(date)}: 1 CAD = ${rate(mid)} ${state.corridor} (${link(source.url, source.name)}).${fair}`;
}
