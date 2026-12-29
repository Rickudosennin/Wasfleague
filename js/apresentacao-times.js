import {freshTeam, watchTeams} from './league-store.js?v=7';
import {teams} from './league-engine.js';

// Parâmetros: ?team=3 (só uma equipe) · ?sec=7 (segundos por equipe) · ?loop=0 (não repetir) · ?demo=1 (dados de teste)
const q = new URLSearchParams(location.search);
const only = Number(q.get('team')) || 0;
const seconds = Math.max(3, Number(q.get('sec')) || 7);
const loop = q.get('loop') !== '0';
const stage = document.getElementById('stage');
let data = teams.map(({id}) => freshTeam(id));
let order = only ? [only - 1] : teams.map((_, i) => i);
let pos = 0, timer, paused = false, started = false;

const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };

function fit() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = 'scale(' + k + ')';
}
addEventListener('resize', fit); fit();

function playerCard(p) {
  const box = el('article', 'apt-p');
  if (p.photo) {
    const img = el('img', 'ph'); img.alt = '';
    img.style.transform = 'translate(' + (p.x ?? 0) + '%, ' + (p.y ?? 0) + '%) scale(' + (p.scale ?? 100) / 100 + ')';
    img.addEventListener('error', () => img.remove(), {once: true});
    img.src = p.photo; box.append(img);
  } else box.append(el('div', 'none', (p.name || '?').trim().charAt(0).toUpperCase()));
  const tag = el('div', 'apt-tag'); tag.append(el('b', '', p.name));
  if (p.captain) tag.append(el('i', '', 'Capitão'));
  box.append(tag);
  return box;
}

function scene(t) {
  stage.className = 'apt';
  stage.style.setProperty('--c', t.color);
  stage.replaceChildren();
  const left = el('section', 'apt-left');
  if (t.logo) { const l = el('img', 'apt-logo'); l.alt = ''; l.src = t.logo; left.append(l); }
  else left.append(el('div', 'apt-logo-ph', (t.name || '?').charAt(0).toUpperCase()));
  left.append(el('h1', 'apt-name' + (t.name.length > 9 ? ' long' : ''), t.name));
  const liga = el('div', 'apt-liga'); liga.append(el('b', '', 'WASF Tekken League'), el('span', '', 'Temporada 2027'));
  left.append(liga);
  const partner = el('div', 'apt-partner'); partner.append(el('small', '', 'PARCEIRO OFICIAL'));
  const ex = el('img'); ex.alt = 'ExitLag'; ex.src = 'assets/exitlag-white.png'; partner.append(ex);
  const grid = el('section', 'apt-grid'); grid.append(...t.players.map(playerCard));
  stage.append(left, partner, grid);
}

function show() {
  scene(data[order[pos]]);
  clearTimeout(timer);
  if (order.length === 1 && !q.has('sec')) return; // OBS: fica parado na equipe escolhida
  timer = setTimeout(next, seconds * 1000);
}
function next(step = 1) {
  if (paused && step === 1 && timer === undefined) return;
  const n = pos + step;
  if (n >= order.length && !loop) return;
  stage.classList.add('out');
  setTimeout(() => { pos = (n + order.length) % order.length; show(); }, 450);
}
addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') next(1);
  else if (e.key === 'ArrowLeft') next(-1);
  else if (e.key === ' ') { paused = !paused; clearTimeout(timer); if (!paused) show(); e.preventDefault(); }
});

function apply(map) {
  data = teams.map(({id}) => map.get(id)?.team ?? freshTeam(id));
  if (!started) { started = true; show(); }
  else if (paused) show();
}

if (q.get('demo') === '1') {
  const m = new Map();
  const mk = (id, name, color, logo, ps) => m.set(id, {team: {...freshTeam(id), name, color, logo, players: ps.map(([n, photo, c]) => ({name: n, photo, x: 0, y: 0, scale: 100, captain: !!c}))}});
  mk(1, 'Vipers', '#c026d3', 'img/VIPERS.png', [['Brunim', 'img/brunim.jpg'], ['Mystic', 'img/mystic.jpg', 1], ['Will', 'img/will.jpg'], ['Cruz', 'img/cruz.jpg']]);
  apply(m);
} else {
  stage.append(el('div', 'apt-msg', 'Carregando equipes…'));
  watchTeams(list => {
    const map = list instanceof Map ? list : new Map(Object.entries(list ?? {}).map(([k, v]) => [Number(k), v]));
    apply(map);
  }, error => { console.error(error); stage.replaceChildren(el('div', 'apt-msg', 'Não foi possível carregar as equipes')); });
}
