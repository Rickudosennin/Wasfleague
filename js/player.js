import {watchTeams, watchPlayerResults, watchPlayoffPlayerResults} from './league-store.js?v=7';
import {schedule} from './league-engine.js';
import {buildPlayerStats, blankPlayerStats, profileKey, leagueRank} from './player-profile-stats.js?v=1';
import {playerKey} from './player-results.js';
import {characters, characterImages} from './tekken-characters.js?v=2';
import {fetchRank} from './ewgf-rank.js';

const get = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const teamId = Number(params.get('team'));
const requestedName = params.get('player') ?? '';
const key = playerKey(requestedName);
const fixtures = schedule();
const catalog = new Map(characters.map(([id, name, path]) => [id, {name, path}]));
const stats = get('profile-stats');
const status = get('profile-status');
const profile = get('profile');
const formatter = new Intl.NumberFormat('pt-BR', {style: 'percent'});
let roster;
let teamDocuments = {};
let rostersLoaded = false;
let regular;
let playoff;
let resultsError = false;
let rankId = '';

function showRank(id) {
  if (id === rankId) return;
  rankId = id;
  const box = get('profile-rank');
  box.hidden = true;
  box.replaceChildren();
  box.parentElement.classList.remove('has-rank');
  if (!id) return;
  fetchRank(id).then(rank => {
    if (rankId !== id || !rank?.rankAsset) return;
    const image = document.createElement('img');
    image.src = 'assets/ranks/T_UI_CMN_RNK_L_' + rank.rankAsset + '.webp';
    image.alt = 'Rank EWGF: ' + rank.rankName;
    const label = document.createElement('b');
    label.textContent = rank.rankName;
    box.replaceChildren(image, label);
    box.hidden = false;
    box.parentElement.classList.add('has-rank');
  }).catch(() => {});
}

