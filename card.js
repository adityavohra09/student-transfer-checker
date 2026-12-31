// What a school's credit card rule means for the cost of a payment.
export function cardRule(text) {
  if (/not accepted/i.test(text)) return { status: 'refused' };
  const fee = text.match(/(\d+(?:\.\d+)?)%/); // the credit card fee is always listed first
  return fee ? { status: 'fee', share: Number((fee[1] / 100).toFixed(6)) } : { status: 'unknown' };
}

export function cardCost(cad, schoolFee, foreignFee) {
  return cad * (schoolFee + foreignFee);
}
