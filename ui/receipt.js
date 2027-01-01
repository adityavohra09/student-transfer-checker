// "Already paid? Check your receipt"
import { track } from '../analytics.js';
import { listedCorridors } from '../routes.js';
import { findCorridor } from '../corridors.js';
import { byId, escapeHtml, link } from '../html.js';
import { cad, home, percent, rate, day } from '../format.js';
import { parseAmount, trueCost } from '../math.js';
import { rateOn } from '../rates.js';
import { receiptMessage } from '../receipt.js';
import { extraCost } from '../strip.js';
import { state, onChange } from '../state.js';
import { todayIso } from '../dates.js';
import { field, providerField, fillProviders, showErrors, clearErrorsOnInput, readQuote } from './quote-fields.js';

export function setupReceipt(data) {
  const { rates } = data;
  const form = byId('receipt-form');
  byId('receipt-fields').innerHTML = [
    `<div class="field"><label for="receipt-currency">Paid from</label>
      <select id="receipt-currency" name="currency" aria-describedby="receipt-currency-error"><option value="">Choose country</option>${listedCorridors(data, todayIso()).map((c) => `<option value="${c.code}">${c.country} (${c.code})</option>`).join('')}</select>
      <p id="receipt-currency-error" class="error"></p></div>`,
    providerField('receipt', 'Paid through'),
    field({ prefix: 'receipt', name: 'total', label: 'Total you paid, fees included<span id="receipt-code"></span>', attributes: 'inputmode="decimal"' }),
    field({ prefix: 'receipt', name: 'cad', label: 'Amount that arrived (CAD)', attributes: 'inputmode="decimal"' }),
    field({ prefix: 'receipt', name: 'date', label: 'Date you paid', type: 'date', attributes: `max="${todayIso()}"` }),
    field({ prefix: 'receipt', name: 'time', label: 'Time (optional)', type: 'time', hint: 'Shown with your result. Our reference rates are daily.' }),
  ].join('');
  fillProviders(form, null);
  clearErrorsOnInput(form);

  const currency = form.elements.currency;
  const showCode = () => { byId('receipt-code').textContent = currency.value && ` (${currency.value})`; };
  const followCorridor = () => {
    if ([...currency.options].some((option) => option.value === state.corridor)) currency.value = state.corridor;
    showCode();
  };
  let corridor = state.corridor;
  onChange(() => {
    if (state.corridor === corridor) return;
    corridor = state.corridor;
    followCorridor();
  });
  currency.addEventListener('change', showCode);
  followCorridor();

  // An answer for old inputs would be misleading, so hide it as soon as something changes.
  form.addEventListener('input', () => { byId('receipt-result').hidden = true; });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { errors, quote } = readQuote(form);
    if (!currency.value) errors.currency = 'Choose the country you paid from.';
    const amount = parseAmount(form.elements.cad.value);
    if (!amount) errors.cad = 'Enter the amount in numbers, for example 20,000.';
    showErrors(form, errors);
    if (Object.keys(errors).length) return;
    const reference = rateOn(rates, currency.value, quote.date);
    const cost = reference && trueCost({ total: quote.total, cad: amount, mid: reference.mid });
    const box = byId('receipt-result');
    track('receipt');
    box.hidden = false;
    box.innerHTML = receiptAnswer({
      quote, amount, currency: currency.value, reference, cost, firstDay: Object.keys(rates.days)[0],
      country: findCorridor(currency.value).country, next: cheapestToday(currency.value),
    });
  });
}

// Today's cheapest route, but only from a comparison the person has made: it depends on their school.
function cheapestToday(currency) {
  if (state.dest !== 'CAD' || state.corridor !== currency) return null;
  return state.routes?.find((route) => route.badges.includes('Cheapest')) ?? null;
}

export function receiptAnswer({ quote, amount, currency, reference, cost, firstDay, country, next }) {
  const { kind, headline } = receiptMessage(cost);
  const box = (content) => `<div class="res lift">${content}</div>`;
  if (kind === 'no-rate') return box(`<p class="big">${headline}</p><p>Our daily rates start on ${day(firstDay)}.</p>`);
  if (kind === 'check') return box(`<p class="big">${headline}</p><p>Check that the total is in ${currency}, the amount that arrived is in Canadian dollars, and there are no missing or extra zeros.</p>`);
  const real = amount * reference.mid;
  const title = kind === 'bad' ? `You paid <span class="accent">${cad(cost.extraCad)}</span> more than the real rate.` : headline;
  const share = Math.min(100, (real / quote.total) * 100);
  const when = `${day(quote.date)}${quote.time ? ` at ${quote.time}` : ''}`;
  const advice = next
    ? `Next time: the cheapest route from ${country} today is <strong>${escapeHtml(next.name)}, ${cad(Math.round(extraCost(next)))} over the real rate</strong>${next.cad === amount ? '' : ` on ${cad(next.cad)}`}. <a href="#">Compare routes</a>`
    : `Next time: <a href="#">See today's routes from ${country}</a> before you send.`;
  return box(`<p class="big">${title}</p>
    ${kind === 'bad' ? `<p>That's a ${percent(cost.markup)} markup on what arrived.</p>` : ''}
    <div class="bar" aria-hidden="true"><i style="width: ${share}%"></i><i class="blue" style="width: ${100 - share}%"></i></div>
    <p class="ends" aria-hidden="true"><span>Real value</span><span>Markup and fees</span></p>
    <dl class="facts">
      <dt>${cad(amount)} at the real rate</dt><dd>${home(real, currency)}</dd>
      <dt>You paid, through ${escapeHtml(quote.provider)}</dt><dd>${home(quote.total, currency)}</dd>
      <dt>Date</dt><dd>${when}</dd>
      ${kind === 'bad' ? `<dt class="strong">Hidden cost</dt><dd class="strong">${home(quote.total - real, currency)} (${cad(cost.extraCad)})</dd>` : ''}
    </dl>
    <p class="next">${advice}</p>
    <p class="hint">The hidden cost includes any fees. Mid-market rate for ${day(reference.date)}: 1 CAD = ${rate(reference.mid)} ${currency} (${link(reference.source.url, reference.source.name)}). Our reference rates are daily, so a rate from a different time of day can differ slightly.</p>`);
}
