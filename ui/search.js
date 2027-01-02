// The search form: amount, country, school, the school's quote and the due date.
import { track } from '../analytics.js';
import { DESTINATIONS } from '../destinations.js';
import { findCorridor } from '../corridors.js';
import { byId, link } from '../html.js';
import { findSchool, linkStep } from '../schools.js';
import { PRESETS, presetHint, presetsFor } from '../presets.js';
import { parseAmount } from '../math.js';
import { rateOn } from '../rates.js';
import { todayIso } from '../dates.js';
import { home, day, money, rate } from '../format.js';
import { examples } from '../quotes.js';
import { findRoutes, listedCorridors, referenceRate, schoolTotal } from '../routes.js';
import { state, setState, onChange } from '../state.js';
import { SEE_SCHOOLS, countryOption, schoolOption, setupCombobox } from './combobox.js';
import { TABS } from './views.js';

// The two quote boxes in the form: the names of their fields, and the boxes that hold them.
const PORTAL_QUOTE = { row: 'quote-row', type: 'quoteType', total: 'total', rate: 'rate', fee: 'fee', totalBox: 'quote-total-box', rateBox: 'quote-rate-box' };
const BANK_QUOTE = { row: 'bank-row', type: 'bankQuoteType', total: 'bankTotal', rate: 'bankRate', fee: 'bankFee', totalBox: 'bank-total-box', rateBox: 'bank-rate-box' };
const QUOTES = [PORTAL_QUOTE, BANK_QUOTE];

const clearQuote = (fields, { total, rate: rateName, fee }) => { for (const name of [total, rateName, fee]) fields[name].value = ''; };

// Goes back to the form, with one of the quote boxes open, and a country filled in if one is given.
export function askForQuote(row, corridor) {
  setState({ step: 'form' });
  const box = QUOTES.find((quote) => quote.row === row);
  const fields = byId('search-form').elements;
  if (corridor && fields.corridor.value !== corridor) {
    fields.corridor.value = corridor;
    fields.corridor.dispatchEvent(new Event('change', { bubbles: true }));
  }
  byId(row).open = true;
  fields[fields[box.type].value === 'rate' ? box.rate : box.total].focus();
}

