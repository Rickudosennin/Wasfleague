document.addEventListener('keydown', event => {
  if (event.key === 'F12') event.preventDefault();
}, {capture: true});

document.addEventListener('contextmenu', event => {
  if (event.target.closest('input, textarea, [contenteditable="true"]')) return;
  event.preventDefault();
});
