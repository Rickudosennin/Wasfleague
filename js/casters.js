import {freshCasters, watchAdmin, watchCasters, saveCasters} from './league-store.js';

const $ = id => document.getElementById(id);
const networks = [['twitch', 'Twitch'], ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['x', 'X (Twitter)']];
const icons = {
  twitch: 'M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z',
  youtube: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
  instagram: 'M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06l.045.03zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm7.846-10.405c0 .795-.646 1.44-1.44 1.44-.795 0-1.44-.646-1.44-1.44 0-.794.646-1.439 1.44-1.439.793-.001 1.44.645 1.44 1.439z',
  tiktok: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
  x: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
};
function icon(key) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', icons[key]); path.setAttribute('fill', 'currentColor'); svg.append(path);
  return svg;
}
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
        const a = el('a'); a.append(icon(key)); a.title = label; a.setAttribute('aria-label', label); a.href = caster.links[key]; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.append(a);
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
