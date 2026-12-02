import{restingTeam,schedule,score}from './league-engine.js';
import {watchResults, watchTeams} from './league-store.js';
let rosters={},results={};
const matches=schedule();
const characterArt = new Map([
  ['08/01', 'jin'], // Jin
  ['15/01', 'kaz'], // Kazuya
  ['22/01', 'rei'], // Reina
  ['29/01', 'kin'], // King
  ['05/02', 'hwo'], // Hwoarang
  ['12/02', 'ali'], // Alisa
  ['19/02', 'lar'], // Lars
  ['26/02', 'jun'], // Jun
  ['05/03', 'lil'], // Lili
  ['12/03', 'hei'], // Heihachi
  ['19/03', 'cla'], // Clive
  ['02/04', 'dvj'], // Devil Jin
]);
const character = document.querySelector('.gd-feature-character');

function renderCharacter(date) {
  const id = characterArt.get(date);
  if (id) {
    character.style.setProperty('--gameday-art',
      `url("https://fgchub.com.br/imagens/tekken8/full/TK8_ch_${id}_icon_new_webp_0.webp")`);
  } else {
    character.style.removeProperty('--gameday-art');
  }
}

function render(){
const next=matches.find(m=>score(results[m.id]||[]).winner===null);
renderCharacter(next?.date);
const el=(tag,cls,txt)=>{let n=document.createElement(tag);n.className=cls;if(txt)n.textContent=txt;return n};const root=document.querySelector('#gd-matches');root.replaceChildren();document.querySelector('#gd-date').textContent=next?next.date+'/2027 · 20H BRT · '+(next.leg===1?'TURNO':'RETURNO')+' · FOLGA: '+(rosters[restingTeam(matches,next.date)]?.team.name||'Equipe '+String.fromCharCode(64+restingTeam(matches,next.date))):'Temporada regular encerrada';function side(id,role){let t=rosters[id]?.team||{},s=el('div','gd-side '+role.toLowerCase());s.style.setProperty('--team',t.color||'#a51d2c');let photos=el('div','gd-photos');for(let p of (t.players||Array.from({length:4},()=>({})))){let v=el('div','gd-player');if(p.photo){let im=el('img','');im.src=p.photo;im.alt=p.name||'';v.append(im)}else v.append(el('span','','FOTO'));photos.append(v)}let label=el('div','gd-label');if(t.logo){let im=el('img','');im.src=t.logo;im.alt='';label.append(im)}label.append(el('b','',t.name||'Equipe '+String.fromCharCode(64+id)),el('small','',role));s.append(photos,label);return s}if(next)for(let m of matches.filter(x=>x.date===next.date)){let card=el('article','gd-card');card.append(side(m.home,'HOME'),el('div','gd-vs',results[m.id]?.length ? score(results[m.id]).points.join(' : ') : 'VS'),side(m.away,'AWAY'));root.append(card)}
}
render();
const reportError = () => { document.querySelector('#sync').textContent = 'Dados da liga temporariamente indisponíveis.'; };
watchResults((documents, ready) => { if (ready) { results = documents; document.querySelector('#sync').textContent = ''; render(); } }, reportError);
watchTeams((documents, ready) => { if (ready) { rosters = documents; render(); } }, reportError);
