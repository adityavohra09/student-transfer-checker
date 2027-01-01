// "Bank transfer or credit card?"
import { cardRule, cardCost } from '../card.js';
import { byId, escapeHtml, link } from '../html.js';
import { cad, percent, day } from '../format.js';
import { parseAmount } from '../math.js';
import { findSchool } from '../schools.js';
import { state, onChange } from '../state.js';

export function setupMethods({ schools, lastChecked }) {
  const input = byId('foreign-fee');
  const show = () => {
    const typed = input.value.trim();
    const percentValue = typed ? parseAmount(typed.replace('%', '')) : 0;
    const valid = percentValue !== null && percentValue <= 20;
    input.setAttribute('aria-invalid', String(!valid));
    byId('foreign-error').textContent = valid ? '' : 'Enter a percentage from 0 to 20, for example 3.5.';
    if (!valid) return;
    if (state.dest === 'USD') {
      byId('methods-result').innerHTML = '<p class="empty">This tool covers Canadian schools. We haven\'t checked card fees at US schools yet.</p>';
      return;
    }
    byId('methods-result').innerHTML = compareMethods(findSchool(schools, state.schoolId), percentValue / 100, lastChecked);
  };
  input.addEventListener('input', show);
  onChange(show);
  show();
}

function compareMethods(school, foreignFee, lastChecked) {
  if (!school) return '<p class="empty"><a href="#">Compare your options</a> first, so we know your school and amount.</p>';
  const name = escapeHtml(school.name);
  const source = `<p class="hint">School rule: "${escapeHtml(school.canadianCreditCard)}". Checked ${day(school.lastChecked ?? lastChecked)} on ${link(school.source, "the school's payment page")}.</p>`;
  const rule = cardRule(school.canadianCreditCard);
  if (rule.status === 'refused') return `<p class="big">${name} doesn't take credit cards for tuition.</p>${source}`;
  if (rule.status === 'unknown') return `<p class="big">We don't know ${name}'s card fee.</p><p>Ask the school or look at the last payment screen before you confirm.</p>${source}`;
  const parts = [`${percent(rule.share)} school fee`];
  if (foreignFee) parts.push(`${percent(foreignFee)} foreign-transaction fee`);
  return `<p class="big">A credit card adds ${cad(cardCost(state.cad, rule.share, foreignFee))} to a ${cad(state.cad)} payment.</p>
    <dl class="facts">
      <dt>Credit card</dt><dd>${cad(cardCost(state.cad, rule.share, foreignFee))} extra (${parts.join(' + ')})</dd>
      <dt>Bill payment from a Canadian bank</dt><dd>No card fee. Getting the money to Canada has its own cost, shown in your comparison.</dd>
    </dl>${source}`;
}
