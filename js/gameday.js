import{schedule,score}from './league-engine.js';
import {watchResults, watchTeams} from './league-store.js';
let rosters={},results={};
const matches=schedule();
function render(){
const next=matches.find(m=>score(results[m.id]||[]).winner===null);const el=(tag,cls,txt)=>{let n=document.createElement(tag);n.className=cls;if(txt)n.textContent=txt;return n};const root=document.querySelector('#gd-matches');root.replaceChildren();document.querySelector('#gd-date').textContent=next?next.date+'/2027 · 20H BRT · '+(next.id<=21?'TURNO':'RETURNO'):'Temporada regular encerrada';function side(id,role){let t=rosters[id]?.team||{},s=el('div','gd-side '+role.toLowerCase());s.style.setProperty('--team',t.color||'#a51d2c');let photos=el('div','gd-photos');for(let p of (t.players||Array.from({length:4},()=>({})))){let v=el('div','gd-player');if(p.photo){let im=el('img','');im.src=p.photo;im.alt=p.name||'';v.append(im)}else v.append(el('span','','FOTO'));photos.append(v)}let label=el('div','gd-label');if(t.logo){let im=el('img','');im.src=t.logo;im.alt='';label.append(im)}label.append(el('b','',t.name||'Equipe '+String.fromCharCode(64+id)),el('small','',role));s.append(photos,label);return s}if(next)for(let m of matches.filter(x=>x.date===next.date)){let card=el('article','gd-card');card.append(side(m.home,'HOME'),el('div','gd-vs',results[m.id]?.length ? score(results[m.id]).points.join(' : ') : 'VS'),side(m.away,'AWAY'));root.append(card)}
}
render();
const reportError = () => { document.querySelector('#sync').textContent = 'Dados da liga temporariamente indisponíveis.'; };
watchResults((documents, ready) => { if (ready) { results = documents; document.querySelector('#sync').textContent = ''; render(); } }, reportError);
watchTeams((documents, ready) => { if (ready) { rosters = documents; render(); } }, reportError);
