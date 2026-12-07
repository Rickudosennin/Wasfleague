import {freshCasters, watchAdmin, watchCasters, saveCasters} from './league-store.js';

const $ = id => document.getElementById(id);
const networks = [['twitch', 'Twitch'], ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['x', 'X (Twitter)']];
const panel = $('caster-editor');
let data = freshCasters();
let revision = null;
let draft;
let authorized = false;
let ready = false;
let saving = false;
let pending = 0;

const el = (tag, cls, txt) => { const n = document.createElement(tag); n.className = cls || ''; if (txt !== undefined) n.textContent = txt; return n; };

function render() {
  const list = data.filter(caster => caster.name);
  $('casters').replaceChildren(...(list.length ? list.map(caster => {
    const card = el('article', 'cs'), ph = el('div', 'ph'), bd = el('div', 'bd');
    if (caster.photo) { const im = el('img'); im.src = caster.photo; im.alt = caster.name; ph.append(im); }
    else ph.append(el('span', '', caster.name[0].toUpperCase()));
    bd.append(el('h3', '', caster.name));
    const links = networks.filter(([key]) => caster.links[key]);
    if (links.length) {
      const row = el('div', 'lk');
      for (const [key, label] of links) {
        const a = el('a', '', label); a.href = caster.links[key]; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.append(a);
      }
      bd.append(row);
    }
    card.append(ph, bd);
    return card;
  }) : [el('p', 'cs-empty', 'Casters serão anunciados em breve.')]));
}

async function photo(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    for (const size of [650, 480, 320, 240]) {
      const ratio = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const encoded = canvas.toDataURL('image/webp', 0.8);
      if (encoded.length <= 160000) return encoded;
    }
    throw new Error('Imagem grande demais.');
  } finally {
    bitmap.close();
  }
}

function editor() {
  if (!draft) { $('ed').replaceChildren(); return; }
  $('ed').replaceChildren(...draft.map((caster, i) => {
    const a = el('article');
    a.append(el('b', '', 'Caster ' + (i + 1)));
    const field = (label, input) => { const l = el('label', '', label); l.append(input); a.append(l); return input; };
    const name = el('input'); name.type = 'text'; name.maxLength = 80; name.value = caster.name;
    name.oninput = () => { caster.name = name.value; };
    field('Nome', name);
    const file = el('input'); file.type = 'file'; file.accept = 'image/*';
    file.onchange = async () => {
      if (!file.files[0]) return;
      pending++;
      try { caster.photo = await photo(file.files[0]); $('status').textContent = 'Foto carregada.'; }
      catch { $('status').textContent = 'Falha ao carregar imagem'; }
      finally { pending--; }
    };
    field('Foto', file);
    const clear = el('button', '', 'Remover foto'); clear.type = 'button';
    clear.onclick = () => { caster.photo = ''; file.value = ''; $('status').textContent = 'Foto removida (publique para salvar).'; };
    a.append(clear);
    for (const [key, label] of networks) {
      const input = el('input'); input.type = 'url'; input.maxLength = 200; input.placeholder = 'https://…'; input.value = caster.links[key];
      input.oninput = () => { caster.links[key] = input.value; };
      field(label, input);
    }
    return a;
  }));
}

function updateAccess() {
  panel.hidden = !authorized;
  $('save').disabled = !ready || saving;
  if (panel.hidden) panel.open = false;
}

panel.ontoggle = () => { draft = panel.open && authorized && ready ? structuredClone(data) : undefined; $('status').textContent = ''; editor(); };
watchAdmin(isAdmin => { authorized = isAdmin; updateAccess(); }, () => { authorized = false; updateAccess(); });
watchCasters((value, connected) => {
  ready = connected;
  if (ready) { data = value.casters; revision = value.revision; $('sync').textContent = ''; }
  updateAccess(); render();
}, () => { ready = false; $('sync').textContent = 'Não foi possível carregar os casters.'; updateAccess(); });

$('save').onclick = async () => {
  if (!authorized || !ready || !draft || saving) return;
  if (pending) { $('status').textContent = 'Aguarde o processamento das imagens.'; return; }
  saving = true; $('save').disabled = true; $('status').textContent = 'Publicando…';
  try {
    await saveCasters(revision, draft);
    panel.open = false; $('sync').textContent = 'Casters publicados.';
  } catch (error) {
    $('status').textContent = error.code ? 'Não foi possível publicar (permissão no Firestore?).' : error.message;
  } finally { saving = false; $('save').disabled = !ready; }
};
render();
