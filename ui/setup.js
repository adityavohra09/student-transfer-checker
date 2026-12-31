// "Your payment": where the money comes from, which school, and how much.
import { CORRIDORS, findCorridor } from '../corridors.js';
import { byId, escapeHtml, link } from '../html.js';
import { findSchool } from '../schools.js';
import { schoolCard } from './school-card.js';
import { state, setState, onChange } from '../state.js';

export function setupPayment(schoolData) {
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

  const show = () => {
    showCountryRule();
    showSchool(schoolData);
  };
  onChange(show);
  show();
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
