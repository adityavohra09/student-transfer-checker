// Turns the cost of a past payment into a plain answer.
import { looksWrong } from './math.js';
import { cad } from './format.js';

export function receiptMessage(cost) {
  if (!cost) return { kind: 'no-rate', headline: "We don't have a real rate for that date." };
  if (looksWrong(cost.markup)) return { kind: 'check', headline: 'These numbers are far from the real rate.' };
  if (cost.extraCad < 0.01) return { kind: 'good', headline: 'You paid nothing over the real rate.' };
  return { kind: 'bad', headline: `You paid ${cad(cost.extraCad)} more than the real rate.` };
}
