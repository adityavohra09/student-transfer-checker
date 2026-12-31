// "Compare your options": the quote form and the list of prices.
import { track } from '../analytics.js';
import { byId } from '../html.js';
import { compareOptions, sortOptions, possibleSaving } from '../options.js';
import { findCorridor } from '../corridors.js';
import { optionsTable } from './options-table.js';
import { cad } from '../format.js';
import { findSchool } from '../schools.js';
import { state, setState, onChange } from '../state.js';
import { todayIso } from '../dates.js';
import { field, providerField, fillProviders, showErrors, clearErrorsOnInput, readQuote } from './quote-fields.js';

let nextId = 1;

export function setupCompare({ schools }, rates, referenceQuotes) {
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
    track('comparison');
    for (const name of ['provider', 'total', 'fee', 'time', 'days']) form.elements[name].value = '';
  });

  const sort = byId('sort');
  sort.addEventListener('change', () => showOptions(currentOptions()));
  byId('due-date').addEventListener('change', ({ target }) => setState({ dueDate: target.value }));
  byId('options').addEventListener('click', ({ target }) => {
    const id = Number(target.dataset.remove);
    if (!id) return;
    setState({ quotes: state.quotes.filter((q) => q.id !== id) });
    byId('verdict').focus(); // the button is gone, so keep keyboard users in place
  });

  const currentOptions = () => (state.cad ? compareOptions({
    corridor: state.corridor,
    cad: state.cad,
    userQuotes: state.quotes,
    referenceQuotes,
    rates,
    today: todayIso(),
    appRouteUncertain: findCorridor(state.corridor).appRouteUncertain,
  }) : []);

  const showOptions = (options) => {
    byId('result-controls').hidden = !options.length;
    byId('verdict').innerHTML = verdict(options);
    byId('options').innerHTML = options.length ? optionsTable(sortOptions(options, sort.value), {
      school: findSchool(schools, state.schoolId),
      today: todayIso(),
      dueDate: state.dueDate,
    }) : '';
  };

  const show = () => {
    document.querySelectorAll('#compare [data-currency]').forEach((span) => { span.textContent = state.corridor; });
    byId('quote-amount').textContent = state.cad ? cad(state.cad) : 'the amount above';
    fillProviders(form, findSchool(schools, state.schoolId));
    showOptions(currentOptions());
  };
  onChange(show);
  show();
  return currentOptions;
}

function verdict(options) {
  const school = options.find((o) => o.kind === 'school' && o.cost && !o.suspicious);
  if (!options.length) return '<p class="empty">Add your school\'s quote to see what it really costs.</p>';
  if (options.every((o) => o.kind === 'alternative')) return '<p class="empty">Add your school\'s quote to compare it with these.</p>';
  if (!school) return '';
  const saving = possibleSaving(options);
  if (saving) {
    const best = options.find((o) => o.cheapest);
    return `<p class="big">${best.provider} works out ${cad(saving)} cheaper than your school's quote.</p>`;
  }
  const { extraCad } = school.cost;
  const headline = extraCad > 0
    ? `Your ${school.provider} quote costs ${cad(extraCad)} more than the mid-market rate.`
    : `Your ${school.provider} quote is at or below the mid-market rate. That is unusually good, so double-check the numbers.`;
  const next = options.length > 1 ? 'We found no cheaper option we can recommend. Check the notes on each one below.' : 'Now add a price from Wise, Remitly or your bank to see if you can do better.';
  return `<p class="big">${headline}</p><p>${next}</p>`;
}
