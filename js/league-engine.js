export const teams = Array.from({length: 10}, (_, i) => ({id: i + 1, name: 'Equipe ' + (i + 1)}));
export const dates = ["07/01","14/01","21/01","28/01","04/02","11/02","18/02","25/02","04/03","11/03","18/03","01/04","08/04","15/04","22/04","29/04","06/05","13/05"];
export const roundsPerLeg = 9;

// IDs usados pelo Firestore e pelos links do OBS permanecem associados às mesmas duplas.
const firstLeg = [
  [[57,9,2],[45,8,3],[20,4,7],[21,5,6],[73,10,1]],
  [[58,9,1],[1,7,2],[2,3,6],[3,4,5],[74,8,10]],
  [[43,8,1],[59,7,9],[5,2,5],[6,3,4],[75,10,6]],
  [[4,7,1],[48,6,8],[60,5,9],[9,2,3],[76,4,10]],
  [[7,6,1],[8,5,7],[46,4,8],[61,9,3],[77,10,2]],
  [[10,1,5],[11,4,6],[12,3,7],[44,8,2],[78,9,10]],
  [[13,1,4],[14,3,5],[15,2,6],[62,8,9],[79,10,7]],
  [[16,1,3],[17,2,4],[63,6,9],[49,7,8],[80,5,10]],
  [[19,1,2],[64,9,4],[47,5,8],[18,6,7],[81,10,3]],
];

function returnId(id) {
  if (id >= 73) return id + 9;
  if (id <= 21) return id + 21;
  if (id <= 49) return id + 7;
  return id + 8;
}

export function schedule() {
  // IDs 73-90: jogos da equipe J. O returno mantém a ordem original.
  const turnRounds = [firstLeg[1], firstLeg[0], ...firstLeg.slice(2)];
  return [false, true].flatMap(reverse => (reverse ? firstLeg : turnRounds).flatMap((round, index) =>
    round.map(([id, home, away]) => ({
      id: reverse ? returnId(id) : id,
      date: dates[index + (reverse ? roundsPerLeg : 0)],
      home: reverse ? away : home,
      away: reverse ? home : away,
      leg: reverse ? 2 : 1,
    }))));
}
export function restingTeam(matches, date) {
  const playing = new Set(matches.filter(match => match.date === date)
    .flatMap(match => [match.home, match.away]));
  return teams.find(team => !playing.has(team.id))?.id;
}
export function score(results=[],target=40,regular=true){let p=[0,0],step=0,cycle=0,tb=false,winner=null;for(const side of results){if(winner!==null||![0,1].includes(side))throw Error('Resultado inválido');p[side]+=tb?10:[10,10,20][step];if(tb||p[side]>=target){winner=side;break;}step++;if(step===3){step=0;cycle++;tb=regular&&p[0]===20&&p[1]===20;}}return {points:p,winner,cycle,next:winner!==null?null:tb?'TB · FT1': ['M1 · FT2','M2 · FT2','M3 · FT3'][step],switched:!regular&&cycle%2===1};}
export function standings(matches,results){let rows=teams.map(t=>({...t,points:0,wins:0,played:0}));for(const m of matches){let s=score(results[m.id]||[]);if(s.winner===null)continue;[m.home,m.away].forEach((id,i)=>{let t=rows[id-1];t.points+=s.points[i];t.played++;if(s.winner===i)t.wins++;});}return rows.sort((a,b)=>b.points-a.points);}
