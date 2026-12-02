import {schedule, score} from './league-engine.js';
import {playoffBracket, qualifyingSeeds, teamName} from './playoff-engine.js';
import {watchResults, watchTeams, watchPlayoffs} from './league-store.js';

const root = document.querySelector('#overlay');
const connection = document.querySelector('#connection');
const query = new URLSearchParams(location.search);
const isRound = query.get('view') === 'round';
const matchParameter = isRound ? null : query.get('match');
const matches = schedule();
const fixedMatch = matches.find(match => String(match.id) === matchParameter);
const fixedPlayoff = ['playoff-0', 'playoff-1', 'playoff-2'].indexOf(matchParameter);
const invalidMatch = matchParameter !== null && !fixedMatch && fixedPlayoff === -1;
const unavailable = new Set();
let results, playoffs;
let teams = {};
root.className = isRound ? 'overlay-round' : 'overlay-scoreboard';

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function message(text) {
  root.replaceChildren(node('p', 'overlay-message', text));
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

function regularCard(match) {
  const rounds = results[match.id] ?? [];
  const state = score(rounds);
  return fixture([match.home, match.away], state.points, state.next ?? 'Final',
    state.winner !== null, !isRound || rounds.length > 0);
}

function playoffCard(stage) {
  const {state} = stage;
  const order = state.switched ? [1, 0] : [0, 1];
  return fixture(order.map(side => stage.teams[side]), order.map(side => state.points[side]),
    stage.name + ' · ' + (state.next ?? 'Final'), Boolean(stage.winner), true);
}

function roundHeader(title, subtitle) {
  const header = node('header', 'overlay-header');
  const logo = node('img');
  logo.src = 'assets/wasf-logo.svg';
  logo.alt = '';
  const copy = node('div');
  copy.append(node('h1', '', title), node('p', '', subtitle));
  header.append(logo, copy);
  return header;
}

function render() {
  connection.textContent = unavailable.size ? 'Dados ao vivo indisponíveis' : '';
  if (invalidMatch) return message('Confronto inválido.');
  if (!results) return message('Carregando dados da liga…');

  const next = matches.find(match => score(results[match.id] ?? []).winner === null);
  if (fixedMatch || (next && !isRound && fixedPlayoff === -1)) {
    return root.replaceChildren(regularCard(fixedMatch ?? next));
  }
  if (isRound && next) {
    const games = matches.filter(match => match.date === next.date);
    return root.replaceChildren(roundHeader('GAMEDAY', next.date + '/2027 · 20H BRT'), ...games.map(regularCard));
  }
  if (!playoffs) return message('Carregando playoffs…');

  const seeds = playoffs.seeds.length ? playoffs.seeds : qualifyingSeeds(results);
  const bracket = playoffBracket(seeds, playoffs.rounds);
  const active = bracket.filter(stage => stage.teams.every(Boolean));
  if (isRound) {
    return root.replaceChildren(roundHeader('Playoffs', 'WASF Tekken League 2027'), ...active.map(playoffCard));
  }
  const stage = fixedPlayoff >= 0 ? bracket[fixedPlayoff] : active.find(game => !game.winner) ?? active.at(-1);
  if (!stage?.teams.every(Boolean)) return message('Confronto aguardando definição das equipes.');
  return root.replaceChildren(playoffCard(stage));
}

function subscribe(name, watch, set) {
  watch((value, ready) => {
    if (ready) {
      unavailable.delete(name);
      set(value);
    } else if (name === 'placares' && results) {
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
