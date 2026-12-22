import {freshTeam, watchResults, watchAdmin, watchTeams, saveTeam} from './league-store.js?v=9';
import {schedule, score, teams} from './league-engine.js';
import {networks, socialRow} from './social-links.js';

const $ = id => document.getElementById(id);
const panel = $('team-editor');
let snapshots = {};
let data = teams.map(({id}) => freshTeam(id));
const requestedTeam = Number(new URLSearchParams(location.search).get('team'));
let current = Math.max(0, teams.findIndex(team => team.id === requestedTeam));
let draft;
let revision;
let authorized = false;
let ready = false;
let saving = false;
let pendingImages = 0;
let legacy;
try {
  legacy = JSON.parse(localStorage.getItem('wasf-rosters-v1'));
} catch {}

const el=(tag,cls,txt)=>{let n=document.createElement(tag);n.className=cls||'';if(txt)n.textContent=txt;return n};function render(){let t=draft ?? data[current];$('tabs').replaceChildren(...data.map((v,i)=>{let b=el('button',i===current?'active':'',v.name);b.onclick=()=>selectTeam(i);return b}));let p=$('poster');p.style.setProperty('--accent',t.color);p.replaceChildren(el('div','poster-kicker','OFFICIAL ROSTER / SEASON 2027'));let f=el('div','poster-footer');if(t.logo){let img=el('img');img.src=t.logo;img.alt='Logo da equipe';f.append(img)}f.append(el('b','',t.name));const teamLinks=socialRow(t.links,'team-lk');if(teamLinks)f.append(teamLinks);p.append(f);p.append(teamStats(teams[current].id));let grid=el('div','players');let sorted=[...t.players];let cap=sorted.findIndex(x=>x.captain);if(cap>=0){let c=sorted.splice(cap,1)[0];sorted.splice(1,0,c)}for(let v of sorted){let card=el('div','player'+(v.captain?' captain':'')),visual=el('a','player-visual');visual.href='player.html?'+new URLSearchParams({team:teams[current].id,player:v.name});visual.setAttribute('aria-label','Perfil de '+v.name);if(v.photo){let img=el('img');img.src=v.photo;img.alt=v.name;img.style.setProperty('--x',v.x+'%');img.style.setProperty('--y',v.y+'%');img.style.setProperty('--scale',v.scale/100);visual.append(img)}else visual.append(el('div','placeholder','FOTO DO PLAYER'));let info=el('div','player-info');info.append(el('b','',v.name),el('small','',v.captain?'CAPITÃO':v.viceCaptain?'VICE-CAPITÃO':'JOGADOR'));let lk=socialRow(v.links);if(lk)info.append(lk);card.append(visual,info);grid.append(card)}p.append(grid);reserves(p,t);}

const maxReserves = 6;
function reserves(p, t) {
  const list = (t.reserves ?? []).filter(r => r.name.trim());
  if (!list.length) return;
  const box = el('section', 'reserves');
  box.append(el('h3', 'reserves-title', 'Reservas'));
  const grid = el('div', 'reserves-grid');
  for (const r of list) {
    const card = el('a', 'reserve');
    card.href = 'player.html?' + new URLSearchParams({team: teams[current].id, player: r.name});
    card.setAttribute('aria-label', 'Perfil de ' + r.name);
    card.append(el('b', '', r.name), el('small', '', r.role || 'Reserva'));
    grid.append(card);
  }
  box.append(grid);
  p.append(box);
}

function reserveEditor(t) {
  t.reserves ??= [];
  const box = el('div', 'reserve-editor');
  box.append(el('b', '', 'Reservas (máx. ' + maxReserves + ')'));
  t.reserves.forEach((r, i) => {
    const row = el('article', 'reserve-row');
    for (const [label, prop, max] of [['Nome', 'name', 80], ['Função', 'role', 40]]) {
      const l = el('label', '', label + ' '), n = el('input');
      n.type = 'text';
      n.maxLength = max;
      n.value = r[prop] ?? '';
      n.oninput = e => { r[prop] = e.target.value; render(); };
      l.append(n);
      row.append(l);
    }
    const remove = el('button', '', 'Remover');
    remove.onclick = () => { t.reserves.splice(i, 1); editor(); render(); };
    row.append(remove);
    box.append(row);
  });
  if (t.reserves.length < maxReserves) {
    const add = el('button', '', 'Adicionar reserva');
    add.onclick = () => { t.reserves.push({name: '', role: 'Reserva'}); editor(); render(); };
    box.append(add);
  }
  return box;
}

