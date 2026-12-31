// Small helpers for building HTML safely.
export function escapeHtml(value) {
  const codes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, (character) => codes[character]);
}

export function byId(id) {
  return document.getElementById(id);
}

export function link(url, text) {
  return `<a href="${escapeHtml(url)}" rel="noopener">${escapeHtml(text)}</a>`;
}
