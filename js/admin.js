import {renderLineup, selectedLineup, resetLineup} from './admin-lineup.js?v=3';
import {schedule, score} from './league-engine.js';
import {watchAdmin, watchPlayerResults, watchPlayoffPlayerResults, watchTeams, signIn, signOut, saveRound, savePlayoffRound, saveBroadcastMatch, watchBroadcastMatch} from './league-store.js?v=casters2';
import {playoffStages, playoffBracket, qualifyingSeeds, teamName} from './playoff-engine.js';

const get = id => document.getElementById(id);
const form = get('login');
const match = get('match');
const status = get('status');
const obsStatus = get('obs-status');
const publishButton = get('publish-obs');
let publishingBroadcast = false;
let selectionTouched = false;
let broadcastLoaded = false;
let authorized = false;
let ready = false;
let busy = false;
let results = {};
let regularLineups = {};
let teams = {};
let playoffs = {seeds: [], rounds: [], revision: null};
let playoffsReady = false;
const regularGroup = document.createElement('optgroup');
regularGroup.label = 'Temporada regular';
const playoffGroup = document.createElement('optgroup');
playoffGroup.label = 'Playoffs';
match.append(regularGroup, playoffGroup);
const selectedStage = () => match.value.startsWith('playoff-') ? Number(match.value.slice(8)) : null;
const seeds = () => playoffs.seeds.length ? playoffs.seeds : qualifyingSeeds(results);

for (const game of schedule()) {
  regularGroup.append(new Option(game.date + ' · ' + teamName(game.home, {}) + ' × ' + teamName(game.away, {}), game.id));
}

playoffStages.forEach((stage, index) => playoffGroup.append(new Option(stage.name, 'playoff-' + index)));
match.selectedIndex = 0;

function render() {
  match.disabled = busy || publishingBroadcast;
  publishButton.disabled = !authorized || busy || publishingBroadcast || !match.value;
  const index = selectedStage();
  const roles = get('match-roles');
  roles.hidden = index === null;
  if (index !== null) {
    const bracket = playoffBracket(seeds(), playoffs.rounds);
    const stage = bracket[index];
    const assigned = stage.teams.every(Boolean);
    const locked = !authorized || !ready || !playoffsReady || busy || !assigned;
    const [home, away] = stage.state.switched ? [1, 0] : [0, 1];
    get('score').textContent = assigned
      ? stage.state.points[home] + ' × ' + stage.state.points[away] + ' — ' + (stage.state.next ?? 'Encerrado')
      : 'Aguardando classificação';
    roles.textContent = assigned
      ? 'HOME: ' + teamName(stage.teams[home], teams) + ' · AWAY: ' + teamName(stage.teams[away], teams)
      : index === 0 && !seeds().length ? 'Finalize a fase regular para definir as equipes.' : 'Finalize o confronto anterior.';
    get('home').disabled = get('away').disabled = locked || Boolean(stage.winner);
    get('undo').disabled = locked || !stage.results.length || bracket.slice(index + 1).some(next => next.results.length);
    renderLineup(assigned ? [stage.teams[home], stage.teams[away]] : [], teams,
      match.value + ':' + stage.results.length, locked || Boolean(stage.winner), stage.state.next,
      previousPlayers(playoffs.lineups?.[index]?.at(-1), stage.state.switched));
    return;
  }
  const rounds = results[match.value] ?? [];
  const state = score(rounds);
  get('score').textContent = state.points.join(' × ') + ' — ' + (state.next ?? 'Encerrado');
  const locked = !authorized || !ready || !playoffsReady || busy || Boolean(playoffs.seeds.length);
  if (playoffs.seeds.length) {
    roles.hidden = false;
    roles.textContent = 'Desfaça os resultados dos playoffs antes de alterar a fase regular.';
  }
  get('home').disabled = get('away').disabled = locked || state.winner !== null;
  get('undo').disabled = locked || rounds.length === 0;
  const fixture = schedule().find(game => String(game.id) === match.value);
  renderLineup(fixture ? [fixture.home, fixture.away] : [], teams,
    match.value + ':' + rounds.length, locked || state.winner !== null, state.next,
    previousPlayers(regularLineups[match.value]?.at(-1)));
}

