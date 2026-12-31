// "Compare your options": the quote form and the list of prices.
import { byId, escapeHtml } from '../html.js';
import { buildOption } from '../options.js';
import { cad, home, day, percent } from '../format.js';
import { findSchool } from '../schools.js';
import { state, setState, onChange } from '../state.js';
import { todayIso } from '../dates.js';
import { field, providerField, fillProviders, showErrors, clearErrorsOnInput, readQuote } from './quote-fields.js';

let nextId = 1;

export function setupCompare({ schools }, rates) {
  const form = byId('quote-form');
  byId('quote-fields').innerHTML = [
    providerField('quote', 'Who gave you this price?'),
    field({ prefix: 'quote', name: 'total', label: 'Total you would pay, fees included (<span data-currency></span>)', hint: 'The full amount leaving your account, in your home currency.', attributes: 'inputmode="decimal"' }),
    field({ prefix: 'quote', name: 'date', label: 'Date of the quote', type: 'date', attributes: `value="${todayIso()}" max="${todayIso()}"` }),
    field({ prefix: 'quote', name: 'time', label: 'Time (optional)', type: 'time', hint: 'Kept with your quote. Our reference rates are daily, so it does not change the result.' }),
    field({ prefix: 'quote', name: 'fee', label: 'Fee shown separately (<span data-currency></span>, optional)', hint: 'Only if the quote lists one. It should already be part of the total.', attributes: 'inputmode="decimal"' }),
    field({ prefix: 'quote', name: 'days', label: 'Delivery time, in business days (optional)', hint: 'Use the longest time they quote.', attributes: 'inputmode="numeric"' }),
  ].join('');

  clearErrorsOnInput(form);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { errors, quote } = readQuote(form);
    showErrors(form, errors);
    if (!quote) return;
    if (!state.cad) {
      byId('amount').focus();
      return;
    }
    const entry = { ...quote, id: nextId++, currency: state.corridor, cad: state.cad };
    const others = state.quotes.filter((q) => q.provider !== entry.provider || q.currency !== entry.currency);
    setState({ quotes: [...others, entry] });
    for (const name of ['provider', 'total', 'fee', 'time', 'days']) form.elements[name].value = '';
  });

  const show = () => {
    document.querySelectorAll('#compare [data-currency]').forEach((span) => { span.textContent = state.corridor; });
    byId('quote-amount').textContent = state.cad ? cad(state.cad) : 'the amount above';
    fillProviders(form, findSchool(schools, state.schoolId));
    showQuotes(rates);
  };
  onChange(show);
  show();
}

function showQuotes(rates) {
  const quotes = state.quotes.filter((q) => q.currency === state.corridor);
  if (!state.cad || !quotes.length) {
    byId('options').innerHTML = '<p class="empty">Add your school\'s quote above to see what it really costs.</p>';
    return;
  }
  byId('options').innerHTML = quotes
    .map((quote) => buildOption(quote, { cad: state.cad, rates }))
    .map((o) => `<p><strong>${escapeHtml(o.provider)}</strong>, ${day(o.date)}: ${home(o.total, o.currency)} to deliver ${cad(o.cadDelivered)}.
      ${o.cost ? `True cost ${cad(o.cost.extraCad)} (${percent(o.cost.markup)}).` : 'No mid-market rate for that date.'}</p>`)
    .join('');
}
