// Everything about one route: a sheet from the bottom on a phone, a panel from the right on a laptop.
import { byId } from '../html.js';
import { routeCard } from './route-card.js';
import { closeSheet, closesWith, openSheet } from './sheet.js';

let opener = null;

export function openDetails(route, currency, row) {
  const dialog = byId('details');
  opener = row;
  byId('details-body').innerHTML = routeCard(route, currency);
  const title = dialog.querySelector('h2');
  title.tabIndex = -1;
  dialog.setAttribute('aria-labelledby', title.id);
  openSheet(dialog);
  byId('details-body').scrollTop = 0;
  title.focus({ preventScroll: true });
}

// goBack is false when the person is being sent somewhere else on the page.
export function closeDetails(goBack = true) {
  closeSheet(byId('details'), () => { if (goBack) opener?.focus({ preventScroll: true }); }, goBack);
}

export function setupDetails() {
  closesWith(byId('details'), () => closeDetails());
}
