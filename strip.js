// "Extra over the real rate": where each route's dot goes on the strip, from CA$0 to a rounded maximum.
import { money } from './format.js';
import { bestSaving } from './routes.js';

// What a route costs on top of the real (mid-market) rate, in the school's currency. Never below zero.
export const extraCost = (route) => Math.max(0, route.cad * route.markup);

// The next round number: 313 becomes 320, 1,012 becomes 1,200.
export function roundedMax(value) {
  const step = 10 ** Math.floor(Math.log10(Math.max(value, 10))) / 5;
  return Math.max(10, Math.ceil(value / step) * step);
}

const isComplete = (route) => route.total !== null && route.feeKnown && !route.suspicious;

// Null when no route has a complete price.
export function dotStrip(routes) {
  const shown = routes.filter(isComplete);
  if (!shown.length) return null;
  const max = roundedMax(Math.max(...shown.map(extraCost)));
  const x = (route) => (extraCost(route) / max) * 100;
  const portal = shown.filter((r) => r.kind === 'school').sort((a, b) => a.total - b.total)[0];
  // 'portal' is the school's cheapest portal, which gets a label. 'official' is any other portal: also a black dot.
  const role = (route) => (route.badges.includes('Cheapest') ? 'best' : route === portal ? 'portal' : route.official ? 'official' : '');
  const dots = shown.map((route) => ({ key: route.key, name: route.name, extra: extraCost(route), x: x(route), role: role(route) }));

  // The same rule as the headline: no saving for a route the school may not accept.
  const allowed = shown.filter((r) => !r.unconfirmed);
  const saving = bestSaving(allowed);
  const saver = saving && allowed.find((r) => r.savingCad === saving);
  const gap = saver && portal
    ? { from: x(saver), to: x(portal), label: `${saver.roughSaving ? 'about ' : ''}${money(Math.round(saving), saver.dest)}` }
    : null;
  return { max, dots, gap };
}