const fixtures = schedule();
let results;
function teamStats(teamId) {
  const confrontos = [0, 0];
  const sets = [0, 0];
  for (const {id, home, away} of fixtures) {
    if (home !== teamId && away !== teamId) continue;
    const rounds = results?.[id] ?? [];
    const {winner} = score(rounds);
    if (winner === null) continue;
    const side = home === teamId ? 0 : 1;
    confrontos[Number(winner !== side)]++;
    for (const round of rounds) sets[Number(round !== side)]++;
  }
  const table = el('table', 'team-stats');
  table.append(el('caption', '', 'Fase regular'));
  const header = table.createTHead().insertRow();
  for (const title of ['Categoria', 'Vitórias', 'Derrotas', 'Aproveitamento']) {
    const cell = el('th', '', title);
    cell.scope = 'col';
    header.append(cell);
  }
  const body = table.createTBody();
  for (const [name, counts] of [['Confrontos', confrontos], ['Sets', sets], ['Games', null]]) {
    const row = body.insertRow();
    const label = el('th', '', name);
    label.scope = 'row';
    row.append(label);
    const [wins, losses] = results && counts ? counts : [null, null];
    const rate = wins + losses ? Math.round(100 * wins / (wins + losses)) + '%' : '-';
    for (const value of [wins, losses, rate]) row.append(el('td', '', String(value ?? '-')));
  }
  return table;
}
watchResults((documents, connected) => {
  if (connected) {
    results = documents;
    render();
  }
}, () => {
  results = undefined;
  render();
});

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

function teamLinksEditor(t) {
  t.links ??= {};
  const box = el('div', 'edit-grid');
  const fields = el('article');
  fields.append(el('b', '', 'Redes da equipe'));
  for (const [key, label] of networks) {
    const l = el('label', '', label + ' '), n = el('input');
    n.type = 'url';
    n.maxLength = 200;
    n.placeholder = 'https://…';
    n.value = t.links[key] ?? '';
    n.oninput = e => { t.links[key] = e.target.value; render(); };
    l.append(n);
    fields.append(l);
  }
  box.append(fields);
  return box;
}

function editor(){if (!draft) return;let t=draft;$('name').value=t.name;$('color').value=t.color;$('logo').value='';$('name').oninput=e=>{t.name=e.target.value;render()};$('color').oninput=e=>{t.color=e.target.value;render()};$('logo').onchange=async e=>{try{if(e.target.files[0]){t.logo=await loadPhoto(e.target.files[0]);render()}}catch{$('status').textContent='Falha ao carregar imagem'}};let g=el('div','edit-grid');t.players.forEach((v,i)=>{let a=el('article');a.append(el('b','','Jogador '+(i+1)));function field(label,type,value,fn,min,max){let l=el('label','',label+' '),n=el('input');n.type=type;if(type==='file')n.accept='image/*';else n.value=value;if(type==='text')n.maxLength=80;if(min!==undefined){n.min=min;n.max=max}n.oninput=fn;l.append(n);a.append(l)}field('Nick','text',v.name,e=>{v.name=e.target.value;render()});field('Tekken ID (opcional)','text',v.tekkenId||'',e=>{const clean=e.target.value.replace(/[^A-Za-z0-9]/g,'').slice(0,20);if(e.target.value!==clean)e.target.value=clean;v.tekkenId=clean});field('Foto','file','',async e=>{try{if(e.target.files[0]){v.photo=await loadPhoto(e.target.files[0]);render()}}catch{$('status').textContent='Falha ao carregar imagem'}});for(let [prop,label,min,max] of [['x','Horizontal',-40,40],['y','Vertical',-40,40],['scale','Tamanho',60,150]])field(label,'range',v[prop],e=>{v[prop]=Number(e.target.value);render()},min,max);for(let [key,label] of networks){let l=el('label','',label+' '),n=el('input');n.type='url';n.maxLength=200;n.placeholder='https://…';n.value=v.links[key];n.oninput=e=>{v.links[key]=e.target.value;render()};l.append(n);a.append(l)}let b=el('button','',v.captain?'Capitão atual':'Definir capitão');b.onclick=()=>{t.players.forEach(x=>x.captain=x===v);v.viceCaptain=false;render();editor()};a.append(b);let vc=el('button','',v.viceCaptain?'Vice-capitão atual':'Definir vice-capitão');vc.disabled=!!v.captain;vc.onclick=()=>{t.players.forEach(x=>x.viceCaptain=x===v);render();editor()};a.append(vc);g.append(a)});$('editors').replaceChildren(teamLinksEditor(t),g,reserveEditor(t))}

