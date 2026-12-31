// Works out when money sent today would reach the school.
import { addDays } from './dates.js';

const BILL_PAYMENT_DAYS = { min: 1, max: 3 };

function isWeekend(isoDate) {
  return [0, 6].includes(new Date(`${isoDate}T00:00:00Z`).getUTCDay());
}

export function addBusinessDays(isoDate, count) {
  let date = isoDate;
  while (isWeekend(date)) date = addDays(date, 1);
  for (let left = count; left > 0; left -= 1) {
    do date = addDays(date, 1); while (isWeekend(date));
  }
  return date;
}

// How many business days after `from` a date falls.
export function businessDaysBetween(from, to) {
  let days = 0;
  while (addBusinessDays(from, days) < to) days += 1;
  return days;
}

// schoolAllowDays is the school's own "allow this many days" advice, in calendar days.
// Money sent to your own account needs a bill payment on top. School services and wires don't.
export function arrivalWindow({ kind, days }, today, schoolAllowDays = null) {
  const advice = kind === 'school' && schoolAllowDays ? addDays(today, schoolAllowDays) : null;
  if (!days) return advice ? { earliest: null, latest: advice } : null;
  const extra = ['school', 'wire'].includes(kind) ? { min: 0, max: 0 } : BILL_PAYMENT_DAYS;
  const latest = addBusinessDays(today, days.max + extra.max);
  return {
    earliest: addBusinessDays(today, days.min + extra.min),
    latest: advice && advice > latest ? advice : latest,
  };
}

export function deadlineStatus(arrival, dueDate) {
  if (!arrival) return 'unknown';
  if (arrival.latest <= dueDate) return 'in time';
  return arrival.earliest && arrival.earliest > dueDate ? 'late' : 'risky';
}
