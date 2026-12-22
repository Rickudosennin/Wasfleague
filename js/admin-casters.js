import {watchAdmin, watchBroadcastCasters, saveBroadcastCasters} from './league-store.js?v=casters2';
(() => {
  const get = id => document.getElementById(id);
  const count = get('caster-count');
  const names = [1, 2, 3].map(index => get('caster-name-' + index));
  const output = get('caster-obs-url');
  const status = get('caster-obs-status');
  const publish = get('publish-caster-obs');
  let authorized = false;
  let ready = false;
  let dirty = false;
  let saving = false;
  const layout = get('caster-layout');
  const profiles = [1, 2, 3].map(index => get('caster-social-' + index));
  function syncLayoutURL() {
    const page = layout.value === 'studio' ? 'casters-pixgg-obs.html' : 'casters-obs.html';
    const url = new URL(page, location.href).href;
    output.value = url;
    get('preview-caster-obs').href = url;
  }
  layout.addEventListener('change', syncLayoutURL);
  profiles.forEach(input => input.addEventListener('input', syncLayoutURL));
  syncLayoutURL();

  function syncControls() {
    const two = count.value === '2';
    get('caster-third-field').hidden = two;
    count.disabled = !authorized || !ready || saving;
    names.forEach((input, index) => { input.disabled = count.disabled || (two && index === 2); });
    publish.disabled = count.disabled || !dirty;
  }

  function changed() {
    dirty = true;
    status.textContent = 'Alterações ainda não publicadas.';
    syncControls();
  }

  count.addEventListener('change', changed);
  names.forEach(input => input.addEventListener('input', changed));
  watchAdmin(value => {
    authorized = value;
    syncControls();
  }, () => {
    authorized = false;
    syncControls();
  });
  watchBroadcastCasters((settings, connected) => {
    if (!connected) return;
    ready = true;
    if (!dirty && settings) {
      count.value = String(settings.count);
      names.forEach((input, index) => { input.value = settings.names[index]; });
    }
    syncControls();
  }, () => {
    ready = false;
    status.textContent = 'Não foi possível carregar a configuração dos casters.';
    syncControls();
  });

  publish.addEventListener('click', async () => {
    if (publish.disabled) return;
    saving = true;
    syncControls();
    try {
      await saveBroadcastCasters({count: Number(count.value), names: names.map(input => input.value)});
      dirty = false;
      status.textContent = 'Publicado no OBS.';
    } catch {
      status.textContent = 'Não foi possível publicar a configuração. Tente novamente.';
    } finally {
      saving = false;
      syncControls();
    }
  });
  get('copy-caster-obs').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      status.textContent = 'URL copiada.';
    } catch {
      output.select();
      status.textContent = 'Pressione Ctrl+C para copiar a URL.';
    }
  });
  syncControls();
})();
