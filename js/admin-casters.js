import {makeCameraKey, sealCameras, openCameras} from './obs-camera-private.js?v=1';
import {cameraView} from './obs-camera-view.js?v=1';
import {watchAdmin, watchBroadcastCasters, saveBroadcastCasters} from './league-store.js?v=casters3';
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
  const cameras = [1, 2, 3].map(index => get('caster-camera-' + index));
  const keyName = 'wasf-obs-camera-key';
  let secret = localStorage.getItem(keyName) || '';
  let cameraPayload = '';
  let cameraDirty = false;
  let loadSequence = 0;
  function syncLayoutURL() {
    const studio = layout.value === 'studio';
    const url = new URL(studio ? 'casters-pixgg-obs.html' : 'casters-obs.html', location.href);
    get('caster-pairing').hidden = !studio || !secret;
    get('caster-camera-fields').hidden = !studio;
    get('caster-social-fields').hidden = !studio;
    let invalid = false;
    for (const [index, input] of cameras.entries()) {
      const active = studio && index < Number(count.value);
      input.closest('p').hidden = !active;
      const view = active && input.value.trim() ? cameraView(input.value) : null;
      const error = active && input.value.trim() && !view ? 'Use um link VIEW do VDO.Ninja.' : '';
      input.setCustomValidity(error);
      if (error) invalid = true;
      if (view && view.href.length > 2000) invalid = true;
    }
    output.value = url.href;
    if (studio && secret) url.hash = new URLSearchParams({access: secret}).toString();
    get('preview-caster-obs').href = url.href;
    return invalid;
  }
  layout.addEventListener('change', syncLayoutURL);
  profiles.forEach(input => input.addEventListener('input', changed));
  cameras.forEach(input => input.addEventListener('input', () => {
    cameraDirty = true;
    changed();
  }));
  syncLayoutURL();

  function syncControls() {
    const invalid = syncLayoutURL();
    const two = count.value === '2';
    get('caster-third-field').hidden = two;
    count.disabled = !authorized || !ready || saving;
    names.forEach((input, index) => { input.disabled = count.disabled || (two && index === 2); });
    [...profiles, ...cameras].forEach(input => { input.disabled = count.disabled; });
    publish.disabled = count.disabled || !dirty || invalid;
  }

  function changed() {
    dirty = true;
    status.textContent = syncLayoutURL() ? 'Confira os links VIEW das câmeras.' : 'Alterações ainda não publicadas.';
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
  watchBroadcastCasters(async (settings, connected) => {
    if (!connected) return;
    const sequence = ++loadSequence;
    ready = true;
    if (!dirty && settings) {
      count.value = String(settings.count);
      names.forEach((input, index) => { input.value = settings.names[index]; });
      profiles.forEach((input, index) => { input.value = settings.profiles[index]; });
      cameraPayload = settings.cameraPayload;
      if (secret && cameraPayload) {
        try {
          const links = await openCameras(cameraPayload, secret);
          if (sequence === loadSequence && !cameraDirty) {
            cameras.forEach((input, index) => { input.value = links[index] ?? ''; });
          }
        } catch {
          status.textContent = 'As câmeras salvas usam outra URL de acesso.';
        }
      } else if (!cameraPayload && !cameraDirty) {
        cameras.forEach(input => { input.value = ''; });
      }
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
      let payload = cameraPayload;
      if (cameraDirty) {
        if (!secret) {
          secret = makeCameraKey();
          localStorage.setItem(keyName, secret);
        }
        const links = cameras.map(input => cameraView(input.value)?.href ?? '');
        payload = links.some(Boolean) ? await sealCameras(links, secret) : '';
      }
      await saveBroadcastCasters({
        count: Number(count.value),
        names: names.map(input => input.value),
        profiles: profiles.map(input => input.value),
        cameraPayload: payload,
      });
      cameraPayload = payload;
      cameraDirty = false;
      dirty = false;
      status.textContent = 'Publicado no OBS. Use o código de acesso apenas no primeiro pareamento.';
    } catch {
      status.textContent = 'Não foi possível publicar a configuração. Tente novamente.';
    } finally {
      saving = false;
      syncControls();
    }
  });
  get('copy-caster-pairing').addEventListener('click', async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      status.textContent = 'Código copiado. No OBS, abra Interagir e pressione C.';
    } catch {
      window.prompt('Copie o código de acesso para usar no OBS.', secret);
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