// views: the data for each destination, as { CAD, USD }. Gives back showSchool, which school links use.
export function setupSearch(views) {
  const form = byId('search-form');
  const fields = form.elements;
  const view = () => views[fields.dest.value];
  fields.due.min = todayIso();
  const choosePreset = setupPresets(form);

  // Fills the lists and labels for the chosen destination.
  const showDestination = () => {
    const { dest, schools } = view();
    const country = fields.corridor.value || state.corridor;
    fields.corridor.innerHTML = '<option value="">Choose country</option>' + listedCorridors(view(), todayIso())
      .map(countryOption)
      .join('');
    if ([...fields.corridor.options].some((option) => option.value === country)) fields.corridor.value = country;
    fields.school.innerHTML = '<option value="">Choose school</option>' + [...schools]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(schoolOption)
      .join('');
    form.querySelectorAll('[data-dest]').forEach((span) => { span.textContent = dest; });
    byId('amount-sign').textContent = money(0, dest).slice(0, 3);
    byId('preset-gic').hidden = !presetsFor(dest).some((p) => p.id === 'gic');
    const preset = fields.preset.value;
    choosePreset(dest === 'USD' && preset === 'gic' ? 'custom' : preset);
  };
  showDestination();
  setupCombobox(fields.corridor, { noun: 'country' });
  setupCombobox(fields.school, { noun: 'school', more: SEE_SCHOOLS });

  // How wide the amount is for its font size, from a hidden copy of it. style.css sizes the field with this.
  const copy = document.body.appendChild(Object.assign(document.createElement('span'), { className: 'amount-copy', ariaHidden: 'true' }));
  const fitAmount = () => {
    copy.textContent = fields.amount.value || '0';
    form.querySelector('.amount').style.setProperty('--ems', copy.offsetWidth / 64 + 0.1);
  };

  const showHints = () => {
    const code = fields.corridor.value;
    const data = view();
    byId('funding-box').hidden = !data.providers.taxes.some((tax) => tax.currency === code && tax.kind === 'upfront');
    form.querySelectorAll('[data-currency]').forEach((span) => { span.textContent = code || 'your currency'; });
    const shown = examples(code && rateOn(data.rates, code, todayIso())?.mid, code);
    for (const box of QUOTES) {
      byId(box.totalBox).hidden = fields[box.type].value !== 'total';
      byId(box.rateBox).hidden = fields[box.type].value !== 'rate';
      for (const name of ['total', 'rate', 'fee']) fields[box[name]].placeholder = shown[name];
      for (const name of ['total', 'fee']) fields[box[name]].dataset.money = code;
    }
    fitAmount();
    form.querySelector('.due-box').classList.toggle('unset', !fields.due.value);
    byId('reference').innerHTML = referenceText(data, code, parseAmount(fields.amount.value));
  };
  form.addEventListener('input', ({ target }) => {
    const message = byId(`${target.id}-error`);
    if (message) message.textContent = '';
    target.removeAttribute('aria-invalid');
    showHints();
  });
  form.addEventListener('change', ({ target }) => {
    if (target.name === 'dest') {
      for (const box of QUOTES) clearQuote(fields, box); // a quote for the other country's dollars
      showErrors(form, {});
      setState({ dest: target.value, schoolId: '', quote: null, bankQuote: null, routes: null });
    }
    showHints();
  });
  let shown = state.dest;
  onChange(() => {
    if (state.dest === shown) return;
    shown = state.dest;
    fields.dest.value = shown; // a link such as #nyu changes it too
    showDestination();
    showHints();
  });
  showHints();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { errors, search } = readSearch(form, view().rates);
    showErrors(form, errors);
    if (!search) return;
    // A step in the browser's history, so the back button returns to the form.
    history.replaceState({ form: true }, '');
    history.pushState({ results: true, search }, '', `#${search.schoolId}`);
    showResults(search);
    track('comparison');
  });

  const showResults = (search) => {
    const data = views[search.dest];
    const routes = findRoutes({ ...search, ...data, school: findSchool(data.schools, search.schoolId), today: todayIso() });
    setState({ ...search, routes, step: 'results' });
    window.scrollTo({ top: 0, behavior: 'instant' });
    byId('results-title').focus({ preventScroll: true });
  };

  const backToForm = () => {
    setState({ step: 'form' });
    history.replaceState({ form: true }, '');
    byId('form-title').scrollIntoView();
    byId('form-title').focus({ preventScroll: true });
  };
  byId('edit-search').addEventListener('click', () => {
    if (history.state?.results && !history.state.linked) history.back();
    else backToForm();
  });
  window.addEventListener('popstate', ({ state: entry }) => {
    // Another tab leaves the results as they were, and a link to another school is for showSchool, just after this.
    const hash = location.hash.slice(1);
    if (byId('search').hidden || TABS.includes(hash) || (hash && hash !== state.schoolId)) return;
    if (linkStep({ entry, step: 'form', hasResults: Boolean(state.routes) }) === 'results') showResults(entry.search);
    else if (state.step === 'results') backToForm();
  });

  // Opens a school from its link, or from a step in the history: its results if results are on screen, or else the form.
  const showSchool = (schoolId, dest) => {
    const entry = history.state;
    const step = linkStep({ entry, step: state.step, hasResults: Boolean(state.routes) });
    const isNew = schoolId !== state.schoolId;
    if (isNew) clearQuote(fields, PORTAL_QUOTE); // a portal's quote is for one school
    if (dest !== state.dest) clearQuote(fields, BANK_QUOTE);
    const bankQuote = dest === state.dest ? state.bankQuote : null;
    const search = entry?.search ?? { dest, cad: state.cad, corridor: state.corridor, schoolId, dueDate: state.dueDate, quote: isNew ? null : state.quote, bankQuote, funding: state.funding };
    if (step === 'results' && listedCorridors(views[dest], todayIso()).some((c) => c.code === search.corridor)) {
      if (!entry) history.replaceState({ results: true, linked: true, search }, '');
      showResults(search);
      return;
    }
    if (!entry) history.replaceState({ form: true }, '');
    setState({ dest, schoolId, bankQuote, step: 'form', ...(isNew ? { quote: null, routes: null } : {}) });
    byId('page-title').focus({ preventScroll: true });
  };

  // On a phone the form is below the globe, so the headline has a button that goes down to it.
  byId('to-form').addEventListener('click', (event) => {
    event.preventDefault(); // the address bar is used for school links
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    byId('form-title').scrollIntoView({ behavior: still ? 'instant' : 'smooth' });
    byId('form-title').focus({ preventScroll: true });
  });

  form.querySelector('.go').disabled = false; // off until the data has loaded
  return showSchool;
}

