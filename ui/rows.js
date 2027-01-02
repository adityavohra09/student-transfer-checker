// Form rows behave the same everywhere: pressing any part of a row starts its field, and a typed amount gets its commas.
import { tidyAmount } from '../quotes.js';

export function setupRows() {
  document.addEventListener('click', ({ target }) => {
    const row = target.closest('.group .field');
    if (!row || target.closest('input, a')) return;
    const field = row.querySelector('input');
    field.focus();
    if (field.matches('[role=combobox]')) return field.click(); // opens its list, see combobox.js
    if (!field.matches('[type=date], [type=time]')) return;
    try { field.showPicker(); } catch { /* an older browser: the field has the focus, which is enough */ }
  });
  // data-money on a field is the currency of its amount. Runs first, so the other listeners see the tidy amount.
  document.addEventListener('change', ({ target }) => {
    if (target.dataset.money !== undefined) target.value = tidyAmount(target.value, target.dataset.money);
  }, true);
}
