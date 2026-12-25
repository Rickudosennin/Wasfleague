import {dates, restingTeam, schedule, score} from './league-engine.js';
import {playoffBracket, qualifyingSeeds, teamName} from './playoff-engine.js';
import {watchResults, watchTeams, watchPlayoffs, watchBroadcastMatch} from './league-store.js?v=2';

const root = document.querySelector('#overlay');
const connection = document.querySelector('#connection');
const query = new URLSearchParams(location.search);
const isVersus = root.hasAttribute('data-versus');
const isRound = !isVersus && query.get('view') === 'round';
const matchParameter = isRound ? null : query.get('match');
const matches = schedule();
const fixedMatch = matches.find(match => String(match.id) === matchParameter);
const fixedPlayoff = ['playoff-0', 'playoff-1', 'playoff-2'].indexOf(matchParameter);
const invalidMatch = matchParameter !== null && !fixedMatch && fixedPlayoff === -1;
const unavailable = new Set();
const followsAdmin = !isRound && matchParameter === null;
let results, playoffs, broadcast;
let teams = {};
root.className = isVersus ? 'versus-board' : isRound ? 'overlay-round' : 'overlay-scoreboard';

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function message(text) {
  const notice = node('p', 'overlay-message', text);
  if (isRound) root.replaceChildren(notice);
  else root.replaceChildren(notice, connection);
}

function team(id, role) {
  const element = node('div', 'fixture-team ' + role.toLowerCase());
  const identity = teams[id]?.team;
  if (identity?.color) element.style.setProperty('--team-color', identity.color);
  const badge = node('span', 'team-logo', String.fromCharCode(64 + id));
  badge.setAttribute('aria-hidden', 'true');
  if (identity?.logo) {
    const image = node('img');
    image.alt = '';
    image.src = identity.logo;
    badge.replaceChildren(image);
  }
  const copy = node('div', 'team-copy');
  copy.append(node('span', 'team-role', role), node('strong', 'team-name', teamName(id, teams)));
  element.append(badge, copy);
  return element;
}

function fixture(ids, points, label, finished, showScore) {
  const card = node('article', 'fixture');
  const sides = node('div', 'fixture-teams');
  sides.append(team(ids[0], 'HOME'),
    node('span', 'fixture-score' + (finished ? ' finished' : ''), showScore ? points.join(' × ') : 'VS'),
    team(ids[1], 'AWAY'));
  card.append(node('p', 'fixture-label', label), sides);
  return card;
}

function scoreDetails(rounds, target, regular, state) {
  const entries = [];
  for (const [index, side] of rounds.entries()) {
    const before = score(rounds.slice(0, index), target, regular);
    if (!before.next) break;
    const after = score(rounds.slice(0, index + 1), target, regular);
    const step = before.next.split(' ')[0];
    const cycle = before.cycle - (step === 'TB' ? 1 : 0);
    entries.push({cycle, step, side, points: after.points[side] - before.points[side]});
  }
  const active = state.next?.split(' ')[0];
  const cycle = active ? state.cycle - (active === 'TB' ? 1 : 0) : entries.at(-1).cycle;
  const legs = regular ? ['M1', 'M2', 'M3', 'TB'] : ['M1', 'M2', 'M3'];
  return {cycle, active, legs, entries: entries.filter(entry => entry.cycle === cycle)};
}

function scoreboard(ids, order, rounds, state, target, regular, title) {
  const details = scoreDetails(rounds, target, regular, state);
  const board = node('div', 'broadcast-bottom');
  const table = node('table', 'broadcast-table');
  const head = node('thead');
  const labels = node('tr');
  for (const label of ['Equipe', ...details.legs, 'Total']) {
    const heading = node('th', label === details.active ? 'current' : '', label);
    heading.scope = 'col';
    labels.append(heading);
  }
  head.append(labels);
  const body = node('tbody');
  order.forEach((side, index) => {
    const row = node('tr', index === 0 ? 'home' : 'away');
    const name = node('th', 'broadcast-team-name');
    const label = node('span', 'broadcast-team-label');
    label.append(node('span', 'broadcast-team-role', index === 0 ? 'HOME' : 'AWAY'),
      node('span', 'broadcast-team-text', teamName(ids[side], teams)));
    name.append(label);
    name.scope = 'row';
    row.append(name);
    details.legs.forEach(step => {
      const entry = details.entries.find(item => item.step === step);
      row.append(node('td', step === details.active ? 'current' : '',
        entry ? (entry.side === side ? entry.points : 0) : '—'));
    });
    row.append(node('td', 'broadcast-total', state.points[side]));
    body.append(row);
  });
  table.append(head, body);
  board.append(node('p', 'broadcast-title', title + ' · Pontos por série'), table);
  board.append(connection);
  root.replaceChildren(board);
}

function regularCard(match, index) {
  const rounds = results[match.id] ?? [];
  const state = score(rounds);
  return fixture([match.home, match.away], state.points, 'Jogo ' + (index + 1),
    state.winner !== null, rounds.length > 0);
}

function playoffCard(stage) {
  const {state} = stage;
  const order = state.switched ? [1, 0] : [0, 1];
  return fixture(order.map(side => stage.teams[side]), order.map(side => state.points[side]),
    stage.name + ' · ' + (state.next ?? 'Final'), Boolean(stage.winner), true);
}

