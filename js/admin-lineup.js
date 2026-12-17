import {playerKey} from './player-results.js?v=2';
import {characters} from './tekken-characters.js';

const panel = document.getElementById('set-lineup');
let activeKey;
let fields = [];

export function resetLineup() {
  activeKey = undefined;
}

export function renderLineup(ids, teams, key, locked, format, previousPlayers) {
  panel.hidden = ids.length !== 2;
  panel.disabled = locked;
  if (panel.hidden) {
    resetLineup();
    return;
  }
  const rosters = ids.map(id => teams[id]?.team);
  const signature = JSON.stringify([key, ids, previousPlayers, rosters.map(team => [...(team?.players ?? []), ...(team?.reserves ?? [])].map(player => player.name))]);
  if (signature === activeKey) return;
  activeKey = signature;

  const grid = document.createElement('div');
  grid.className = 'lineup-sides';
  fields = rosters.map((team, index) => {
    const section = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = (index ? 'AWAY' : 'HOME') + (team ? ' · ' + team.name : '');
    section.append(title);
    const addField = (label, input) => {
      const wrapper = document.createElement('label');
      wrapper.append(label, input);
      section.append(wrapper);
      return input;
    };
    const player = addField('Jogador', document.createElement('select'));
    player.append(new Option('Selecione', ''));
    const previous = playerKey(previousPlayers[index] ?? '');
    const reserves = team?.reserves ?? [];
    for (const entry of [...(team?.players ?? []), ...reserves]) {
      const rested = Boolean(previous) && playerKey(entry.name) === previous;
      const label = entry.name + (reserves.includes(entry) ? ' · reserva' : '');
      const option = new Option(rested ? label + ' · jogou o set anterior' : label, entry.name);
      option.disabled = rested;
      player.append(option);
    }
    const character = addField('Personagem', document.createElement('select'));
    character.append(new Option('Selecione', ''));
    for (const [id, name] of characters) character.append(new Option(name, id));
    const games = addField('Games (opcional)', document.createElement('input'));
    games.type = 'number';
    games.min = '0';
    games.max = format?.slice(-1) ?? '3';
    games.step = '1';
    grid.append(section);
    return {player, character, games};
  });
  const legend = document.createElement('legend');
  legend.textContent = 'Jogadores do set';
  panel.replaceChildren(legend, grid);
}

export function selectedLineup(swap) {
  const entries = fields.map(({player, character, games}) => ({
    name: player.value, character: character.value,
    games: games.value === '' ? null : games.valueAsNumber,
  }));
  if (!entries.some(entry => entry.name || entry.character || entry.games !== null)) return null;
  const [first, second] = swap ? entries.reverse() : entries;
  return {first, second};
}
