// "How it works": the worked example, and the list of sections on a laptop.
import { byId, escapeHtml } from '../html.js';
import { cad, day, home, percent } from '../format.js';
import { trueCost } from '../math.js';

export function setupAbout({ live }) {
  byId('example').innerHTML = workedExample(live);
  // The address is used for tabs and school links, so these links only scroll.
  byId('about').querySelector('.toc').addEventListener('click', (event) => {
    const target = event.target.closest('a')?.hash.slice(1);
    if (!target) return;
    event.preventDefault();
    byId(target).scrollIntoView({ block: 'start' });
    byId(target).focus({ preventScroll: true });
  });
}

// A real Wise price for CA$10,000 from India, so the example is never made up. Empty if we don't have one.
export function workedExample(live) {
  const point = live.quotes?.INR?.Wise?.points.find((p) => p.cad === 10000);
  const cost = point && trueCost(point);
  if (!cost) return '';
  const real = point.cad * point.mid;
  return `<div class="res lift">
    <p class="hint">Example: ${cad(point.cad)} from India with ${escapeHtml('Wise')} on ${day(point.date)}</p>
    <dl class="facts">
      <dt>You pay, fees included</dt><dd>${home(point.total, 'INR')}</dd>
      <dt>At the real rate</dt><dd>${home(real, 'INR')}</dd>
      <dt class="strong">Extra over the real rate</dt><dd class="strong">${home(Math.round(point.total) - Math.round(real), 'INR')} = ${percent(cost.markup)}</dd>
    </dl>
    <p class="hint">Markup = what you pay ÷ (amount × real rate)&nbsp;−&nbsp;1</p>
  </div>`;
}
