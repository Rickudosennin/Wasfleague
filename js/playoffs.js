import {watchPlayoffs, watchResults, watchTeams} from './league-store.js';
import {playoffBracket, qualifyingSeeds, teamName} from './playoff-engine.js';

const cards = [...document.querySelectorAll('.bracket article')];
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
    card.querySelectorAll('h3').forEach((heading, side) => {
      const id = stage.teams[side];
      const name = id ? teamName(id, teams) : placeholders[index][side];
      heading.textContent = stage.results.length ? name + ' · ' + stage.state.points[side] : name;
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
