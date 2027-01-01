// One view per school, opened by links like #laurier, #ottawa or #nyu.
import { byId, escapeHtml, link } from '../html.js';
import { findSchool, readSchoolLink } from '../schools.js';
import { state, setState, onChange } from '../state.js';

export function schoolItem(school) {
  const source = 'usBankPayment' in school ? ` · ${link(school.source, 'Source')}` : '';
  return `<li><a href="#${school.id}">${escapeHtml(school.name)}</a><span class="sub">${escapeHtml(school.officialChannels.join(', ') || school.directWire)}${source}</span></li>`;
}

export function setupSchoolPages({ schools, usSchools }) {
  const title = document.title;
  const heading = byId('page-heading').textContent;
  const all = [...schools, ...usSchools];

  for (const [id, list] of [['school-list', schools], ['us-school-list', usSchools]]) {
    byId(id).innerHTML = [...list].sort((a, b) => a.name.localeCompare(b.name)).map(schoolItem).join('');
  }

  const show = () => {
    const school = findSchool(all, state.schoolId);
    byId('page-heading').textContent = school ? `Paying ${school.name} from abroad.` : heading;
    byId('home').classList.toggle('linked', Boolean(school)); // on a phone, go straight to the form
    document.title = school ? `${school.name}: true cost of paying from abroad` : title;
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
    setState({ dest: usSchools.includes(school) ? 'USD' : 'CAD', schoolId: school.id, routes: null });
    byId('page-title').focus({ preventScroll: true });
  };

  window.addEventListener('hashchange', openLinkedSchool);
  onChange(show);
  openLinkedSchool();
  show();
}
