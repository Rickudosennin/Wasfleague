(() => {
  let adminSignedIn = false;

  document.addEventListener('keydown', event => {
    if (!adminSignedIn && event.key === 'F12') event.preventDefault();
  }, {capture: true});

  document.addEventListener('contextmenu', event => {
    if (adminSignedIn || event.target.closest('input, textarea, [contenteditable="true"]')) return;
    event.preventDefault();
  });

  const updateAdminState = signedIn => {
    adminSignedIn = signedIn;
  };
  const clearAdminState = () => updateAdminState(false);

  import('./league-store.js')
    .then(({watchAdmin}) => watchAdmin(updateAdminState, clearAdminState))
    .catch(clearAdminState);
})();
