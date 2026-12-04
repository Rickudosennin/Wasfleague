import {schedule, score} from './league-engine.js';
import {watchResults, watchTeams} from './league-store.js';
import {regularRanking, teamName} from './playoff-engine.js';

const matches = schedule();
const table = document.querySelector('#standings');
const progress = document.querySelector('#progress');
const status = document.querySelector('#sync');
const unavailable = new Set();
let results;
let teams;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function render() {
  if (!results || !teams) return;

  const pending = matches.filter(match => score(results[match.id] ?? []).winner === null);
  const ranking = regularRanking(matches, results);
  progress.textContent = pending.length
    ? `${matches.length - pending.length} de ${matches.length} confrontos concluídos`
    : 'Fase regular encerrada';

  table.replaceChildren(...ranking.map((team, index) => {
    const row = element('tr');
    row.dataset.top = index < 4;
    const rank = element('th', String(index + 1).padStart(2, '0'));
    rank.scope = 'row';
    const name = element('td', undefined, 'team-name');
    const label = element('div', undefined, 'team-label');
    const logo = teams[team.id]?.team.logo;
    if (logo) {
      const img = element('img');
      img.src = logo;
      img.alt = '';
      label.append(img);
    } else {
      label.append(element('span', String.fromCharCode(64 + team.id)));
    }
    label.append(element('strong', teamName(team.id, teams)));
    name.append(label);
    row.append(rank, name, element('td', team.points, 'points'),
      element('td', team.sp > 0 ? '+' + team.sp : team.sp),
      element('td', pending.filter(match => match.home === team.id).length),
      element('td', pending.filter(match => match.away === team.id).length));
    return row;
  }));
}

function subscribe(watch, label, assign) {
  const updateStatus = () => {
    status.textContent = unavailable.size ? 'Sem atualização: ' + [...unavailable].join(', ') : '';
  };
  watch((value, ready) => {
    if (!ready) return;
    unavailable.delete(label);
    updateStatus();
    assign(value);
    render();
  }, () => {
    unavailable.add(label);
    updateStatus();
  });
}

subscribe(watchResults, 'placares', value => { results = value; });
subscribe(watchTeams, 'equipes', value => { teams = value; });
