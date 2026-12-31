// Turns quotes into comparable options for one currency and amount.
import { trueCost, looksWrong } from './math.js';
import { rateOn } from './rates.js';

export function buildOption(quote, { cad, rates }) {
  const scale = cad / quote.cad;
  const total = quote.total * scale;
  const fee = quote.fee === null ? null : quote.fee * scale;
  const reference = rateOn(rates, quote.currency, quote.date);
  const cost = reference && trueCost({ total, cad, mid: reference.mid, fee });
  return {
    ...quote,
    total,
    fee,
    cadDelivered: cad,
    quotedCad: quote.cad,
    estimated: scale !== 1,
    reference,
    cost,
    suspicious: Boolean(cost) && looksWrong(cost.markup),
  };
}
