// "Your payment": where the money comes from, which school, and how much.
import { CORRIDORS, findCorridor } from '../corridors.js';
import { byId, escapeHtml, link } from '../html.js';
import { state, setState, onChange } from '../state.js';

export function setupPayment() {
  const corridor = byId('corridor');
  corridor.innerHTML = CORRIDORS
    .map((c) => `<option value="${c.code}">${c.country} (${c.code} to CAD)</option>`)
    .join('');
  corridor.value = state.corridor;
  corridor.addEventListener('change', () => setState({ corridor: corridor.value }));

  onChange(showCountryRule);
  showCountryRule();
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
