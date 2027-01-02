// A school's official channels and rules, from data/schools.json: open under the form, and as a row that opens in the results.
import { escapeHtml, link } from '../html.js';
import { day } from '../format.js';
import { wireRule, billPaymentRule, usBankRule } from '../schools.js';

function rules(school, lastChecked) {
  const facts = 'usBankPayment' in school ? [
    ['Official channels', school.officialChannels.join(', ') || school.directWire],
    ['eCheck/ACH', usBankRule(school.usBankPayment)],
    ...(school.recheck ? [['Please double-check', school.recheck]] : []),
  ] : [
    ['Official channels', school.officialChannels.join(', ')],
    ['Online banking bill payment', billPaymentRule(school.acceptsCanadianBillPayment)],
    ['Direct wire transfer', wireRule(school.wireAccepted, school.wireFee)],
    ['Credit card', school.canadianCreditCard],
  ];
  if (school.notes) facts.push(['Good to know', school.notes]);
  const rows = facts.map(([name, value]) => `<dt>${name}</dt><dd>${escapeHtml(value)}</dd>`).join('');
  return `<dl class="facts rules">${rows}</dl>
    <p class="hint">Checked ${day(school.lastChecked ?? lastChecked)} on ${link(school.source, "the school's payment page")}. Confirm there before you pay.</p>`;
}

const title = (school) => `How ${escapeHtml(school.name)} takes payment`;

export const schoolCard = (school, lastChecked) => `<h2 id="school-info-title">${title(school)}</h2>${rules(school, lastChecked)}`;

export const schoolRow = (school, lastChecked) => `<summary class="cell press"><span>${title(school)}</span><svg class="icon" viewBox="0 0 9 15" aria-hidden="true"><path d="m1.5 1.5 6 6-6 6"/></svg></summary>
  <div class="more-body">${rules(school, lastChecked)}</div>`;
