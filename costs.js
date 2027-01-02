// What a transfer costs on top of the real (mid-market) rate: exchange-rate markup, fees and taxes.
// Every amount is in home currency unless its name says cad or usd.

import { possessive } from './format.js';

const LAKH = 100000;

// homePerUnit converts a fee schedule that is published in US dollars.
export function feeFor(fee, amount, homePerUsd = 1) {
  const unit = fee.currency === 'USD' ? homePerUsd : 1;
  const share = Math.min(Math.max(amount * fee.percent, (fee.min ?? 0) * unit), (fee.max ?? Infinity) * unit);
  return fee.fixed * unit + share;
}

// India charges GST on a notional value of the currency exchange, not on the whole amount (CGST Rule 32).
export function indiaGstValue(amount) {
  if (amount <= LAKH) return Math.max(amount * 0.01, 250);
  if (amount <= 10 * LAKH) return 1000 + (amount - LAKH) * 0.005;
  return Math.min(5500 + (amount - 10 * LAKH) * 0.001, 60000);
}

const TAXED = {
  'india-gst': (amount, fee) => indiaGstValue(amount) + fee,
  amount: (amount) => amount,
  fee: (amount, fee) => fee,
};

export function taxLines(taxes, amount, fee) {
  return taxes.map((tax) => ({ ...tax, amount: TAXED[tax.kind](amount, fee) * tax.share }));
}

// Collected on top and claimed back later, so it is never part of the total.
export function upfrontTax({ threshold, share, loanShare }, amount, funding) {
  return Math.max(amount - threshold, 0) * (funding === 'loan' ? loanShare : share);
}

// What a wire costs besides the sending bank's own fee. These banks take their cut out of the money, so the sender
// has to send extraCad more for the full amount to arrive. wireCosts is null for a local payout.
// schoolCharge: what the school itself adds to your student account for taking a wire.
// middleWaived: the sending bank covers the charges of the banks on the way itself.
export function wireExtras({ mid, homePerUsd, wireCosts, incomingWire, middleWaived, schoolCharge }) {
  const middle = wireCosts && !middleWaived ? (wireCosts.intermediary.usd * homePerUsd) / mid : 0;
  const incoming = wireCosts && incomingWire ? wireCosts.incoming.cad : 0;
  const atSchool = schoolCharge?.charge ?? 0;
  const lines = [
    { name: 'Banks in the middle (typical)', amount: middle * mid, ...wireCosts?.intermediary },
    { name: "Your Canadian bank's incoming wire fee (typical)", amount: incoming * mid, ...wireCosts?.incoming },
    { amount: atSchool * mid, ...schoolCharge },
  ].filter((line) => line.amount > 0);
  return { extraCad: middle + incoming + atSchool, lines };
}

// Prices a transfer from a published rate and fee. name: who sends the money. wire: what wireExtras needs.
export function priceTransfer({ name, cad, mid, homePerUsd, markup, fee, taxes, ...wire }) {
  const { extraCad, lines } = wireExtras({ mid, homePerUsd, ...wire });
  const sendCad = cad + extraCad;
  const exchanged = sendCad * mid * (1 + markup);
  const sending = fee ? feeFor(fee, exchanged, homePerUsd) : 0;
  const fees = [...(fee ? [{ name: `${possessive(name)} sending fee`, amount: sending, ...fee }] : []), ...lines];
  const taxed = taxLines(taxes, exchanged, sending);
  return {
    sendCad,
    exchanged,
    fee: fee ? sending : null,
    total: exchanged + sending + taxed.reduce((sum, line) => sum + line.amount, 0),
    costs: { markup: sendCad * mid * markup, fees, taxes: taxed },
  };
}