function setupPresets(form) {
  const amount = form.elements.amount;
  const box = byId('presets');
  const choose = (id) => {
    box.querySelector(`[value=${id}]`).checked = true;
    byId('amount-hint').textContent = presetHint(id);
  };
  box.addEventListener('change', ({ target }) => {
    const preset = PRESETS.find((p) => p.id === target.value);
    choose(preset.id);
    if (preset.cad) amount.value = preset.cad.toLocaleString('en-CA');
    else amount.select();
  });
  amount.addEventListener('input', () => choose('custom'));
  choose('custom');
  amount.value = state.cad.toLocaleString('en-CA');
  return choose;
}

function readSearch(form, rates) {
  const { dest, amount, corridor, school, due, bankName, funding } = form.elements;
  const errors = {};
  const cadAmount = parseAmount(amount.value);
  if (!(cadAmount > 0)) errors.amount = 'Enter an amount in numbers, for example 10,000.';
  if (!corridor.value) errors.corridor = "Choose the country you're paying from.";
  if (!school.value) errors.school = 'Choose your school.';
  if (due.value && due.value < todayIso()) errors.due = 'This date has passed. Choose today or later.';

  const context = { cad: cadAmount, corridor: corridor.value, rates };
  const quote = readQuote(form.elements, PORTAL_QUOTE, context, errors);
  const bankQuote = readQuote(form.elements, BANK_QUOTE, context, errors);
  if (Object.keys(errors).length) return { errors, search: null };
  return {
    errors,
    search: { dest: dest.value, cad: cadAmount, corridor: corridor.value, schoolId: school.value, dueDate: due.value, quote, bankQuote: bankQuote && { name: bankName.value.trim(), ...bankQuote }, funding: funding.value },
  };
}

// One of the two quote boxes: a total, or a rate and a fee. Null if it is empty or has an error.
function readQuote(fields, box, { cad, corridor, rates }, errors) {
  const [total, rateText, fee] = [box.total, box.rate, box.fee].map((name) => fields[name].value.trim());
  const reference = corridor ? rateOn(rates, corridor, todayIso()) : null;
  if (fields[box.type].value === 'total') {
    if (!total) return null;
    const value = parseAmount(total);
    if (value > 0) return { total: value, fee: null };
    errors[box.total] = `Enter the total in numbers, for example ${examples(reference?.mid, corridor).total.slice(5)}.`;
    return null;
  }
  if (!rateText && !fee) return null;
  const quotedRate = parseAmount(rateText);
  const quotedFee = fee ? parseAmount(fee) : 0;
  if (!(quotedRate > 0)) errors[box.rate] = 'Enter the rate in numbers, for example 66.9.';
  if (quotedFee === null) errors[box.fee] = 'Enter the fee in numbers, or leave it empty.';
  if (!(quotedRate > 0) || quotedFee === null || !(cad > 0) || !reference) return null;
  return { total: schoolTotal({ rate: quotedRate, fee: quotedFee }, cad, reference.mid), fee: quotedFee };
}

function showErrors(form, errors) {
  for (const input of form.elements) {
    const message = input.id && byId(`${input.id}-error`);
    if (!message) continue;
    message.textContent = errors[input.name] ?? '';
    if (errors[input.name]) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  const first = form.querySelector('[aria-invalid=true]');
  const box = first?.closest('details');
  if (box) box.open = true;
  first?.focus();
}

function referenceText(data, code, amount) {
  if (!code) return "Choose a country to see today's real rate.";
  const reference = referenceRate({ ...data, corridor: code, today: todayIso() });
  if (!reference) return `We don't have a recent real rate for ${findCorridor(code).name}.`;
  const { mid, date, source } = reference;
  const fair = amount > 0 ? ` ${money(amount, data.dest)} is ${home(amount * mid, code)} before any fees or markup.` : '';
  return `Real rate used: 1 ${data.dest} = ${rate(mid)} ${code} on ${day(date)}. Source: ${link(source.url, source.name)}.${fair}`;
}
