const params = new URLSearchParams(location.search);
for (const id of ['caster1', 'caster2', 'caster3', 'titulo', 'info']) {
  const value = params.get(id)?.trim();
  if (value) document.getElementById(id).textContent = value;
}

if (params.get('casters') === '2') {
  document.getElementById('caster3').closest('figure').hidden = true;
}
