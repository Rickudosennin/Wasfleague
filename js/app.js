import {dates,roundsPerLeg,restingTeam,schedule,score} from './league-engine.js';
import {watchResults, watchTeams} from './league-store.js';
import {regularRanking, teamName} from './playoff-engine.js';
let results = {};
let rosters = {};
const unavailable = new Set();
const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
const name = id => teamName(id, rosters).replace(/[&<>"']/g, char => entities[char]);
const matches=schedule();const state=m=>score(results[m.id]||[]);function render(){
const rows=regularRanking(matches,results);if(document.querySelector('#table'))document.querySelector('#table').innerHTML='<table><thead><tr><th>#</th><th>EQUIPE</th><th>J</th><th>V</th><th>D</th><th>SP</th><th>PTS</th></tr></thead><tbody>'+rows.map((t,i)=>'<tr><td class="rank '+(i<4?'top':'')+'">'+String(i+1).padStart(2,'0')+'</td><td>'+name(t.id)+'</td><td>'+t.played+'</td><td>'+t.wins+'</td><td>'+(t.played-t.wins)+'</td><td class="'+(t.sp>0?'positive':t.sp<0?'negative':'')+'">'+(t.sp>0?'+':'')+t.sp+'</td><td class="pts">'+t.points+'</td></tr>').join('')+'</tbody></table><p class="table-legend"><span>■</span> CLASSIFICADOS — TOP 4</p>';function card(m){let s=state(m);return '<div class="match-card"><div><small>HOME</small><b>'+name(m.home)+'</b></div><div class="match-score">'+(s.winner===null&&!results[m.id]?.length?'VS':s.points.join(' : '))+'<small>'+ (s.winner!==null?'FINAL':m.date+' · 20H')+'</small></div><div class="away"><small>AWAY</small><b>'+name(m.away)+'</b></div></div>'}let next=matches.find(m=>state(m).winner===null);if(document.querySelector('#next-matches'))document.querySelector('#next-matches').innerHTML=next?matches.filter(m=>m.date===next.date).map(card).join(''):'Temporada regular encerrada.';if(document.querySelector('#matches'))document.querySelector('#matches').innerHTML=[0,1].map(leg=>'<div class="leg-title">'+(leg?'SECOND LEG — RETURNO':'FIRST LEG — TURNO')+'</div>'+dates.slice(leg*roundsPerLeg,(leg+1)*roundsPerLeg).map((d,i)=>'<div class="round-row"><div class="round-date"><b>R'+String(leg*roundsPerLeg+i+1).padStart(2,'0')+'</b><span>'+d+'</span><span>Folga '+name(restingTeam(matches,d))+' · 20H BRT</span></div><div class="round-games">'+matches.filter(m=>m.date===d).map(m=>'<div class="fixture"><b class="home-letter">'+name(m.home)+'</b><span>'+ (results[m.id]?.length?state(m).points.join(' : '):'VS')+'</span><b>'+name(m.away)+'</b></div>').join('')+'</div></div>'+(d==='18/03'?'<p class="calendar-pause"><strong>25/03</strong> · Pausa EVO Brasil</p>':'')).join('')).join('');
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
