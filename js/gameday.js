import{dates,restingTeam,schedule,score}from './league-engine.js';
import {regularRanking} from './playoff-engine.js';
import {watchCasters, watchResults, watchTeams} from './league-store.js';
let rosters={},results={};
const matches=schedule();
const artIds=['jin','kaz','rei','kin','hwo','ali','lar','jun','lil','hei','cla','dvj'];
const characterArt=new Map(artIds.map((id,i)=>[dates[i],id]));
const character = document.querySelector('.gd-feature-character');

function renderCharacter(date) {
  const id = characterArt.get(date);
  if (id && character) {
    character.style.setProperty('--gameday-art',
      `url("https://fgchub.com.br/imagens/tekken8/full/TK8_ch_${id}_icon_new_webp_0.webp")`);
  } else if (character) {
    character.style.removeProperty('--gameday-art');
  }
}

function render(){
const next=matches.find(m=>score(results[m.id]||[]).winner===null);
renderCharacter(next?.date);
const el=(tag,cls,txt)=>{let n=document.createElement(tag);n.className=cls||'';if(txt!==undefined)n.textContent=txt;return n};
const ranking = new Map(regularRanking(matches, results).map(team => [team.id, team]));
const root=document.querySelector('#gd-matches');root.replaceChildren();
const letter=id=>String.fromCharCode(64+id);
const tname=id=>rosters[id]?.team.name||'Equipe '+letter(id);
const facts=document.querySelector('#gd-facts');
if(next){
 const round=dates.indexOf(next.date)+1,rest=restingTeam(matches,next.date);
 document.querySelector('#gd-date').textContent='Rodada '+round+' | Temporada 2027';
 facts.replaceChildren(...[['RODADA',String(round).padStart(2,'0')+' / '+dates.length],['DATA',next.date+'/2027'],['HORÁRIO','20H BRT'],['TURNO',next.leg===1?'TURNO':'RETURNO'],['FOLGA',tname(rest).toUpperCase()]].map(([k,v])=>{const d=el('div');d.append(el('em','',k),el('b','',v));return d}));
}else{document.querySelector('#gd-date').textContent='Temporada regular encerrada';facts.replaceChildren()}
function side(id,role){
 const t=rosters[id]?.team||{},w=el('div','team '+role.toLowerCase());w.style.setProperty('--t',t.color||'#a51d2c');
 const th=el('div','th'),lg=el('span','lg');
 if(t.logo){const im=el('img');im.src=t.logo;im.alt='';lg.classList.add('has-logo');lg.append(im)}else lg.textContent=letter(id);
 const row = ranking.get(id);
 const form = role+' · '+row.wins+'V '+(row.played-row.wins)+'D · '+row.points+' pts';
 const info=el('div');info.append(el('h3','',t.name||'Equipe '+letter(id)),el('p','',form));th.append(lg,info);
 const ul=el('ul','pl');
 (t.players||Array.from({length:4},()=>({}))).forEach((p,i)=>{
  const li=el('li',p.captain||(!t.players?.some(x=>x.captain)&&i===1)?'cap':''),ph=el('div','ph');
  if(p.photo){const im=el('img');im.src=p.photo;im.alt=p.name||'';im.style.setProperty('--x',(p.x??0)+'%');im.style.setProperty('--y',(p.y??0)+'%');im.style.setProperty('--scale',(p.scale??100)/100);ph.append(im)}else ph.append(el('span','','FOTO'));
  li.append(ph,el('b','',p.name||'Player '+(i+1)));if(li.classList.contains('cap'))li.append(el('em','','CAP'));ul.append(li)});
 w.append(th,ul);return w}
if(next)matches.filter(x=>x.date===next.date).forEach((m,i)=>{
 const card=el('article','m'),h=el('header');h.append(el('b','','JOGO '+(i+1)),el('span','',m.date+' · 20H BRT'));
 const mb=el('div','mb'),sc=el('div','sc');sc.append(el('b','',results[m.id]?.length?score(results[m.id]).points.join(' : '):'VS'));
 mb.append(side(m.home,'HOME'),sc,side(m.away,'AWAY'));card.append(h,mb);root.append(card)});
}
render();
const reportError = () => { document.querySelector('#sync').textContent = 'Dados da liga temporariamente indisponíveis.'; };
watchResults((documents, ready) => { if (ready) { results = documents; document.querySelector('#sync').textContent = ''; render(); } }, reportError);
watchTeams((documents, ready) => { if (ready) { rosters = documents; render(); } }, reportError);

watchCasters(({casters}, ready) => {
  if (!ready) return;
  const list = casters.filter(caster => caster.name), box = document.querySelector('#gd-casters');
  box.hidden = !list.length;
  document.querySelector('#gd-caster-list').replaceChildren(...list.map(caster => {
    const li = document.createElement('li'), av = document.createElement('span'), name = document.createElement('b');
    av.className = 'av';
    if (caster.photo) { const im = document.createElement('img'); im.src = caster.photo; im.alt = ''; av.append(im); } else av.textContent = caster.name[0].toUpperCase();
    name.textContent = caster.name; li.append(av, name); return li;
  }));
}, () => {});
