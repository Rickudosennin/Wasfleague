const params = new URLSearchParams(location.search);
for (const id of ['caster1', 'caster2', 'caster3', 'titulo', 'info']) {
  const value = params.get(id)?.trim();
  if (value) document.getElementById(id).textContent = value;
}
