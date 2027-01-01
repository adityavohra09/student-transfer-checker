// The results: a headline, the sort and filter bar, and one card per route.
import { byId, escapeHtml, link } from '../html.js';
import { day, money } from '../format.js';
import { todayIso } from '../dates.js';
import { rateOn } from '../rates.js';
import { findCorridor } from '../corridors.js';
import { forDestination } from '../destinations.js';
import { filterRoutes, groupRoutes, headline, onlyPortals, sortRoutes } from '../routes.js';
import { findSchool } from '../schools.js';
import { state, onChange } from '../state.js';
import { routeCard } from './route-card.js';
import { schoolCard } from './school-card.js';

// views: the data for each destination, as { CAD, USD }.
export function setupResults({ lastChecked }, views) {
  const bar = byId('result-bar');
  const showCards = () => {
    const chosen = filterRoutes(state.routes, { method: bar.elements.method.value, inTime: bar.elements.inTime.checked });
    byId('result-count').textContent = `${chosen.length} of ${state.routes.length} ${state.routes.length === 1 ? 'option' : 'options'}`;
    byId('cards').innerHTML = chosen.length
      ? groupRoutes(sortRoutes(chosen, bar.elements.sort.value)).map(({ heading, routes }) => (heading ? `<li class="group"><h3>${heading}</h3></li>` : '')
        + routes.map((route) => `<li>${routeCard(route, state.corridor)}</li>`).join('')).join('')
      : '<li class="empty">No option matches these filters. Clear a filter to see more.</li>';
  };
  byId('cards').addEventListener('click', (event) => {
    const note = event.target.closest('[data-note]');
    if (!note && !event.target.closest('[data-ask]')) return;
    event.preventDefault(); // the address bar is used for school links
    if (note) {
      if (!byId(note.dataset.note)) { // a filter is hiding the school's card
        bar.reset();
        showCards();
      }
      const target = byId(note.dataset.note);
      target?.scrollIntoView({ block: 'center' });
      target?.focus({ preventScroll: true });
      return;
    }
    const { quoteType, total, rate } = byId('search-form').elements;
    (quoteType.value === 'rate' ? rate : total).focus();
  });
  bar.addEventListener('change', showCards);
  bar.addEventListener('submit', (event) => event.preventDefault());

  const show = () => {
    const data = views[state.dest];
    const school = findSchool(data.schools, state.schoolId);
    byId('school-info').hidden = !school;
    if (school) byId('school-info').innerHTML = schoolCard(school, lastChecked);
    byId('results').hidden = !state.routes;
    if (!state.routes) return;

    // Before the early return below, so the last country's notes never stay on screen.
    showOnlyPortals(data);
    showCountryNote();
    showGaps(data.allProviders);
    bar.hidden = !state.routes.length;
    byId('cards').hidden = !state.routes.length;
    if (!state.routes.length) {
      const { country } = findCorridor(state.corridor);
      const hasRate = rateOn(data.rates, state.corridor, todayIso());
      byId('results-title').textContent = "We can't compare this one today";
      byId('results-summary').textContent = hasRate
        ? `${school.officialChannels.join(' and ')} doesn't serve ${country}, and we haven't priced other routes yet. Ask your school's student accounts office how to pay.`
        : `We don't have a recent mid-market rate for ${state.corridor}. Try again tomorrow.`;
      return;
    }
    bar.elements.inTime.disabled = !state.dueDate;
    if (!state.dueDate) bar.elements.inTime.checked = false;
    byId('results-title').textContent = headline(state.routes);
    const due = state.dueDate ? `, due ${day(state.dueDate)}` : '';
    byId('results-summary').textContent = `${money(state.cad, state.dest)} from ${findCorridor(state.corridor).country} to ${school.name}${due}`;
    showCards();
  };
  onChange(show);
  show();
}

// Above the results, for a country where the school's portal is all we could price.
function showOnlyPortals(data) {
  const { code, country, ownAccountWarning = '' } = findCorridor(state.corridor);
  const box = byId('only-portals');
  box.hidden = !onlyPortals(data, code, todayIso());
  box.textContent = `We haven't priced other routes from ${country} yet. ${forDestination(ownAccountWarning, state.dest)}`.trim();
}

function showCountryNote() {
  const { rule, country } = findCorridor(state.corridor);
  const box = byId('country-note');
  box.hidden = !rule;
  if (rule) {
    box.innerHTML = `<h3>Sending from ${country}</h3><p>${escapeHtml(forDestination(rule.text, state.dest))}</p>
      <p class="hint">Rules change, and this is not legal advice. Source: ${link(rule.source, rule.sourceName)}.</p>`;
  }
}

// What we couldn't price for this country: gaps we wrote down, and for the US, banks with only a Canadian dollar rate.
export function gapList({ noPrice, providers }, currency, dest) {
  const known = noPrice.filter((item) => item.currency === currency && [dest, 'all'].includes(item.dest ?? 'CAD'));
  const unpriced = providers.filter((p) => p.currency === currency && !(dest === 'USD' ? p.usd : p.markup)).map((p) => p.name);
  const dollars = dest === 'USD' ? 'US' : 'Canadian';
  return unpriced.length ? [...known, { name: unpriced.join(', '), why: `We haven't confirmed a ${dollars} dollar rate yet.` }] : known;
}

function showGaps(providers) {
  const missing = gapList(providers, state.corridor, state.dest);
  const box = byId('gaps');
  box.hidden = !missing.length;
  box.innerHTML = `<h3>What we couldn't include</h3>
    <ul>${missing.map((m) => `<li><strong>${escapeHtml(m.name)}:</strong> ${escapeHtml(m.why)}${m.source ? ` ${link(m.source, 'Where we looked')}, ${day(m.checked)}.` : ''}</li>`).join('')}</ul>`;
}
