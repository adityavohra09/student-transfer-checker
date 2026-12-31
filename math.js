// The core math. `mid` is always home currency per 1 CAD.

export function fairCost(cad, mid) {
  return cad * mid;
}

// 0.03 means the payer pays 3% more than the mid-market cost.
export function markup(total, cad, mid) {
  return total / fairCost(cad, mid) - 1;
}

// total and fee are in home currency; total already includes the fee.
export function trueCost({ total, cad, mid, fee = null }) {
  if (!(total > 0 && cad > 0 && mid > 0)) return null;
  const share = markup(total, cad, mid);
  const extraCad = cad * share;
  const feeCad = fee === null ? null : fee / mid;
  return {
    markup: share,
    extraCad,
    feeCad,
    exchangeCad: feeCad === null ? null : extraCad - feeCad,
  };
}

// Reads "13,45,000", "1,345,000.50" or "350.000.000". Returns null if it isn't a plain amount.
export function parseAmount(text) {
  let clean = String(text ?? '').replace(/[,\s]/g, '');
  if ((clean.match(/\./g) || []).length > 1) clean = clean.replace(/\./g, '');
  return /^(\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : null;
}

// Real quotes sit close to mid-market. Far outside this range, a number was probably mistyped.
export function looksWrong(share) {
  return share < -0.05 || share > 0.25;
}
