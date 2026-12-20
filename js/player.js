import {watchTeams, watchPlayerResults, watchPlayoffPlayerResults} from './league-store.js?v=7';
import {schedule} from './league-engine.js';
import {playoffBracket} from './playoff-engine.js';
import {playerKey} from './player-results.js';
import {characters, characterImages} from './tekken-characters.js?v=2';
import {fetchRank} from './ewgf-rank.js';

const get = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const teamId = Number(params.get('team'));
const requestedName = params.get('player') ?? '';
const key = playerKey(requestedName);
const fixtures = schedule();
const catalog = new Map(characters.map(([id, name, path]) => [id, {name, path}]));
const stats = get('profile-stats');
const status = get('profile-status');
const profile = get('profile');
const formatter = new Intl.NumberFormat('pt-BR', {style: 'percent'});
let roster;
let rostersLoaded = false;
let regular;
let playoff;
let resultsError = false;
let rankId = '';

function showRank(id) {
  if (id === rankId) return;
  rankId = id;
  const box = get('profile-rank');
  box.hidden = true;
  box.replaceChildren();
  box.parentElement.classList.remove('has-rank');
  if (!id) return;
  fetchRank(id).then(rank => {
    if (rankId !== id || !rank?.rankAsset) return;
    const image = document.createElement('img');
    image.src = 'assets/ranks/T_UI_CMN_RNK_L_' + rank.rankAsset + '.webp';
    image.alt = 'Rank EWGF: ' + rank.rankName;
    const label = document.createElement('b');
    label.textContent = rank.rankName;
    box.replaceChildren(image, label);
    box.hidden = false;
    box.parentElement.classList.add('has-rank');
  }).catch(() => {});
}

function render() {
  const sets = [0, 0];
  const games = [0, 0];
  const usage = new Map();

  function count(teamIds, result) {
    const side = teamIds.indexOf(teamId);
    if (side < 0 || !result) return;
    result.rounds.forEach((winner, index) => {
      const lineup = result.lineups[index];
      const entry = side === 0 ? lineup?.first : lineup?.second;
      const opponent = side === 0 ? lineup?.second : lineup?.first;
      if (typeof entry?.name !== 'string' || playerKey(entry.name) !== key) return;
      sets[Number(winner !== side)]++;
      if (Number.isInteger(entry.games) && Number.isInteger(opponent?.games)) {
        games[0] += entry.games;
        games[1] += opponent.games;
      }
      usage.set(entry.character, (usage.get(entry.character) ?? 0) + 1);
    });
  }

  for (const {id, home, away} of fixtures) count([home, away], regular?.[id]);
  if (playoff) {
    playoffBracket(playoff.seeds, playoff.rounds).forEach((stage, index) => {
      count(stage.teams, {rounds: stage.results, lineups: playoff.lineups[index]});
    });
  }
  const player = [...(roster?.players ?? []), ...(roster?.reserves ?? [])].find(entry => playerKey(entry.name) === key);
  if (!player && !sets.some(Boolean)) {
    if (rostersLoaded && regular && playoff) status.textContent = 'Jogador não encontrado.';
    return;
  }
  profile.hidden = false;
  status.hidden = !resultsError;
  if (resultsError) status.textContent = 'Parte dos resultados está indisponível.';
  profile.style.setProperty('--player-accent', roster?.color ?? '#d52b42');
  document.title = (player?.name ?? requestedName) + ' | WASF League';
  get('profile-name').textContent = player?.name ?? requestedName;
  showRank(player?.tekkenId ?? '');
  get('profile-team').textContent = (roster?.name ?? '') + (player?.role ? ' · ' + player.role : '');
  const portrait = get('profile-photo');
  portrait.hidden = !player?.photo;
  if (player?.photo) {
    portrait.src = player.photo;
    portrait.alt = player.name;
  }
  stats.replaceChildren();
  for (const [label, [wins, losses]] of [['Sets', sets], ['Games', games]]) {
    const row = stats.insertRow();
    const title = document.createElement('th');
    title.scope = 'row';
    title.textContent = label;
    row.append(title);
    const total = wins + losses;
    const available = label === 'Sets' ? Boolean(regular && playoff) : total > 0;
    for (const value of [available ? wins : '—', available ? losses : '—', total ? formatter.format(wins / total) : '—']) {
      row.insertCell().textContent = value;
    }
  }
  const list = get('character-usage');
  list.replaceChildren();
  for (const [id, count] of [...usage].sort((a, b) => b[1] - a[1])) {
    const character = catalog.get(id);
    if (!character) continue;
    const item = document.createElement('li');
    const image = document.createElement('img');
    image.src = characterImages + character.path;
    image.alt = '';
    image.loading = 'lazy';
    const title = document.createElement('strong');
    title.textContent = character.name;
    const total = document.createElement('span');
    total.textContent = count + (count === 1 ? ' set' : ' sets');
    item.append(image, title, total);
    list.append(item);
  }
  get('character-empty').hidden = list.childElementCount > 0;
}

function failed() {
  resultsError = true;
  status.hidden = false;
  status.textContent = 'Não foi possível carregar todos os dados.';
  render();
}

if (!key || !fixtures.some(match => match.home === teamId || match.away === teamId)) {
  status.textContent = 'Jogador não encontrado.';
} else {
  get('team-return').href = 'teams.html?team=' + teamId;
  watchTeams((documents, connected) => {
    if (!connected) return;
    rostersLoaded = true;
    roster = documents[teamId]?.team;
    render();
  }, failed);
  watchPlayerResults((documents, connected) => {
    if (!connected) return;
    regular = documents;
    render();
  }, failed);
  watchPlayoffPlayerResults((value, connected) => {
    if (!connected) return;
    playoff = value;
    render();
  }, failed);
}
