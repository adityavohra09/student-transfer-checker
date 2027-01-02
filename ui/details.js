// Everything about one route: a sheet from the bottom on a phone, a panel from the right on a laptop.
// A <dialog> keeps the keyboard inside it and hides the page behind it from screen readers.
import { byId } from '../html.js';
import { routeCard } from './route-card.js';

const LONGEST = 450; // a little longer than the closing animation in style.css

let opener = null;
let closing = 0;

export function openDetails(route, currency, row) {
  const dialog = byId('details');
  clearTimeout(closing);
  opener = row;
  byId('details-body').innerHTML = routeCard(route, currency);
  const title = dialog.querySelector('h2');
  title.tabIndex = -1;
  dialog.setAttribute('aria-labelledby', title.id);
  if (!dialog.open) dialog.showModal();
  byId('details-body').scrollTop = 0;
  dialog.offsetWidth; // makes the browser draw the closed position first, so it can slide in
  dialog.classList.add('on');
  title.focus({ preventScroll: true });
}

// goBack is false when the person is being sent somewhere else on the page.
export function closeDetails(goBack = true) {
  const dialog = byId('details');
  if (!dialog.open || !dialog.classList.contains('on')) return;
  dialog.classList.remove('on');
  const finish = () => {
    dialog.close();
    if (goBack) opener?.focus({ preventScroll: true });
  };
  if (goBack) closing = setTimeout(finish, LONGEST);
  else finish();
}

export function setupDetails() {
  const dialog = byId('details');
  dialog.addEventListener('cancel', (event) => { // the Esc key
    event.preventDefault();
    closeDetails();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('[data-close]')) closeDetails();
  });
}
