// Opens and closes a <dialog> that slides in. It keeps the keyboard inside it and hides the page behind it from screen readers.
const LONGEST = 450; // a little longer than the closing animation in style.css
const closing = new WeakMap();

export function openSheet(dialog) {
  clearTimeout(closing.get(dialog));
  if (!dialog.open) dialog.showModal();
  dialog.offsetWidth; // makes the browser draw the closed position first, so it can slide in
  dialog.classList.add('on');
}

// after: what to do once it is closed. slide is false when the person is being sent somewhere else on the page.
export function closeSheet(dialog, after, slide = true) {
  if (!dialog.open || !dialog.classList.contains('on')) return;
  dialog.classList.remove('on');
  const finish = () => {
    dialog.close();
    after?.();
  };
  if (slide) closing.set(dialog, setTimeout(finish, LONGEST));
  else finish();
}

// Esc, the dark area around the sheet, and every [data-close] button call close.
export function closesWith(dialog, close) {
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('[data-close]')) close();
  });
}
