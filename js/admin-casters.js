(() => {
  const get = id => document.getElementById(id);
  const count = get('caster-count');
  const names = [1, 2, 3].map(index => get('caster-name-' + index));
  const output = get('caster-obs-url');
  const status = get('caster-obs-status');
  const storageKey = 'wasf-obs-casters';

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) {
      count.value = saved.count === '2' ? '2' : '3';
      names.forEach((input, index) => { input.value = saved.names?.[index] ?? ''; });
    }
  } catch {
    // The link generator still works when browser storage is unavailable.
  }

  function updateLink() {
    const two = count.value === '2';
    const third = get('caster-third-field');
    third.hidden = two;
    names[2].disabled = two;
    const url = new URL('casters-obs.html', location.href);
    if (two) url.searchParams.set('casters', '2');
    names.slice(0, Number(count.value)).forEach((input, index) => {
      const name = input.value.trim();
      if (name) url.searchParams.set('caster' + (index + 1), name);
    });
    output.value = url.href;
    get('preview-caster-obs').href = url.href;
    status.textContent = '';
    try {
      localStorage.setItem(storageKey, JSON.stringify({count: count.value, names: names.map(input => input.value)}));
    } catch {
      // Saving preferences is optional.
    }
  }

  count.addEventListener('change', updateLink);
  names.forEach(input => input.addEventListener('input', updateLink));
  get('copy-caster-obs').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      status.textContent = 'URL copiada.';
    } catch {
      output.select();
      status.textContent = 'Pressione Ctrl+C para copiar a URL.';
    }
  });
  updateLink();
})();
