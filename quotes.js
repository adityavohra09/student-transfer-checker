// Reading and checking the prices people type in.
import { number } from './format.js';
import { parseAmount } from './math.js';

const SCHOOL_CHANNELS = ['PayMyTuition', 'Convera', 'Flywire', 'TransferMate'];
const ALTERNATIVES = ['Wise', 'Remitly', 'Bank wire', 'Other transfer app'];
const MAX_DAYS = 60;

export function channelKind(provider) {
  return SCHOOL_CHANNELS.includes(provider) ? 'school' : 'alternative';
}

export function channelGroups(school) {
  return [
    { label: "Your school's payment service", channels: school ? school.officialChannels : SCHOOL_CHANNELS },
    { label: 'Another way to send money', channels: ALTERNATIVES },
  ];
}

// Takes the raw form text. Returns { errors } keyed by field, and the quote if there are none.
export function checkQuote(form, today) {
  const errors = {};
  const total = parseAmount(form.total);
  const fee = form.fee ? parseAmount(form.fee) : null;
  const days = form.days ? parseAmount(form.days) : null;

  if (!form.provider) errors.provider = 'Choose who gave you this price.';
  if (!total) errors.total = `Enter the total in numbers, for example ${number(1345000, form.currency)}.`;
  if (form.fee && (fee === null || (total && fee >= total))) errors.fee = 'Enter just the fee, in numbers. It should be smaller than the total.';
  if (!form.date) errors.date = 'Enter the date, so we can use the right exchange rate.';
  else if (form.date > today) errors.date = 'This date is in the future. Use the date on the quote or receipt.';
  if (form.days && !(Number.isInteger(days) && days <= MAX_DAYS)) errors.days = `Enter whole days, from 0 to ${MAX_DAYS}.`;

  if (Object.keys(errors).length) return { errors, quote: null };
  return {
    errors,
    quote: {
      provider: form.provider,
      kind: channelKind(form.provider),
      total,
      fee,
      date: form.date,
      time: form.time || null,
      days: days === null ? null : { min: days, max: days },
    },
  };
}
