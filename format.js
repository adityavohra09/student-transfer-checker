// Turns numbers and dates into text.
export function money(amount, dest) {
  const size = Math.abs(amount);
  const digits = size < 100 && !Number.isInteger(size) ? 2 : 0;
  const text = size.toLocaleString('en-CA', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${amount < 0 && Number(size.toFixed(digits)) > 0 ? '-' : ''}${dest === 'USD' ? 'US' : 'CA'}$${text}`;
}

export const cad = (amount) => money(amount, 'CAD');

export function home(amount, currency) {
  const digits = amount < 100 ? 2 : 0;
  const rounded = Number(amount.toFixed(digits)) || 0; // never "-0"
  return `${currency} ${number(rounded, currency, digits)}`;
}

// India, Nepal and Bangladesh group digits in lakhs: 6,56,350. Everyone else groups in thousands.
const LAKHS = ['INR', 'NPR', 'BDT'];
export function number(amount, currency, digits = 0) {
  return amount.toLocaleString(LAKHS.includes(currency) ? 'en-IN' : 'en-CA', { maximumFractionDigits: digits });
}

// What 10,000 dollars costs at this rate, to three digits. Shown in an empty field as an example.
export const exampleTotal = (mid, currency) => number(Number((10000 * mid).toPrecision(3)), currency);

export function percent(share) {
  return `${(share * 100).toFixed(2)}%`;
}

// "Your bank's quote" in the middle of a sentence.
export const midSentence = (name) => name.replace(/^Your /, 'your ');

// 'Wise' becomes "Wise's". A long name that ends with its initials goes by those: "(CBG)" becomes "CBG's".
export function possessive(name) {
  const short = { 'State Bank of India': 'SBI' }[name] ?? name.match(/\(([A-Z]{2,})\)$/)?.[1] ?? name;
  return `${short}'${short.endsWith('s') ? '' : 's'}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2026-12-31' becomes 'Dec 31, 2026'
export function day(isoDate) {
  const [year, month, date] = isoDate.split('-').map(Number);
  return `${MONTHS[month - 1]} ${date}, ${year}`;
}

// Like day(), without the year when it is this year or less than about six months away.
export function shortDay(isoDate, today) {
  const near = Math.abs(new Date(isoDate) - new Date(today)) < 180 * 86400000;
  return near || isoDate.slice(0, 4) === today.slice(0, 4) ? day(isoDate).split(',')[0] : day(isoDate);
}

// Exchange rates need more digits when they are small (AED) than when they are large (VND).
export function rate(value) {
  return value.toLocaleString('en-CA', { minimumSignificantDigits: 5, maximumSignificantDigits: 5 });
}
