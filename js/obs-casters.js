import {dates, schedule, score} from './league-engine.js';
import {watchBroadcastCasters, watchResults} from './league-store.js?v=casters';
const params = new URLSearchParams(location.search);
for (const id of ['caster1', 'caster2', 'caster3', 'titulo', 'info']) {
  const value = params.get(id)?.trim();
  if (value) document.getElementById(id).textContent = value;
}

if (params.get('casters') === '2') {
  document.getElementById('caster3').closest('figure').hidden = true;
}

watchBroadcastCasters((settings, ready) => {
  if (!ready || !settings) return;
  settings.names.forEach((name, index) => {
    const caption = document.getElementById('caster' + (index + 1));
    caption.textContent = name || 'Caster ' + (index + 1);
    caption.closest('figure').hidden = index >= settings.count;
  });
}, () => {});

const matches = schedule();
const titleOverride = params.get('titulo')?.trim();
const infoOverride = params.get('info')?.trim();

watchResults((results, ready) => {
  if (!ready) return;
  const next = matches.find(match => score(results[match.id] ?? []).winner === null);
  if (!titleOverride) {
    document.getElementById('titulo').textContent = next
      ? 'Próxima rodada · Rodada ' + (dates.indexOf(next.date) + 1)
      : 'Fase regular encerrada';
  }
  if (!infoOverride) {
    document.getElementById('info').textContent = next
      ? next.date + '/2027 · 20h BRT'
      : 'Acompanhe os playoffs em wasfleague.com.br';
  }
}, () => {});