watchAdmin(isAdmin => {
  authorized = isAdmin;
  form.hidden = isAdmin;
  get('panel').hidden = !isAdmin;
  form.querySelector('button').disabled = false;
  render();
}, () => { status.textContent = 'Autenticação indisponível.'; });

function previousPlayers(lineup, swapped = false) {
  const names = [lineup?.first?.name, lineup?.second?.name];
  return swapped ? names.reverse() : names;
}

watchPlayerResults((documents, connected) => {
  results = Object.fromEntries(Object.entries(documents).map(([id, value]) => [id, value.rounds]));
  regularLineups = Object.fromEntries(Object.entries(documents).map(([id, value]) => [id, value.lineups]));
  ready = connected;
  render();
}, () => {
  ready = false;
  status.textContent = 'Não foi possível carregar os placares.';
  render();
});

watchPlayoffPlayerResults((value, connected) => {
  playoffs = value;
  playoffsReady = connected;
  render();
}, () => {
  playoffsReady = false;
  status.textContent = 'Não foi possível carregar os playoffs.';
  render();
});
watchTeams((value, connected) => {
  if (connected) { teams = value; render(); }
}, () => {});

form.onsubmit = async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  status.textContent = '';
  try {
    await signIn(form.elements.email.value, form.elements.password.value);
  } catch {
    status.textContent = 'Falha no acesso ADM. Confira a conta e a senha.';
  } finally {
    form.elements.password.value = '';
    button.disabled = false;
  }
};

get('logout').onclick = async () => {
  try {
    await signOut();
    status.textContent = '';
  } catch {
    status.textContent = 'Não foi possível encerrar a sessão.';
  }
};

async function record(side) {
  if (!authorized || !ready || !playoffsReady || busy) return;
  busy = true;
  status.textContent = 'Salvando…';
  render();
  try {
    const index = selectedStage();
    const swap = index !== null && playoffBracket(seeds(), playoffs.rounds)[index].state.switched;
    const lineup = side === null ? null : selectedLineup(swap);
    if (index === null) {
      await saveRound(Number(match.value), results[match.value] ?? [], side, lineup);
    } else {
      await savePlayoffRound(index, playoffs.revision, seeds(), side, lineup);
    }
    resetLineup();
    status.textContent = 'Placar publicado.';
  } catch (error) {
    status.textContent = error.code ? 'Não foi possível publicar o placar.' : error.message;
  } finally {
    busy = false;
    render();
  }
}

watchBroadcastMatch((active, connected) => {
  if (!connected) return;
  if (!broadcastLoaded && !selectionTouched && active) match.value = active;
  broadcastLoaded = true;
  const option = Array.from(match.options).find(item => item.value === active);
  obsStatus.textContent = option ? 'No OBS: ' + option.text : 'No OBS: próximo confronto pendente.';
  render();
}, () => {
  obsStatus.textContent = 'Não foi possível carregar a partida em exibição no OBS.';
});

async function publishBroadcast() {
  if (!authorized || publishingBroadcast || busy || !match.value) return;
  selectionTouched = true;
  publishingBroadcast = true;
  obsStatus.textContent = 'Atualizando partida no OBS…';
  render();
  try {
    await saveBroadcastMatch(match.value);
    obsStatus.textContent = 'No OBS: ' + match.selectedOptions[0].text;
  } catch {
    obsStatus.textContent = 'Não foi possível atualizar o OBS. Use Exibir partida no OBS para tentar novamente.';
  } finally {
    publishingBroadcast = false;
    render();
  }
}

match.onchange = () => {
  render();
  return publishBroadcast();
};
publishButton.onclick = publishBroadcast;
get('home').onclick = () => record(0);
get('away').onclick = () => record(1);
get('undo').onclick = () => record(null);
render();
