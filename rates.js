// Finds the mid-market rate for a date in data/rates.json.
import { addDays } from './dates.js';

const MAX_GAP_DAYS = 7;

// Falls back to the closest earlier day within a week. The returned date is the one actually used.
export function rateOn(rates, currency, date) {
  for (let gap = 0; gap <= MAX_GAP_DAYS; gap += 1) {
    const day = addDays(date, -gap);
    const entry = rates.days[day];
    if (entry?.[currency]) return { mid: entry[currency], date: day, source: rates.sources[entry.source] };
  }
  return null;
}