function roundHeader(title, subtitle, bye) {
  const header = node('header', 'overlay-header');
  const logo = node('img');
  logo.src = 'assets/wasf-logo.svg';
  logo.alt = '';
  const copy = node('div');
  copy.append(node('h1', '', title), node('p', '', subtitle));
  header.append(logo, copy);
  if (bye) {
    const card = team(bye, 'Folga na rodada');
    card.classList.add('round-bye');
    header.append(card);
  }
  return header;
}

function versusTeam(id, role) {
  const roster = teams[id]?.team;
  const panel = node('section', 'versus-team ' + role.toLowerCase());
  const header = node('header', 'versus-side');
  header.append(node('h2', '', role));
  if (roster?.logo) {
    const logo = node('img');
    logo.src = roster.logo;
    logo.alt = '';
    header.append(logo);
  }
  const players = node('ul', 'versus-players');
  for (let i = 0; i < 4; i++) {
    const player = roster?.players?.[i];
    const card = node('li', 'versus-player');
    const frame = node('div', 'versus-portrait');
    frame.append(node('span', '', 'Foto em breve'));
    if (player?.photo) {
      const photo = node('img');
      photo.alt = '';
      photo.style.transform = 'translate(' + (player.x ?? 0) + '%, ' + (player.y ?? 0) +
        '%) scale(' + (player.scale ?? 100) / 100 + ')';
      photo.addEventListener('error', () => photo.remove(), {once: true});
      photo.src = player.photo;
      frame.append(photo);
    }
    if (player?.captain) frame.append(node('b', 'versus-captain', 'Capitão'));
    card.append(frame, node('strong', '', player?.name || 'Jogador ' + (i + 1)));
    players.append(card);
  }
  panel.append(header, players, node('p', 'versus-name', teamName(id, teams)));
  return panel;
}

function versus(ids, title) {
  document.querySelector('#versus-stage').textContent = title;
  root.replaceChildren(versusTeam(ids[0], 'HOME'), node('span', 'versus-badge', 'VS'),
    versusTeam(ids[1], 'AWAY'), connection);
}

function render() {
  connection.textContent = unavailable.size ? 'Dados ao vivo indisponíveis' : '';
  if (invalidMatch) return message('Confronto inválido.');
  if (!results) return message('Carregando dados da liga…');

  if (followsAdmin && broadcast === undefined && !unavailable.has('partida OBS')) {
    return message('Carregando partida do OBS…');
  }
  const liveMatch = matches.find(match => String(match.id) === broadcast);
  const livePlayoff = ['playoff-0', 'playoff-1', 'playoff-2'].indexOf(broadcast);
  const playoffIndex = fixedPlayoff >= 0 ? fixedPlayoff : livePlayoff;

  const next = matches.find(match => score(results[match.id] ?? []).winner === null);
  if (fixedMatch || liveMatch || (next && !isRound && playoffIndex === -1)) {
    const match = fixedMatch ?? liveMatch ?? next;
    const rounds = results[match.id] ?? [];
    if (isVersus) return versus([match.home, match.away], 'Fase regular · ' + match.date);
    return scoreboard([match.home, match.away], [0, 1], rounds, score(rounds), 40, true,
      match.date + ' · Temporada regular');
  }
  if (isRound && next) {
    const games = matches.filter(match => match.date === next.date);
    const round = dates.indexOf(next.date) + 1;
    const bye = restingTeam(matches, next.date);
    const dateLabel = next.date + '/2027 · 20H BRT';
    return root.replaceChildren(roundHeader('GAMEDAY - RODADA ' + round, dateLabel, bye), ...games.map(regularCard));
  }
  if (!playoffs) return message('Carregando playoffs…');

  const seeds = playoffs.seeds.length ? playoffs.seeds : qualifyingSeeds(results);
  const bracket = playoffBracket(seeds, playoffs.rounds);
  const active = bracket.filter(stage => stage.teams.every(Boolean));
  if (isRound) {
    return root.replaceChildren(roundHeader('Playoffs', 'WASF Tekken League 2027'), ...active.map(playoffCard));
  }
  const stage = playoffIndex >= 0 ? bracket[playoffIndex] : active.find(game => !game.winner) ?? active.at(-1);
  if (!stage?.teams.every(Boolean)) return message('Confronto aguardando definição das equipes.');
  const order = stage.state.switched ? [1, 0] : [0, 1];
  if (isVersus) return versus(order.map(side => stage.teams[side]), stage.name);
  return scoreboard(stage.teams, order, stage.results, stage.state, stage.target, false, stage.name);
}

function subscribe(name, watch, set) {
  watch((value, ready) => {
    if (ready) {
      unavailable.delete(name);
      set(value);
    } else if ((name === 'placares' && results) || (name === 'partida OBS' && broadcast !== undefined)) {
      unavailable.add(name);
    }
    render();
  }, () => {
    unavailable.add(name);
    render();
  });
}

render();
subscribe('placares', watchResults, value => { results = value; });
subscribe('equipes', watchTeams, value => { teams = value; });
if (!fixedMatch) subscribe('playoffs', watchPlayoffs, value => { playoffs = value; });
if (followsAdmin) subscribe('partida OBS', watchBroadcastMatch, value => { broadcast = value; });