async function loadPhoto(file) {
  pendingImages++;
  try {
    return await photo(file);
  } finally {
    pendingImages--;
  }
}

function loadDraft() {
  draft = authorized && ready && panel.open ? structuredClone(data[current]) : undefined;
  revision = snapshots[current + 1]?.revision ?? null;
  $('import').hidden = !legacy?.[current] || revision !== null;
  $('status').textContent = '';
  editor();
  render();
}

function selectTeam(index) {
  if (saving || index === current) return;
  if (draft && JSON.stringify(draft) !== JSON.stringify(data[current]) &&
      !confirm('Descartar as alterações deste elenco?')) return;
  current = index;
  loadDraft();
}

function updateAccess() {
  panel.hidden = !authorized;
  $('save').disabled = !ready || saving;
  if (panel.hidden) panel.open = false;
  if (!draft || panel.hidden) loadDraft();
}

panel.ontoggle = loadDraft;
watchAdmin(isAdmin => {
  authorized = isAdmin;
  updateAccess();
}, () => {
  authorized = false;
  updateAccess();
});
watchTeams((documents, connected) => {
  ready = connected;
  if (ready) {
    snapshots = documents;
    data = data.map((_, index) => documents[index + 1]?.team ?? freshTeam(index + 1));
    $('sync').textContent = '';
  }
  updateAccess();
  render();
}, () => {
  ready = false;
  $('sync').textContent = 'Não foi possível carregar os elencos.';
  updateAccess();
});

$('reset').onclick = () => {
  if (draft && confirm('Restaurar equipe provisória?')) {
    draft = freshTeam(current + 1);
    editor();
    render();
  }
};

$('import').onclick = async () => {
  if (!draft || saving || !legacy?.[current] || revision !== null) return;
  const previous = legacy[current];
  const imported = freshTeam(current + 1);
  const selectedDraft = draft;
  try {
    imported.name = String(previous.name ?? imported.name).slice(0, 80);
    imported.color = /^#[0-9a-f]{6}$/i.test(previous.color) ? previous.color : imported.color;
    const convert = async value => {
      if (typeof value !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/i.test(value)) return '';
      return photo(await (await fetch(value)).blob());
    };
    imported.logo = await convert(previous.logo);
    await Promise.all(imported.players.map(async (player, index) => {
      const original = previous.players?.[index];
      if (!original) return;
      Object.assign(player, {
        name: String(original.name ?? player.name).slice(0, 80),
        x: Number(original.x) || 0, y: Number(original.y) || 0,
        scale: Number(original.scale) || 100, captain: original.captain === true, viceCaptain: false,
        photo: await convert(original.photo),
      });
    }));
    if (draft !== selectedDraft || saving) return;
    draft = imported;
    render();
    editor();
    $('status').textContent = 'Prévia carregada. Confira os dados antes de publicar.';
  } catch {
    $('status').textContent = 'Não foi possível importar a prévia local.';
  }
};

$('save').onclick = async () => {
  if (!authorized || !ready || !draft || saving) return;
  if (pendingImages) {
    $('status').textContent = 'Aguarde o processamento das imagens.';
    return;
  }
  saving = true;
  const controls = [...panel.querySelectorAll('input, button')];
  controls.forEach(control => { control.disabled = true; });
  $('status').textContent = 'Publicando…';
  try {
    await saveTeam(current + 1, revision, draft);
    panel.open = false;
    $('sync').textContent = 'Elenco publicado.';
  } catch (error) {
    $('status').textContent = error.code ? 'Não foi possível publicar o elenco.' : error.message;
  } finally {
    saving = false;
    controls.forEach(control => { control.disabled = false; });
    $('save').disabled = !ready;
  }
};
render();
