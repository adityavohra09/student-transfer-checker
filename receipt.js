// Turns the cost of a past payment into a plain answer.
import { looksWrong } from './math.js';
import { cad } from './format.js';

export function receiptMessage(cost) {
  if (!cost) return { kind: 'no-rate', headline: "We don't have a mid-market rate for that date." };
  if (looksWrong(cost.markup)) return { kind: 'check', headline: 'These numbers are far from the market rate.' };
  if (cost.extraCad < 0.01) return { kind: 'good', headline: 'You paid no hidden costs.' };
  return { kind: 'bad', headline: `You paid ${cad(cost.extraCad)} in hidden costs.` };
}
