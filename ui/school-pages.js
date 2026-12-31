// One view per school, opened by links like #laurier.
import { byId, escapeHtml } from '../html.js';
import { findSchool } from '../schools.js';
import { state, setState, onChange } from '../state.js';

export function setupSchoolPages({ schools }) {
  const plain = { title: document.title, heading: byId('page-title').textContent };

  byId('school-list').innerHTML = [...schools]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => `<li><a href="#${s.id}">${escapeHtml(s.name)}</a><span class="sub">${escapeHtml(s.officialChannels.join(', '))}</span></li>`)
    .join('');

  const show = () => {
    const school = findSchool(schools, state.schoolId);
    byId('page-title').textContent = school ? `Paying ${school.name} from abroad` : plain.heading;
    document.title = school ? `${school.name}: true cost of paying from abroad` : plain.title;
    // Keep the address in step with the picker, without adding to the back button.
    const linked = findSchool(schools, location.hash.slice(1));
    if (school && linked !== school) history.replaceState(null, '', `#${school.id}`);
    if (!school && linked) history.replaceState(null, '', location.pathname);
  };

  const openLinkedSchool = () => {
    const school = findSchool(schools, location.hash.slice(1));
    if (!school) return; // a normal section link such as #receipt
    setState({ schoolId: school.id });
    window.scrollTo(0, 0);
    byId('page-title').focus({ preventScroll: true });
  };

  window.addEventListener('hashchange', openLinkedSchool);
  if (findSchool(schools, location.hash.slice(1))) setState({ schoolId: location.hash.slice(1) });
  onChange(show);
  show();
}
