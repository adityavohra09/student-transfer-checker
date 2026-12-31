// The comparison table. On phones, CSS turns each row into a card.
import { escapeHtml, link } from '../html.js';
import { cad, home, percent, rate, day } from '../format.js';

const COLUMNS = ['Option', 'True cost', 'Visible fee', 'Exchange markup', 'You pay', 'Arrives in Canada', 'Mid-market rate', 'Price from'];

export function optionsTable(options, school) {
  const head = COLUMNS.map((name) => `<th scope="col">${name}</th>`).join('');
  return `<table class="options">
    <caption class="visually-hidden">Ways to pay, with the true cost of each</caption>
    <thead><tr>${head}</tr></thead>
    <tbody>${options.map((option) => row(option, school)).join('')}</tbody>
  </table>`;
}

function row(option, school) {
  const { cost, reference, currency } = option;
  const cells = [
    cost ? `<strong>${cad(cost.extraCad)}</strong> <span class="sub">${percent(cost.markup)} above mid-market</span>` : 'Unknown',
    cost && cost.feeCad !== null ? cad(cost.feeCad) : 'Not shown separately',
    cost && cost.exchangeCad !== null ? cad(cost.exchangeCad) : 'Included in true cost',
    `${option.estimated ? 'About ' : ''}${home(option.total, currency)}`,
    cad(option.cadDelivered),
    reference ? `${rate(reference.mid)} <span class="sub">${currency} per CAD, ${day(reference.date)}, ${link(reference.source.url, reference.source.name)}</span>` : 'No rate for that date',
    priceSource(option),
  ];
  return `<tr class="${option.cheapest ? 'cheapest' : ''}">
    <th scope="row">${name(option, school)}</th>
    ${cells.map((cell, i) => `<td data-label="${COLUMNS[i + 1]}"><span>${cell}</span></td>`).join('')}
  </tr>`;
}

function name(option, school) {
  const route = option.kind === 'school'
    ? 'Pays your school directly'
    : 'To your own Canadian bank account, then bill payment';
  const remove = option.isUserQuote
    ? `<button type="button" class="quiet small" data-remove="${option.id}" aria-label="Remove ${escapeHtml(option.provider)}">Remove</button>`
    : '';
  return `${escapeHtml(option.provider)} ${tags(option, school)}<span class="sub">${route}</span>${remove}`;
}

// Every price says when it was given and by whom, and whether we had to scale it.
function priceSource(option) {
  const when = `${day(option.date)}${option.time ? `, ${escapeHtml(option.time)}` : ''}`;
  const who = option.isUserQuote ? 'You entered this' : link(option.source, option.sourceName);
  const scaled = option.estimated ? `. Estimated from a price for ${cad(option.quotedCad)}` : '';
  return `${when} <span class="sub">${who}${scaled}</span>`;
}

function tags(option, school) {
  const list = [];
  if (option.cheapest) list.push(['good', 'Cheapest']);
  if (option.suspicious) list.push(['bad', 'Check the numbers: this is far from the market rate']);
  if (option.old) list.push(['warn', 'Old price: get a new one']);
  if (option.uncertain) list.push(['warn', 'May not be allowed for tuition: ask your bank']);
  if (option.kind === 'school' && school && !school.officialChannels.includes(option.provider)) {
    list.push(['bad', 'Not an official channel for this school']);
  }
  return list.map(([kind, text]) => `<span class="tag ${kind}">${text}</span>`).join(' ');
}
