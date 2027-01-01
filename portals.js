// Looks up what a school's payment portal charges, from the prices we check by hand.
import { daysBetween } from './dates.js';

const FRESH_DAYS = 35;
const MAX_DAYS = 60;

const stamp = (row) => `${row.date} ${row.time}`;

// Uses this school's own prices, or else the newest ones from another school on the same portal.
// status is 'priced', 'not offered' (the portal doesn't serve the country) or 'unknown'.
export function portalPrice({ schoolId, portal, country, portals, today }) {
  const recent = (row) => row.portal === portal && row.country === country && daysBetween(row.date, today) <= MAX_DAYS;
  if (portals.notOffered.some(recent)) return { status: 'not offered' };

  const rows = portals.quotes.filter(recent);
  if (!rows.length) return { status: 'unknown', everChecked: portals.quotes.some((row) => row.portal === portal) };

  const own = rows.filter((row) => row.school === schoolId);
  const newest = rows.reduce((a, b) => (stamp(b) > stamp(a) ? b : a));
  const used = own.length ? own : rows.filter((row) => row.school === newest.school);
  // Options charged in another currency go last: buying that currency costs extra.
  const abroad = (row) => (row.currency === country ? 0 : 1);
  const options = [...used].sort((a, b) => abroad(a) - abroad(b) || a.markup - b.markup);
  const age = daysBetween(options[0].date, today);
  return {
    status: 'priced',
    priceType: !own.length ? 'elsewhere' : age <= FRESH_DAYS ? 'checked' : 'measured',
    checkedAt: own.length ? null : newest.school,
    options,
  };
}
