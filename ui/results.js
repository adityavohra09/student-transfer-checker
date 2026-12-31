// The results: a headline, the sort and filter bar, and one card per route.
import { byId, escapeHtml, link } from '../html.js';
import { cad, day } from '../format.js';
import { findCorridor, isRestricted, RESTRICTED_SOURCES } from '../corridors.js';
import { filterRoutes, headline, sortRoutes } from '../routes.js';
import { findSchool } from '../schools.js';
import { state, onChange } from '../state.js';
import { routeCard } from './route-card.js';
import { schoolCard } from './school-card.js';

export function setupResults({ schools, lastChecked }, providers) {
  const bar = byId('result-bar');
  const showCards = () => {
    const chosen = filterRoutes(state.routes, { method: bar.elements.method.value, inTime: bar.elements.inTime.checked });
    byId('result-count').textContent = `${chosen.length} of ${state.routes.length} ${state.routes.length === 1 ? 'option' : 'options'}`;
    byId('cards').innerHTML = chosen.length
      ? sortRoutes(chosen, bar.elements.sort.value).map((route) => `<li>${routeCard(route, state.corridor)}</li>`).join('')
      : '<li class="empty">No option matches these filters. Clear a filter to see more.</li>';
  };
  byId('cards').addEventListener('click', (event) => {
    if (!event.target.closest('[data-ask]')) return;
    event.preventDefault(); // the address bar is used for school links
    const { quoteType, total, rate } = byId('search-form').elements;
    (quoteType.value === 'rate' ? rate : total).focus();
  });
  bar.addEventListener('change', showCards);
  bar.addEventListener('submit', (event) => event.preventDefault());

  const show = () => {
    const school = findSchool(schools, state.schoolId);
    byId('school-info').hidden = !school;
    if (school) byId('school-info').innerHTML = schoolCard(school, lastChecked);
    byId('results').hidden = !state.routes;
    if (!state.routes) return;

    const restricted = isRestricted(state.corridor);
    byId('restricted').hidden = !restricted;
    bar.hidden = !state.routes.length;
    byId('cards').hidden = !state.routes.length;
    if (restricted) {
      byId('cards').innerHTML = '';
      byId('results-title').textContent = `Payments from ${state.corridor} need the school's help`;
      byId('results-summary').textContent = '';
      byId('restricted').innerHTML = restrictedMessage(school);
      byId('country-note').hidden = true;
      byId('gaps').hidden = true;
      return;
    }
    if (!state.routes.length) {
      byId('results-title').textContent = "We can't compare this one today";
      byId('results-summary').textContent = `We don't have a recent mid-market rate for ${state.corridor}. Try again tomorrow.`;
      return;
    }
    bar.elements.inTime.disabled = !state.dueDate;
    if (!state.dueDate) bar.elements.inTime.checked = false;
    byId('results-title').textContent = headline(state.routes);
    const due = state.dueDate ? `, due ${day(state.dueDate)}` : '';
    byId('results-summary').textContent = `${cad(state.cad)} from ${findCorridor(state.corridor).country} to ${school.name}${due}`;
    showCards();
    showCountryNote();
    showGaps(providers);
  };
  onChange(show);
  show();
}

function restrictedMessage(school) {
  const sources = RESTRICTED_SOURCES.map((s) => link(s.url, s.name)).join(' and ');
  return `<p>The payment companies Canadian schools use say they can't accept payments from ${escapeHtml(state.corridor)}, or only after a special review. We don't show options here, because a payment could be blocked or sent back.</p>
    <p><strong>Contact the student accounts office at ${escapeHtml(school.name)}</strong> and ask which ways to pay are open to you. Don't use an agent who offers to pay for you.</p>
    <p class="hint">Sources: ${sources}. ${link(school.source, "Your school's payment page")}.</p>`;
}

function showCountryNote() {
  const { rule, country } = findCorridor(state.corridor);
  const box = byId('country-note');
  box.hidden = !rule;
  if (rule) {
    box.innerHTML = `<h3>Sending from ${country}</h3><p>${escapeHtml(rule.text)}</p>
      <p class="hint">Rules change, and this is not legal advice. Source: ${link(rule.source, rule.sourceName)}.</p>`;
  }
}

function showGaps({ noPrice }) {
  const missing = noPrice.filter((item) => item.currency === state.corridor);
  const box = byId('gaps');
  box.hidden = !missing.length;
  box.innerHTML = `<h3>What we couldn't include</h3>
    <ul>${missing.map((m) => `<li><strong>${escapeHtml(m.name)}:</strong> ${escapeHtml(m.why)} ${link(m.source, 'Where we looked')}, ${day(m.checked)}.</li>`).join('')}</ul>`;
}
