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
  return `${currency} ${rounded.toLocaleString('en-CA', { maximumFractionDigits: digits })}`;
}

export function percent(share) {
  return `${(share * 100).toFixed(2)}%`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2026-12-31' becomes 'Dec 31, 2026'
export function day(isoDate) {
  const [year, month, date] = isoDate.split('-').map(Number);
  return `${MONTHS[month - 1]} ${date}, ${year}`;
}

// Exchange rates need more digits when they are small (AED) than when they are large (VND).
export function rate(value) {
  return value.toLocaleString('en-CA', { minimumSignificantDigits: 5, maximumSignificantDigits: 5 });
}
