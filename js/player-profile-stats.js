import {schedule, dates, score} from './league-engine.js';
import {playoffBracket} from './playoff-engine.js';
import {playerKey} from './player-results.js';

export const profileKey = (teamId, name) => teamId + ':' + playerKey(name);
const empty = () => ({sets:[0,0], games:[0,0], usage:new Map(), sides:{HOME:[0,0],AWAY:[0,0]}, points:0, tiebreaks:0, history:[]});
export function buildPlayerStats(regular, playoff) {
  const all = new Map();
  function count(ids, rounds, lineups, label, date, target, isRegular) {
    if (!ids.every(Boolean)) return;
    rounds.forEach((winner, index) => {
      if (winner !== 0 && winner !== 1) return;
      const before = score(rounds.slice(0,index), target, isRegular);
      const after = score(rounds.slice(0,index+1), target, isRegular);
      const lineup = lineups?.[index];
      // The admin saves playoff lineups in the bracket's original team order.
      for (const side of [0,1]) {
        const entry = side === 0 ? lineup?.first : lineup?.second;
        const rival = side === 0 ? lineup?.second : lineup?.first;
        if (typeof entry?.name !== 'string' || !playerKey(entry.name)) continue;
        const key = profileKey(ids[side], entry.name);
        if (!all.has(key)) all.set(key, empty());
        const p = all.get(key), won = winner === side, outcome = won ? 0 : 1;
        const local = (side === 0) !== before.switched ? 'HOME' : 'AWAY';
        p.sets[outcome]++;
        p.sides[local][outcome]++;
        if (won) {
          p.points += after.points[side] - before.points[side];
          if (before.next?.startsWith('TB')) p.tiebreaks++;
        }
        const scored = Number.isInteger(entry.games) && Number.isInteger(rival?.games) && entry.games >= 0 && rival.games >= 0;
        if (scored) {p.games[0]+=entry.games; p.games[1]+=rival.games;}
        if (entry.character) p.usage.set(entry.character,(p.usage.get(entry.character)??0)+1);
        p.history.push({label,date,local,opponent:rival?.name??'',opponentTeam:ids[1-side],character:entry.character,opponentCharacter:rival?.character,games:scored?[entry.games,rival.games]:null,won});
      }
    });
  }
  for (const {id,home,away,date} of schedule()) {
    const result = regular?.[id];
    if (result) count([home,away],result.rounds,result.lineups,'Rodada '+(dates.indexOf(date)+1),date,40,true);
  }
  if (playoff) playoffBracket(playoff.seeds,playoff.rounds).forEach((stage,index) =>
    count(stage.teams,stage.results,playoff.lineups?.[index],stage.name,'',stage.target,false));
  return all;
}
export function leagueRank(all,key) {
  const p=all.get(key);
  if(!p) return null;
  // Shared places for identical win percentages; only players with recorded sets.
  const [w,l]=p.sets;
  return 1+[...all.values()].filter(q=>q.sets[0]*(w+l)>w*(q.sets[0]+q.sets[1])).length;
}
export const blankPlayerStats = empty;
