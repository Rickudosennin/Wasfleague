import{dates,restingTeam,schedule,score}from './league-engine.js';
import {regularRanking} from './playoff-engine.js';
import {watchCasters, watchResults, watchTeams} from './league-store.js';
let rosters={},results={};
const matches=schedule();
const artIds=['jin','kaz','rei','kin','hwo','ali','lar','jun','lil','hei','cla','dvj'];
const characterArt=new Map(artIds.map((id,i)=>[dates[i],id]));
const character = document.querySelector('.gd-feature-character');

// Cor dominante da logo do time (usada no glow dos cards). Logos sao data URLs -> sem CORS.
const logoColor = new Map(), logoPending = new Set();
function pickColor(d) {
  const buckets = Array.from({length: 12}, () => ({w: 0, r: 0, g: 0, b: 0}));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, g, b), dl = mx - Math.min(r, g, b);
    if (mx < .35 || dl < .2) continue;
    const h = mx === r ? ((g - b) / dl + 6) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4;
    const k = buckets[Math.floor(h * 2) % 12], w = dl;
    k.w += w; k.r += r * w; k.g += g * w; k.b += b * w;
  }
  const top = buckets.reduce((p, q) => q.w > p.w ? q : p);
  if (!top.w) return null;
  const c = [top.r, top.g, top.b].map(v => v / top.w), f = .85 / Math.max(...c);
  return '#' + c.map(v => Math.round(Math.min(1, v * f) * 255).toString(16).padStart(2, '0')).join('');
}
function loadLogoColor(src) {
  return new Promise(done => {
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 48;
        const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0, 48, 48);
        done(pickColor(x.getImageData(0, 0, 48, 48).data));
      } catch { done(null); }
    };
    im.onerror = () => done(null);
    im.src = src;
  });
}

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
 facts.replaceChildren(...[['RODADA',String(round).padStart(2,'0')+' / '+dates.length],['DATA',next.date+'/2027'],['HORÁRIO','20H BRT'],['TURNO',next.leg===1?'TURNO':'RETURNO'],...(rest?[['FOLGA',tname(rest).toUpperCase()]]:[])].map(([k,v])=>{const d=el('div');d.append(el('em','',k),el('b','',v));return d}));
}else{document.querySelector('#gd-date').textContent='Temporada regular encerrada';facts.replaceChildren()}
function side(id,role){
 const t=rosters[id]?.team||{},w=el('div','team '+role.toLowerCase());
 const logo=t.logo||(/^free agents?$/i.test(t.name||'')?'assets/free-agent-logo.png':'');
 const manual=t.color&&t.color.toLowerCase()!=='#d52b42'?t.color:'';
 w.style.setProperty('--t',manual||logoColor.get(logo)||t.color||'#a51d2c');
 if(logo&&!manual&&!logoColor.has(logo)&&!logoPending.has(logo)){logoPending.add(logo);loadLogoColor(logo).then(c=>{logoColor.set(logo,c);render()})}
 const th=el('div','th'),lg=el('span','lg');
 if(logo){const im=el('img');im.src=logo;im.alt='';lg.classList.add('has-logo');lg.append(im)}else lg.textContent=letter(id);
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
 const mb=el('div','mb'),sc=el('div','sc');const b=el('b','',results[m.id]?.length?'':'VS');if(results[m.id]?.length){const [h,a]=score(results[m.id]).points;b.className='pts';b.append(el('span','',h),el('i','',':'),el('span','',a))}sc.append(b);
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
