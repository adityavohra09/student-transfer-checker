// The "How to pay from [country]" guides in data/guides.json, as HTML. Used in the results and on each guide's own page.
import { day } from './format.js';
import { escapeHtml, link } from './html.js';

export function guideFor(guides, currency) {
  return guides.find((guide) => guide.currency === currency);
}

// dest: the currency the school is paid in, or nothing when we don't know it yet.
export function questions(dest) {
  return [
    `What is your ${dest ?? 'CAD (or USD)'} selling rate for a transfer today?`,
    'What is your transfer fee?',
    'Do banks in the middle take a charge, and who pays it?',
    'How many days until the school receives it?',
  ];
}

const list = (items, tag = 'ul') => `<${tag}>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</${tag}>`;

// onResults: under "Sending from [country]". Otherwise it fills the guide's own page, where headings are one level up.
export function guideHtml({ currency, limits, documents, steps, sources }, { dest, onResults = false }) {
  const h = onResults ? 'h3' : 'h2';
  const ask = (words) => `<a href="#search" data-bank-quote="${currency}">${words}</a>`;
  return `<${h}>Who can send, and limits</${h}>${list(limits)}
    <${h}>Documents to bring</${h}>${list(documents)}
    <${h}>Steps at the bank</${h}>${list(steps, 'ol')}
    <${h}>What to ask your bank</${h}>${list(questions(dest))}
    <p><button type="button" class="chip press" data-copy="${escapeHtml(questions(dest).join('\n'))}">Copy the questions</button> <span class="hint" role="status"></span></p>
    <p>${onResults ? ask('Enter their answer above') : `Enter their answer in ${ask('the bank quote box')}`} to compare it with your school's portal.</p>
    <p class="note">Never use unofficial agents or "tuition discount" offers. Schools warn that these are scams.</p>
    <${h}>Sources</${h}>
    <ul class="hint">${sources.map((s) => `<li>${link(s.url, s.name)}${s.official ? '' : ' (not an official page)'}: ${escapeHtml(s.covers)}. Checked ${day(s.checked)}.</li>`).join('')}</ul>
    <p class="hint">Rules change, and this is not legal advice. Your bank has the final word on what it needs.</p>`;
}
