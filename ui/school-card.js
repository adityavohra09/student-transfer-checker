// A school's official channels and rules, from data/schools.json.
import { escapeHtml, link } from '../html.js';
import { day } from '../format.js';
import { wireRule, billPaymentRule, usBankRule } from '../schools.js';

export function schoolCard(school, lastChecked) {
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
  return `<h3>How ${escapeHtml(school.name)} takes payment</h3>
    <dl class="facts">${rows}</dl>
    <p class="hint">Checked ${day(school.lastChecked ?? lastChecked)} on ${link(school.source, "the school's payment page")}. Confirm there before you pay.</p>`;
}
