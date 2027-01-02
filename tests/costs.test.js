import { test, equal, near, finish } from './check.js';
import { feeFor, indiaGstValue, taxLines, upfrontTax, priceTransfer } from '../costs.js';

const wireCosts = { incoming: { cad: 15 }, intermediary: { usd: 25 } };
const gst = { name: 'GST', kind: 'india-gst', share: 0.18 };
const base = { name: 'X', cad: 10000, mid: 65, homePerUsd: 130, markup: 0.01, fee: { fixed: 500, percent: 0 }, wireCosts, taxes: [gst] };

test('a fee is a fixed part plus a share, kept between its minimum and maximum', () => {
  const fee = { fixed: 150, percent: 0.001, min: 50, max: 260 };
  equal([feeFor(fee, 20000), feeFor(fee, 100000), feeFor(fee, 500000)], [200, 250, 410]);
});
test('a fee published in US dollars is converted, limits included', () => {
  equal(feeFor({ fixed: 5, percent: 0.002, min: 5, max: 200, currency: 'USD' }, 1000, 25000), 250000);
  equal(feeFor({ fixed: 5, percent: 0.002, min: 5, max: 200, currency: 'USD' }, 1e10, 25000), 5125000);
});
test('the GST value follows the three official steps', () => {
  equal([10000, 50000, 100000, 1000000, 2000000, 1e9].map(indiaGstValue), [250, 500, 1000, 5500, 6500, 60000]);
});
test('GST is 18% of that value plus 18% of the bank fee', () => near(taxLines([gst], 1000000, 500)[0].amount, 1080));
test('other taxes are a share of the money sent or of the fee', () => {
  const lines = taxLines([{ name: 'A', kind: 'amount', share: 0.03 }, { name: 'B', kind: 'fee', share: 0.15 }], 1000000, 2000);
  equal(lines.map((l) => l.amount), [30000, 300]);
});
test('tax collected upfront is 2% above 10 lakh, and nothing on a loan', () => {
  const tcs = { threshold: 1000000, share: 0.02, loanShare: 0 };
  equal([900000, 1000000, 2000000].map((amount) => upfrontTax(tcs, amount, 'own')), [0, 0, 20000]);
  equal(upfrontTax(tcs, 2000000, 'loan'), 0);
});
test('a wire to your own account sends extra to cover the deductions', () => {
  const price = priceTransfer({ ...base, incomingWire: true });
  near(price.sendCad, 10065);
  near(price.costs.markup, 6542.25, 1e-6);
  equal(price.costs.fees.map((f) => Math.round(f.amount)), [500, 3250, 975]);
  near(price.costs.taxes[0].amount, 774.690525, 1e-6);
  near(price.total, 662041.940525, 1e-6);
});
test('markup + fees + taxes is exactly what you pay over the real rate', () => {
  const { total, costs } = priceTransfer({ ...base, incomingWire: true });
  const sum = (lines) => lines.reduce((all, line) => all + line.amount, 0);
  near(costs.markup + sum(costs.fees) + sum(costs.taxes), total - 650000, 1e-6);
});
test('a wire straight to the school skips your own bank, and a local payout skips both', () => {
  equal(priceTransfer({ ...base, incomingWire: false }).costs.fees.length, 2);
  equal(priceTransfer({ ...base, incomingWire: true, wireCosts: null }).costs.fees.length, 1);
});
test('a bank that waives the middle banks\' charges only adds the incoming wire fee', () => {
  const fees = priceTransfer({ ...base, incomingWire: true, middleWaived: true }).costs.fees;
  equal(fees.length, 2);
  equal(fees[1].amount, 15 * 65);
});

test('an unknown fee is left out, not counted as zero in the list', () => {
  equal(priceTransfer({ ...base, fee: null, incomingWire: true }).costs.fees.map((f) => f.name.includes('sending')), [false, false]);
});

test("a school's own charge for taking a wire is part of the price", () => {
  const charge = { name: "McMaster's charge for a wire", charge: 100, sourceName: 'S', source: 'https://s', checked: '2027-01-01' };
  const price = priceTransfer({ name: 'X', cad: 1000, mid: 2, homePerUsd: 3, markup: 0.1, fee: null, wireCosts: null, taxes: [], schoolCharge: charge });
  equal([price.sendCad, Math.round(price.total), price.costs.fees.map((f) => [f.name, f.amount])], [1100, 2420, [["McMaster's charge for a wire", 200]]]);
});

finish('costs');
