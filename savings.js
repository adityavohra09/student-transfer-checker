// Estimates what visitors have saved, using rough buckets instead of anyone's real numbers.
export const BUCKETS = [50, 100, 250, 500, 1000, 2500];

export function savingEvent(cad) {
  const bucket = BUCKETS.filter((size) => size <= cad).pop();
  return cad && bucket ? `saved-${bucket}` : null;
}

export function readCount({ count }) {
  return Number(String(count ?? '').replace(/\D/g, ''));
}

// Uses the bottom of every bucket, so the estimate leans low.
export function estimateSavings(counts) {
  return BUCKETS.reduce((sum, size) => sum + size * (counts[`saved-${size}`] ?? 0), 0);
}