function render() {
  const all = buildPlayerStats(regular, playoff);
  const profileId = profileKey(teamId, requestedName);
  const data = all.get(profileId) ?? blankPlayerStats();
  const {sets,games,usage} = data;
  const complete = Boolean(regular && playoff) && !resultsError;
  const player = [...(roster?.players ?? []), ...(roster?.reserves ?? [])].find(entry => playerKey(entry.name) === key);
  if (!player && !sets.some(Boolean)) {
    if (rostersLoaded && regular && playoff) status.textContent = 'Jogador não encontrado.';
    return;
  }
  profile.hidden = false;
  status.hidden = !resultsError;
  if (resultsError) status.textContent = 'Parte dos resultados está indisponível.';
  profile.style.setProperty('--player-accent', roster?.color ?? '#d52b42');
  document.title = (player?.name ?? requestedName) + ' | WASF League';
  get('profile-name').textContent = player?.name ?? requestedName;
  showRank(player?.tekkenId ?? '');
  get('profile-team').textContent = (roster?.name ?? '') + (player?.role ? ' · ' + player.role : '');
  const portrait = get('profile-photo');
  portrait.hidden = !player?.photo;
  portrait.parentElement.classList.toggle('no-portrait', portrait.hidden);
  if (player?.photo) {
    portrait.src = player.photo;
    portrait.alt = player.name;
  }
  stats.replaceChildren();
  for (const [label, [wins, losses]] of [['Sets', sets], ['Games', games]]) {
    const row = stats.insertRow();
    const title = document.createElement('th');
    title.scope = 'row';
    title.textContent = label;
    row.append(title);
    const total = wins + losses;
    const available = complete && (label === 'Sets' || total > 0);
    for (const value of [available ? wins : '—', available ? losses : '—', available && total ? formatter.format(wins / total) : '—']) {
      row.insertCell().textContent = value;
    }
  }
  const list = get('character-usage');
  list.replaceChildren();
  for (const [id, count] of [...usage].sort((a, b) => b[1] - a[1])) {
    const character = catalog.get(id);
    if (!character) continue;
    const item = document.createElement('li');
    const image = document.createElement('img');
    image.src = characterImages + character.path;
    image.alt = '';
    image.loading = 'lazy';
    const title = document.createElement('strong');
    title.textContent = character.name;
    const total = document.createElement('span');
    total.textContent = count + (count === 1 ? ' set' : ' sets');
    const detail = document.createElement('div');
    detail.append(title, total);
    item.append(image, detail);
    list.append(item);
  }
  get('character-empty').hidden = list.childElementCount > 0;
  const rank = complete ? leagueRank(all,profileId) : null;
  get('league-rank').textContent = rank === null ? '—' : rank + 'º';
  get('league-rank').parentElement.title = 'Ranking por aproveitamento de sets; empates compartilham posição.';
  get('player-points').textContent = complete ? data.points : '—';
  get('player-tiebreaks').textContent = complete ? data.tiebreaks : '—';
  for (const side of ['HOME','AWAY']) {
    const [wins,losses]=data.sides[side];
    const rate=complete && wins+losses ? wins/(wins+losses) : null;
    get(side.toLowerCase()+'-rate').textContent=rate===null?'—':formatter.format(rate);
    get(side.toLowerCase()+'-bar').style.width=(rate??0)*100+'%';
  }
  const social = get('profile-socials');
  social.replaceChildren();
  const networks={twitch:'Twitch',youtube:'YouTube',instagram:'Instagram',tiktok:'TikTok',x:'X'};
  for(const [network,label] of Object.entries(networks)){
    const href=player?.links?.[network];
    if(!href) continue;
    const a=document.createElement('a');
    a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;
    social.append(a);
  }
  social.hidden=!social.childElementCount;
  const history=get('history-rows');
  history.replaceChildren();
  for(const entry of [...data.history].reverse()){
    const row=history.insertRow();
    const round=row.insertCell();
    round.textContent=entry.label;
    if(entry.date){const date=document.createElement('small');date.textContent=entry.date;round.append(date);}
    const side=document.createElement('span');
    side.className='history-badge'+(entry.local==='HOME'?' history-home':'');
    side.textContent=entry.local;
    row.insertCell().append(side);
    const opponent=row.insertCell();
    opponent.textContent=entry.opponent||teamDocuments[entry.opponentTeam]?.team?.name||'—';
    const detail=document.createElement('small');
    detail.textContent=[teamDocuments[entry.opponentTeam]?.team?.name,catalog.get(entry.character)?.name && catalog.get(entry.opponentCharacter)?.name ? catalog.get(entry.character).name+' × '+catalog.get(entry.opponentCharacter).name : ''].filter(Boolean).join(' · ');
    if(detail.textContent) opponent.append(detail);
    row.insertCell().textContent=entry.games?entry.games.join(' – '):'—';
    const badge=document.createElement('span');
    badge.className='history-badge '+(entry.won?'history-win':'history-loss');
    badge.textContent=entry.won?'VITÓRIA':'DERROTA';
    row.insertCell().append(badge);
  }
  get('history-empty').hidden=history.rows.length>0;
  get('history-content').hidden=history.rows.length===0;

}

function failed() {
  resultsError = true;
  status.hidden = false;
  status.textContent = 'Não foi possível carregar todos os dados.';
  render();
}

if (!key || !fixtures.some(match => match.home === teamId || match.away === teamId)) {
  status.textContent = 'Jogador não encontrado.';
} else {
  get('team-return').href = 'teams.html?team=' + teamId;
  watchTeams((documents, connected) => {
    if (!connected) return;
    rostersLoaded = true;
    teamDocuments = documents;
    roster = documents[teamId]?.team;
    render();
  }, failed);
  watchPlayerResults((documents, connected) => {
    if (!connected) return;
    regular = documents;
    render();
  }, failed);
  watchPlayoffPlayerResults((value, connected) => {
    if (!connected) return;
    playoff = value;
    render();
  }, failed);
}
