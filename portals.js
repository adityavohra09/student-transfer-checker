// Looks up what a school's payment portal charges, from the prices we check by hand.
import { daysBetween } from './dates.js';
import { money } from './format.js';

const FRESH_DAYS = 35;
const MAX_DAYS = 60;

export function hasPortalPrice({ quotes }, country, today) {
  return quotes.some((row) => row.country === country && daysBetween(row.date, today) <= MAX_DAYS);
}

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

const CATEGORY_NAMES = { online_banking: 'Online banking', bank_transfer: 'Bank transfer', card: 'Card', in_person: 'In person' };

// Keeps the portal's own name, and adds what kind of payment it is if the name doesn't say so.
export function optionName({ option, category }) {
  const kind = CATEGORY_NAMES[category];
  return !kind || new RegExp(`\\b${kind}`, 'i').test(option) ? option : `${kind} (${option})`;
}

// 'Bank transfer' becomes 'bank transfer' inside a sentence. A brand such as PayPal keeps its capital.
export const inSentence = (name) => (Object.values(CATEGORY_NAMES).some((kind) => name.startsWith(kind)) ? name[0].toLowerCase() + name.slice(1) : name);

// What each option costs compared with the first (cheapest) one. taxShare: taxes charged on top of the price.
export function optionLines(options, cad, dest = 'CAD', taxShare = 0) {
  const [best] = options;
  const bestName = CATEGORY_NAMES[best.category]?.toLowerCase() ?? best.option;
  return options.map((option) => {
    const extraCad = cad * (option.markup - best.markup) * (1 + taxShare);
    let extra = extraCad < 1 ? 'Same price' : `${money(Math.round(extraCad), dest)} more than ${bestName}`;
    if (option === best) extra = 'Cheapest';
    // Only a price in the home currency can be the cheapest: buying another currency costs extra.
    if (option.currency !== best.currency || (option === best && option.currency !== option.country)) extra = `Charged in ${option.currency}. Your bank's cost of buying ${option.currency} comes on top`;
    return { name: optionName(option), extra, checked: option.date === best.date ? null : option.date };
  });
}
