// "Already paid? Check your receipt"
import { track } from '../analytics.js';
import { findCorridor } from '../corridors.js';
import { listedCorridors } from '../routes.js';
import { byId, link } from '../html.js';
import { cad, home, percent, rate, day } from '../format.js';
import { parseAmount, trueCost } from '../math.js';
import { rateOn } from '../rates.js';
import { receiptMessage } from '../receipt.js';
import { state, onChange } from '../state.js';
import { todayIso } from '../dates.js';
import { field, providerField, fillProviders, showErrors, clearErrorsOnInput, readQuote } from './quote-fields.js';

export function setupReceipt({ rates, providers, live }) {
  const form = byId('receipt-form');
  byId('receipt-fields').innerHTML = [
    `<div class="field"><label for="receipt-currency">Paid from</label>
      <select id="receipt-currency" name="currency">${listedCorridors(providers, live, todayIso()).map((c) => `<option value="${c.code}">${c.country} (${c.code})</option>`).join('')}</select></div>`,
    providerField('receipt', 'Who did you pay through?'),
    field({ prefix: 'receipt', name: 'total', label: 'Total you paid, fees included (<span id="receipt-code"></span>)', attributes: 'inputmode="decimal"' }),
    field({ prefix: 'receipt', name: 'cad', label: 'Amount that arrived, in Canadian dollars', attributes: 'inputmode="decimal"' }),
    field({ prefix: 'receipt', name: 'date', label: 'Date you paid', type: 'date', attributes: `max="${todayIso()}"` }),
    field({ prefix: 'receipt', name: 'time', label: 'Time (optional)', type: 'time', hint: 'Shown with your result. Our reference rates are daily.' }),
  ].join('');
  fillProviders(form, null);
  clearErrorsOnInput(form);

  const currency = form.elements.currency;
  const showCode = () => { byId('receipt-code').textContent = currency.value; };
  const followCorridor = () => {
    if (findCorridor(state.corridor)) currency.value = state.corridor;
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
    const amount = parseAmount(form.elements.cad.value);
    if (!amount) errors.cad = 'Enter the amount in numbers, for example 20,000.';
    showErrors(form, errors);
    if (Object.keys(errors).length) return;
    const reference = rateOn(rates, currency.value, quote.date);
    const cost = reference && trueCost({ total: quote.total, cad: amount, mid: reference.mid });
    const box = byId('receipt-result');
    track('receipt');
    box.hidden = false;
    box.innerHTML = answer({ quote, amount, currency: currency.value, reference, cost, rates });
  });
}

function answer({ quote, amount, currency, reference, cost, rates }) {
  const { kind, headline } = receiptMessage(cost);
  const title = `<p class="big ${kind === 'bad' || kind === 'good' ? kind : ''}">${headline}</p>`;
  if (kind === 'no-rate') return `${title}<p>Our daily rates start on ${day(Object.keys(rates.days)[0])}.</p>`;
  if (kind === 'check') return `${title}<p>Check that the total is in ${currency}, the amount that arrived is in Canadian dollars, and there are no missing or extra zeros.</p>`;
  const when = `${day(quote.date)}${quote.time ? ` at ${quote.time}` : ''}`;
  return `${title}
    <p>You paid ${home(quote.total, currency)} through ${quote.provider} on ${when} for ${cad(amount)}.
      At the mid-market rate it would have been ${home(amount * reference.mid, currency)}, a difference of ${percent(cost.markup)}.
      The hidden cost includes any fees.</p>
    <p class="hint">Mid-market rate for ${day(reference.date)}: 1 CAD = ${rate(reference.mid)} ${currency} (${link(reference.source.url, reference.source.name)}).</p>`;
}
