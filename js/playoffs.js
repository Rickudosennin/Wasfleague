import {watchPlayoffs, watchResults, watchTeams} from './league-store.js';
import {playoffBracket, qualifyingSeeds, teamName} from './playoff-engine.js';

const cards = [...document.querySelectorAll('.playoff-round')];
const status = document.querySelector('#playoff-status');
const placeholders = [
  ['3º colocado', '4º colocado'],
  ['2º colocado', 'Vencedor da eliminatória'],
  ['1º colocado', 'Vencedor da semifinal'],
];
let regularResults = {};
let playoffs = {seeds: [], rounds: []};
let teams = {};

function render() {
  const seeds = playoffs.seeds.length ? playoffs.seeds : qualifyingSeeds(regularResults);
  playoffBracket(seeds, playoffs.rounds).forEach((stage, index) => {
    const card = cards[index];
    card.dataset.complete = Boolean(stage.winner);
    card.querySelectorAll('.playoff-slot').forEach((slot, side) => {
      const id = stage.teams[side];
      const name = id ? teamName(id, teams) : placeholders[index][side];
      slot.dataset.team = Boolean(id);
      slot.dataset.winner = Boolean(id && id === stage.winner);
      slot.querySelector('h3').textContent = name;
      slot.querySelector('.playoff-score').textContent = stage.results.length ? stage.state.points[side] : '—';
      const emblem = slot.querySelector('.playoff-emblem');
      const logo = teams[id]?.team.logo;
      if (logo) {
        const image = document.createElement('img');
        image.alt = '';
        image.src = logo;
        emblem.replaceChildren(image);
      } else {
        emblem.textContent = id ? String.fromCharCode(64 + id) : '—';
      }
    });
    card.querySelector('footer').textContent = stage.winner
      ? (index === 2 ? 'Campeã: ' : 'Classificada: ') + teamName(stage.winner, teams)
      : stage.results.length ? 'Em andamento' : stage.target + ' PTS';
  });
}

const reportError = () => { status.textContent = 'Não foi possível carregar todos os dados dos playoffs.'; };
watchResults((value, ready) => { if (ready) { regularResults = value; render(); } }, reportError);
watchTeams((value, ready) => { if (ready) { teams = value; render(); } }, reportError);
watchPlayoffs((value, ready) => { if (ready) { playoffs = value; render(); } }, reportError);
