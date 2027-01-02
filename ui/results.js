// The results: the cheapest route, the dot strip, and one row per route. A row opens the full details.
import { byId, escapeHtml, link } from '../html.js';
import { day, home, midSentence, money, rate } from '../format.js';
import { todayIso } from '../dates.js';
import { rateOn } from '../rates.js';
import { findCorridor } from '../corridors.js';
import { forDestination } from '../destinations.js';
import { guideFor, guideHtml } from '../guides.js';
import { filterRoutes, groupRoutes, portalsOnlyNote, sortRoutes } from '../routes.js';
import { findSchool } from '../schools.js';
import { state, onChange } from '../state.js';
import { dotStrip } from '../strip.js';
import { summary } from '../summary.js';
import { closeDetails, openDetails, setupDetails } from './details.js';
import { slug } from './route-card.js';
import { routeRow } from './route-row.js';
import { schoolCard, schoolRow } from './school-card.js';
import { askForQuote } from './search.js';

// views: the data for each destination, as { CAD, USD }.
export function setupResults({ lastChecked }, views) {
  const bar = byId('result-bar');
  setupDetails();
  const showList = () => {
    const chosen = filterRoutes(state.routes, { method: bar.elements.method.value, inTime: bar.elements.inTime.checked });
    const strip = dotStrip(state.routes);
    const role = (route) => strip?.dots.find((dot) => dot.key === route.key)?.role;
    byId('result-count').textContent = `${chosen.length} of ${state.routes.length} ${state.routes.length === 1 ? 'option' : 'options'}`;
    byId('cards').innerHTML = chosen.length
      ? groupRoutes(sortRoutes(chosen, bar.elements.sort.value)).map(({ heading, routes }) => (heading ? `<h3 class="list-heading">${heading}</h3>` : '')
        + `<ul class="group route-list">${routes.map((route) => `<li class="row-item">${routeRow(route, state.corridor, role(route))}</li>`).join('')}</ul>`).join('')
      : '<p class="empty">No option matches these filters. Clear a filter to see more.</p>';
    byId('strip').querySelectorAll('.dot').forEach((dot) => dot.classList.toggle('off', !chosen.some((route) => route.key === dot.dataset.key)));
  };
  const open = (key, row) => openDetails(state.routes.find((route) => route.key === key), state.corridor, row);
  byId('cards').addEventListener('click', (event) => {
    const row = event.target.closest('[data-key]');
    if (row) open(row.dataset.key, row);
  });
  // Links inside the details: to the note about an estimate, which is in the portal's own details, and to the quote box.
  byId('details-body').addEventListener('click', (event) => {
    const note = event.target.closest('[data-note]');
    if (!note && !event.target.closest('[data-ask]')) return;
    event.preventDefault(); // the address bar is used for school links
    if (note) {
      const portal = state.routes.find((route) => `note-${slug(route.key)}` === note.dataset.note);
      if (!portal) return;
      open(portal.key, byId('cards').querySelector(`[data-key="${CSS.escape(portal.key)}"]`));
      const target = byId(note.dataset.note);
      target.scrollIntoView({ block: 'center' });
      target.focus({ preventScroll: true });
      return;
    }
    closeDetails(false);
    askForQuote('quote-row');
  });
  byId('only-portals').addEventListener('click', (event) => {
    if (!event.target.closest('[data-ask]')) return;
    event.preventDefault();
    askForQuote('bank-row');
  });
  bar.addEventListener('change', showList);
  bar.addEventListener('submit', (event) => event.preventDefault());

  let shownSchool = null;
  const show = () => {
    const data = views[state.dest];
    const school = findSchool(data.schools, state.schoolId);
    byId('school-info').hidden = !school;
    if (school && school !== shownSchool) {
      byId('school-info').innerHTML = schoolCard(school, lastChecked);
      byId('school-rules').innerHTML = schoolRow(school, lastChecked);
      byId('school-rules').open = false;
    }
    shownSchool = school;
    const onResults = Boolean(state.routes) && state.step === 'results';
    byId('results').hidden = !onResults;
    byId('home').hidden = onResults;
    if (!state.routes) return;

    // Before the early return below, so the last country's notes never stay on screen.
    showOnlyPortals(data);
    showCountryNote(data.guides);
    showGaps(data.allProviders);
    for (const id of ['result-bar', 'cards', 'columns', 'answer', 'strip', 'kicker']) byId(id).hidden = !state.routes.length;
    byId('results-title').classList.toggle('sentence', !state.routes.length);
    if (!state.routes.length) {
      const { country } = findCorridor(state.corridor);
      const hasRate = rateOn(data.rates, state.corridor, todayIso());
      byId('results-title').textContent = "We can't compare this one today";
      byId('results-summary').textContent = hasRate
        ? `${school.officialChannels.join(' and ')} doesn't serve ${country}, and we haven't priced other routes yet. Ask your school's student accounts office how to pay.`
        : `We don't have a recent real rate for ${state.corridor}. Try again tomorrow.`;
      return;
    }
    bar.elements.inTime.disabled = !state.dueDate;
    if (!state.dueDate) bar.elements.inTime.checked = false;
    // Exchange houses only get a button where there are some.
    const exchange = state.routes.some((route) => route.method === 'exchange');
    byId('method-exchange').hidden = !exchange;
    byId('method-seg').style.setProperty('--n', exchange ? 5 : 4);
    if (!exchange && bar.elements.method.value === 'exchange') bar.elements.method.value = 'all';
    showSummary(data, school);
    showStrip();
    showList();
  };
  onChange(show);
  show();
}

