// "Bank transfer or credit card?"
import { cardRule, cardCost } from '../card.js';
import { byId, escapeHtml, link } from '../html.js';
import { cad, percent, day } from '../format.js';
import { parseAmount } from '../math.js';
import { findSchool } from '../schools.js';
import { state, onChange } from '../state.js';
import { SEE_SCHOOLS, schoolOption, setupCombobox } from './combobox.js';
import { preview, usNote } from './preview.js';

const OTHERS = ['laurier', 'mcmaster', 'concordia']; // shown under the answer, to compare card rules

export function setupMethods({ schools, lastChecked }) {
  const fields = { school: byId('card-school'), amount: byId('card-amount'), fee: byId('foreign-fee') };
  fields.school.innerHTML = '<option value="">Choose school</option>' + [...schools].sort((a, b) => a.name.localeCompare(b.name))
    .map(schoolOption).join('');
  setupCombobox(fields.school, { noun: 'school', more: SEE_SCHOOLS });

  const setError = (name, id, message) => {
    fields[name].setAttribute('aria-invalid', String(Boolean(message)));
    byId(id).textContent = message;
  };
  const show = () => {
    const amount = parseAmount(fields.amount.value);
    const typed = fields.fee.value.trim();
    const percentValue = typed ? parseAmount(typed.replace('%', '')) : 0;
    const validFee = percentValue !== null && percentValue <= 20;
    setError('amount', 'card-amount-error', amount ? '' : 'Enter the amount in numbers, for example 10,000.');
    setError('fee', 'foreign-error', validFee ? '' : 'Enter a percentage from 0 to 20, for example 3.5.');
    if (!amount || !validFee) return;
    const school = findSchool(schools, fields.school.value);
    byId('methods-result').innerHTML = school
      ? cardAnswer(school, amount, percentValue / 100, lastChecked) + otherSchools(schools, school)
      : preview('Choose your school to see what a card would add.', [
        "The school's card fee, in dollars", "Your card's foreign-transaction fee, if you enter one", "The school's own rule, and where we read it",
      ], usNote(state.dest, "This tool covers Canadian schools. We haven't checked card fees at US schools yet."));
  };

  // The fields follow the comparison. Changing them here doesn't change the comparison.
  let followed = {};
  const follow = () => {
    const { schoolId, dest } = state;
    const amount = dest === 'CAD' ? state.cad : null;
    if (schoolId !== followed.schoolId) fields.school.value = findSchool(schools, schoolId) ? schoolId : '';
    if (amount && amount !== followed.amount) fields.amount.value = amount.toLocaleString('en-CA');
    followed = { schoolId, amount };
    show();
  };
  for (const input of Object.values(fields)) input.addEventListener('input', show);
  onChange(follow);
  follow();
}

export function cardAnswer(school, amount, foreignFee, lastChecked) {
  const name = escapeHtml(school.name);
  const source = `<p class="hint">School rule: "${escapeHtml(school.canadianCreditCard)}". Checked ${day(school.lastChecked ?? lastChecked)} on ${link(school.source, "the school's payment page")}.</p>`;
  const rule = cardRule(school.canadianCreditCard);
  if (rule.status === 'refused') return `<div class="res lift"><p class="big">${name} doesn't take credit cards for tuition.</p>${source}</div>`;
  if (rule.status === 'unknown') return `<div class="res lift"><p class="big">We don't know ${name}'s card fee.</p><p>Ask the school or look at the last payment screen before you confirm.</p>${source}</div>`;
  const extra = cad(cardCost(amount, rule.share, foreignFee));
  return `<div class="res lift">
    <p class="big">A credit card adds <span class="accent">${extra}</span> to a ${cad(amount)} payment.</p>
    <p class="ends top"><b>Credit card</b><span>+${extra}</span></p>
    <div class="bar" aria-hidden="true"><i style="width: 100%"></i></div>
    <p class="ends top"><b>Bill payment from a Canadian bank</b><b class="accent">No card fee</b></p>
    <div class="bar" aria-hidden="true"></div>
    <dl class="facts">
      <dt>School's card fee</dt><dd>${percent(rule.share)}</dd>
      ${foreignFee ? `<dt>Your card's foreign-transaction fee</dt><dd>${percent(foreignFee)}</dd>` : ''}
      <dt class="strong">Extra on ${cad(amount)}</dt><dd class="strong">${extra}</dd>
    </dl>
    <p class="hint">Getting the money to Canada has its own cost, shown in your comparison.</p>${source}</div>`;
}

function otherSchools(schools, chosen) {
  const rows = OTHERS.map((id) => findSchool(schools, id)).filter((s) => s && s !== chosen)
    .map((s) => `<div class="cell"><span>${escapeHtml(s.name)}</span><span class="empty">${escapeHtml(s.canadianCreditCard)}</span></div>`);
  return `<h2 class="list-heading">Credit cards at other schools</h2><div class="group">${rows.join('')}</div>`;
}
