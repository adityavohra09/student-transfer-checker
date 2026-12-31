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

// schoolAllowDays is the school's own "allow this many days" advice, in calendar days.
export function arrivalWindow(option, today, schoolAllowDays = null) {
  const isSchool = option.kind === 'school';
  if (!option.days) {
    return isSchool && schoolAllowDays ? { earliest: null, latest: addDays(today, schoolAllowDays) } : null;
  }
  const extra = isSchool ? { min: 0, max: 0 } : BILL_PAYMENT_DAYS;
  return {
    earliest: addBusinessDays(today, option.days.min + extra.min),
    latest: addBusinessDays(today, option.days.max + extra.max),
  };
}

export function deadlineStatus(arrival, dueDate) {
  if (!arrival) return 'unknown';
  if (arrival.latest <= dueDate) return 'in time';
  return arrival.earliest && arrival.earliest > dueDate ? 'late' : 'risky';
}