function showSummary(data, school) {
  const { title, isName, cheapest, route, saving, estimated } = summary(state.routes);
  const due = state.dueDate ? `, due ${day(state.dueDate)}` : '';
  byId('results-summary').textContent = `${money(state.cad, state.dest)} from ${findCorridor(state.corridor).country} to ${school.name}${cheapest ? '' : due}`;
  byId('kicker').hidden = !cheapest;
  byId('kicker').textContent = `Cheapest way to pay${due}`;
  byId('results-title').textContent = title;
  byId('results-title').classList.toggle('sentence', !isName);
  const { mid, date, source } = state.routes[0].reference;
  const total = route && home(route.total, state.corridor);
  const [code, number] = total?.split(' ') ?? [];
  byId('answer').innerHTML = `
    ${route && !isName ? `<p class="money-label">With ${escapeHtml(midSentence(route.name))}, you pay</p>` : ''}
    ${route ? `<p class="money" style="--len: ${number.length + 2}"><small>${code}</small> ${number}</p>` : ''}
    ${saving ? `<p class="saving"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>${saving}${estimated ? ' (estimate)' : ''}</p>` : ''}
    <p class="rate-line">Real rate ${day(date)}: 1 ${state.dest} = ${rate(mid)} ${state.corridor}, so ${money(state.cad, state.dest)} is ${home(state.cad * mid, state.corridor)}. Source: ${link(source.url, source.name)}.</p>`;
}

const LETTER = 7; // about how wide one letter of a label is, in pixels
const STRIP = 300; // about how wide the strip is on the narrowest phone

function showStrip() {
  const strip = dotStrip(state.routes);
  const box = byId('strip');
  box.hidden = !strip;
  if (!strip) return;
  const { max, dots, gap } = strip;
  const sign = money(0, state.dest).slice(0, 3);
  const amount = (value) => `+${money(Math.round(value), state.dest)}`;
  const best = dots.find((dot) => dot.role === 'best');
  const portal = dots.find((dot) => dot.role === 'portal');
  const room = (dot, text, share) => (share / 100) * STRIP > `${text} ${amount(dot.extra)}`.length * LETTER;
  // Side by side when both labels fit, or one under the other.
  const beside = best && portal && best.x < portal.x && room(best, best.name, best.x) && room(portal, portal.name, 100 - portal.x);
  const place = (dot, toTheLeft) => (beside
    ? (toTheLeft ? `right: calc(${100 - dot.x}% - 9px)` : `left: calc(${dot.x}% - 9px)`)
    : `left: ${dot.x}%; transform: translateX(-${dot.x}%)`);
  const label = (dot, text, toTheLeft) => (dot ? `<span class="strip-label ${dot.role}" style="${place(dot, toTheLeft)}"><b>${escapeHtml(text)}</b> ${amount(dot.extra)}</span>` : '');
  const order = ['', 'official', 'portal', 'best'];
  const spoken = `Extra over the real rate: ${dots.map((dot) => `${dot.name} ${money(Math.round(dot.extra), state.dest)}`).join(', ')}.${gap ? ` The cheapest is ${gap.label} less than your school's portal.` : ''}`;
  const left = gap && Math.min(gap.from, gap.to);
  box.innerHTML = `<div class="strip-head"><h2>Extra over the real rate</h2><span class="hint">${sign}0 to ${sign}${max.toLocaleString('en-CA')}</span></div>
    <div class="strip ${best && portal && !beside ? 'stacked' : ''}" role="img" aria-label="${escapeHtml(spoken)}">
      <span class="axis"></span>
      ${gap ? `<span class="gap" style="left: ${left}%; width: ${Math.abs(gap.to - gap.from)}%"></span>
      <span class="gap-label" style="left: ${(gap.from + gap.to) / 2}%; transform: translateX(-${(gap.from + gap.to) / 2}%)">${gap.label}</span>` : ''}
      ${[...dots].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role)).map((dot) => `<span class="dot ${dot.role}" data-key="${escapeHtml(dot.key)}" style="left: ${dot.x}%"><i></i></span>`).join('')}
      ${label(best, best?.name, true)}${label(portal, portal?.name, false)}
    </div>
    <p class="hint">Each dot is one route with a full price, in ${sign} over the real rate. Left is cheaper. Black dots are the school's official portals.</p>`;
}

// Above the results, for a country where the school's portal is all we could price.
function showOnlyPortals(data) {
  const corridor = findCorridor(state.corridor);
  const note = portalsOnlyNote(data, corridor, todayIso());
  const box = byId('only-portals');
  box.hidden = !note;
  const ask = state.bankQuote ? '' : 'Have a quote from your bank? <a href="#bank-total" data-ask>Add it to compare.</a>';
  box.innerHTML = [note, ask, forDestination(corridor.ownAccountWarning ?? '', state.dest)].filter(Boolean).join(' ');
}

// The full guide where there is one, or else the one rule worth knowing.
function showCountryNote(guides) {
  const { rule, country } = findCorridor(state.corridor);
  const guide = guideFor(guides, state.corridor);
  const box = byId('country-note');
  box.hidden = !guide && !rule;
  box.classList.toggle('guide', Boolean(guide));
  if (guide) {
    box.innerHTML = `<h2>Sending from ${country}</h2>${guideHtml(guide, { dest: state.dest, onResults: true })}
      <p class="hint"><a href="#${guide.id}">Open this guide on its own page</a> to share it.</p>`;
  } else if (rule) {
    box.innerHTML = `<h2>Sending from ${country}</h2><p>${escapeHtml(forDestination(rule.text, state.dest))}</p>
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
  box.innerHTML = `<h2>What we couldn't include</h2>
    <ul>${missing.map((m) => `<li><strong>${escapeHtml(m.name)}:</strong> ${escapeHtml(m.why)}${m.source ? ` <span class="nowrap">${link(m.source, `Checked ${day(m.checked)}`)}.</span>` : ''}</li>`).join('')}</ul>`;
}
