// The grey panel that says what a tool will show, before there is anything to show.
export function preview(intro, items, note = '') {
  return `<div class="preview">${note}<h2>What you'll see</h2><p>${intro}</p>
    <div class="bar" aria-hidden="true"><i></i></div>
    <ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul></div>`;
}

// These tools only cover Canada, so they say so to someone studying in the US.
export const usNote = (dest, text) => (dest === 'USD' ? `<p class="note">${text}</p>` : '');
