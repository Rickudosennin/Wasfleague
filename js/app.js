import {dates,roundsPerLeg,restingTeam,schedule,score} from './league-engine.js';
import {watchResults, watchTeams} from './league-store.js';
import {regularRanking, teamName} from './playoff-engine.js';
let results = {};
let rosters = {};
let calTab = 0, calTabChosen = false;
const openRounds = new Set();
const unavailable = new Set();
const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
const name = id => teamName(id, rosters).replace(/[&<>"']/g, char => entities[char]);
const matches=schedule();const state=m=>score(results[m.id]||[]);function render(){
const rows=regularRanking(matches,results);if(document.querySelector('#table'))document.querySelector('#table').innerHTML='<table><thead><tr><th>#</th><th>EQUIPE</th><th>J</th><th>V</th><th>D</th><th>SP</th><th>PTS</th></tr></thead><tbody>'+rows.map((t,i)=>'<tr><td class="rank '+(i<4?'top':'')+'">'+String(i+1).padStart(2,'0')+'</td><td>'+name(t.id)+'</td><td>'+t.played+'</td><td>'+t.wins+'</td><td>'+(t.played-t.wins)+'</td><td class="'+(t.sp>0?'positive':t.sp<0?'negative':'')+'">'+(t.sp>0?'+':'')+t.sp+'</td><td class="pts">'+t.points+'</td></tr>').join('')+'</tbody></table><p class="table-legend"><span>■</span> CLASSIFICADOS — TOP 4</p>';function card(m){let s=state(m);return '<div class="match-card"><div><small>HOME</small><b>'+name(m.home)+'</b></div><div class="match-score">'+(s.winner===null&&!results[m.id]?.length?'VS':s.points.join(' : '))+'<small>'+ (s.winner!==null?'FINAL':m.date+' · 20H')+'</small></div><div class="away"><small>AWAY</small><b>'+name(m.away)+'</b></div></div>'}let next=matches.find(m=>state(m).winner===null);if(document.querySelector('#next-matches'))document.querySelector('#next-matches').innerHTML=next?matches.filter(m=>m.date===next.date).map(card).join(''):'Temporada regular encerrada.';renderCalendar();
}

const esc = text => String(text).replace(/[&<>"']/g, char => entities[char]);
const weekdays = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
function calBadge(id) {
  const team = rosters[id]?.team || {}, label = teamName(id, rosters);
  const logo = team.logo || (/^free agents?$/i.test(team.name || '') ? 'assets/free-agent-logo.png' : '');
  if (logo) return '<i class="cal-bd has-logo"><img src="' + esc(logo) + '" alt=""></i>';
  const initials = label.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  return '<i class="cal-bd" style="background:' + (/^#[0-9a-f]{6}$/i.test(team.color) ? team.color : '#a51d2c') + '">' + esc(initials) + '</i>';
}
function calGame(m) {
  const s = state(m), played = results[m.id]?.length;
  const side = i => s.winner === null ? '' : s.winner === i ? ' win' : ' los';
  return '<div class="cal-gm"><div class="cal-tm' + side(0) + '">' + calBadge(m.home) + '<div><em class="cal-lb h">HOME</em><span>' + name(m.home) + '</span></div></div>'
    + (played ? '<span class="cal-sc">' + s.points.join(' : ') + '</span>' : '<span class="cal-vs">VS</span>')
    + '<div class="cal-tm aw' + side(1) + '"><div><em class="cal-lb a">AWAY</em><span>' + name(m.away) + '</span></div>' + calBadge(m.away) + '</div></div>';
}
function renderCalendar() {
  const mount = document.querySelector('#matches');
  if (!mount) return;
  const roundState = d => {
    const list = matches.filter(m => m.date === d), done = list.filter(m => state(m).winner !== null).length;
    return done === list.length ? 'done' : done > 0 ? 'partial' : 'pending';
  };
  const nextDate = dates.find(d => roundState(d) !== 'done');
  const tab = calTabChosen ? calTab : (nextDate && dates.indexOf(nextDate) >= roundsPerLeg ? 1 : 0);
  const chips = {done: '<span class="cal-chip done">ENCERRADA</span>', next: '<span class="cal-chip next">PRÓXIMA</span>', partial: '<span class="cal-chip partial">EM ANDAMENTO</span>', soon: '<span class="cal-chip soon">EM BREVE</span>'};
  const rounds = dates.slice(tab * roundsPerLeg, (tab + 1) * roundsPerLeg).map((d, i) => {
    const st = roundState(d), key = st === 'done' ? 'done' : d === nextDate ? (st === 'partial' ? 'partial' : 'next') : 'soon';
    const [day, month] = d.split('/').map(Number), weekday = weekdays[new Date(2027, month - 1, day).getDay()];
    const head = '<span class="cal-rn">R' + String(tab * roundsPerLeg + i + 1).padStart(2, '0') + '</span><span class="cal-dt"><b>' + weekday + ' ' + d + '</b><small>20H BRT</small></span>' + chips[key];
    const body = (restingTeam(matches, d) ? '<span class="cal-rest">Folga: ' + name(restingTeam(matches, d)) + '</span>' : '') + '<div class="cal-games">' + matches.filter(m => m.date === d).map(calGame).join('') + '</div>';
    const round = key === 'done'
      ? '<details class="cal-rd done" data-d="' + d + '"' + (openRounds.has(d) ? ' open' : '') + '><summary>' + head + '</summary>' + body + '</details>'
      : '<div class="cal-rd ' + key + '"><div class="cal-hd">' + head + '</div>' + body + '</div>';
    return round + (d === '18/03' ? '<p class="calendar-pause"><strong>25/03</strong> · Pausa EVO Brasil</p>' : '');
  }).join('');
  mount.innerHTML = '<div class="cal-tabs"><button type="button" data-tab="0" aria-pressed="' + (tab === 0) + '">TURNO</button><button type="button" data-tab="1" aria-pressed="' + (tab === 1) + '">RETURNO</button></div><div class="cal-rounds">' + rounds + '</div>';
}
const calMount = document.querySelector('#matches');
if (calMount) {
  calMount.addEventListener('click', event => {
    const button = event.target.closest('[data-tab]');
    if (!button) return;
    calTab = Number(button.dataset.tab);
    calTabChosen = true;
    renderCalendar();
  });
  calMount.addEventListener('toggle', event => {
    const round = event.target.dataset?.d;
    if (round) event.target.open ? openRounds.add(round) : openRounds.delete(round);
  }, true);
}
render();
function subscribe(watch, label, update) {
  function status() {
    document.querySelector('#sync').textContent = Array.from(unavailable).join(' ');
  }
  watch((documents, ready) => {
    if (!ready) return;
    update(documents);
    unavailable.delete(label);
    status();
    render();
  }, () => {
    unavailable.add(label);
    status();
  });
}

subscribe(watchResults, 'Placares temporariamente indisponíveis.', documents => { results = documents; });
subscribe(watchTeams, 'Nomes das equipes temporariamente indisponíveis.', documents => { rosters = documents; });
