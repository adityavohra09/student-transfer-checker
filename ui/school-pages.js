// One view per school, opened by links like #laurier, #ottawa or #nyu.
import { byId, escapeHtml, link } from '../html.js';
import { findSchool, readSchoolLink, searchSchools, wireRule } from '../schools.js';
import { state, setState, onChange } from '../state.js';

const CHEVRON = '<svg class="icon" viewBox="0 0 9 15" aria-hidden="true"><path d="m1.5 1.5 6 6-6 6"/></svg>';
const cell = (label, value, style = '') => `<span class="${style}"><span class="lbl">${label}: </span>${escapeHtml(value)}</span>`;

// One row: a stacked card on a phone, a line of the table on a laptop. The whole row opens the school.
export function schoolItem(school) {
  const portals = school.officialChannels;
  const isUs = 'usBankPayment' in school;
  const rules = isUs
    ? cell('eCheck/ACH', school.usBankPayment ? 'Accepted' : 'Not confirmed', school.usBankPayment ? 'ok' : '')
      + `<span class="from">${link(school.source, 'Source')}</span>`
    : cell('Bank bill payment', school.acceptsCanadianBillPayment ? 'Accepted' : 'Not accepted', school.acceptsCanadianBillPayment ? 'ok' : '')
      + cell('Card', school.canadianCreditCard) + cell('Direct wire', wireRule(school.wireAccepted, school.wireFee));
  return `<li class="srow">
    <span><a class="name" href="#${school.id}">${escapeHtml(school.name)}</a><span class="place">${escapeHtml(school.province ?? school.state ?? '')}</span></span>
    <span class="portals">${portals.length
      ? `<span class="visually-hidden">${escapeHtml(portals.join(', '))}</span>${portals.map((name) => `<span class="chip" aria-hidden="true">${escapeHtml(name)}</span>`).join('')}`
      : escapeHtml(school.directWire)}</span>
    ${rules}${CHEVRON}</li>`;
}

function setupSchoolList({ schools, usSchools }) {
  const byName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name));
  const lists = { CAD: byName(schools), USD: byName(usSchools) };
  const form = byId('school-finder');
  byId('ca-count').textContent = schools.length;
  byId('us-count').textContent = usSchools.length;
  const show = () => {
    const dest = form.elements.list.value;
    const found = searchSchools(lists[dest], form.elements.words.value);
    const other = searchSchools(lists[dest] === lists.CAD ? lists.USD : lists.CAD, form.elements.words.value);
    const isUs = dest === 'USD';
    byId('us-head').hidden = !isUs || !found.length;
    byId('ca-head').hidden = isUs || !found.length;
    byId('school-list').className = `group school-list ${isUs ? 'us' : ''}`;
    byId('school-list').innerHTML = found.map(schoolItem).join('');
    byId('school-list').hidden = !found.length;
    byId('no-match').textContent = found.length ? ''
      : `No school matches that here.${other.length ? ` ${other.length} ${other.length === 1 ? 'matches' : 'match'} under ${isUs ? 'Canada' : 'United States'}.` : ' Try part of its name.'}`;
  };
  form.addEventListener('input', show);
  form.addEventListener('submit', (event) => event.preventDefault());
  let dest = null;
  const follow = () => {
    if (state.dest === dest) return;
    dest = state.dest;
    form.elements.list.value = dest;
    show();
  };
  onChange(follow);
  follow();
}

export function setupSchoolPages({ schools, usSchools }) {
  const title = document.title;
  const heading = byId('page-heading').textContent;
  const all = [...schools, ...usSchools];

  setupSchoolList({ schools, usSchools });

  const show = () => {
    const school = findSchool(all, state.schoolId);
    byId('page-heading').textContent = school ? `Paying ${school.name} from abroad.` : heading;
    byId('home').classList.toggle('linked', Boolean(school)); // on a phone, go straight to the form
    document.title = school ? `${school.name}: true cost of paying from abroad | Clorne` : title;
    byId('school').value = state.schoolId;
    if (school) byId('no-school').hidden = true;
    // Keep the address in step with the search, without adding to the back button.
    const onSearch = !byId('search').hidden;
    if (!school && onSearch && findSchool(all, location.hash.slice(1))) history.replaceState(null, '', location.pathname);
    if (school && onSearch && location.hash !== `#${school.id}`) history.replaceState(null, '', `#${school.id}`);
  };

  const openLinkedSchool = () => {
    const { school, unknown } = readSchoolLink(all, location.hash, byId);
    if (unknown) setState({ schoolId: '', quote: null, routes: null }); // never keep showing the last school
    byId('no-school').hidden = !unknown;
    if (!school) return; // a tab such as #receipt
    if (state.routes && school.id === state.schoolId) return; // the back and forward buttons keep the results
    setState({ dest: usSchools.includes(school) ? 'USD' : 'CAD', schoolId: school.id, routes: null });
    byId('page-title').focus({ preventScroll: true });
  };

  window.addEventListener('hashchange', openLinkedSchool);
  onChange(show);
  openLinkedSchool();
  show();
}
