export const teams=Array.from({length:7},(_,i)=>({id:i+1,name:'Equipe '+(i+1)}));
export const dates=['08/01','15/01','22/01','29/01','05/02','12/02','19/02','26/02','05/03','12/03','19/03','02/04'];
// Mandos do turno publicados no calendário do regulamento V8, na ordem dos IDs.
const firstLeg = [
  [[7, 2], [3, 6], [5, 4], [7, 1]],
  [[5, 2], [3, 4], [1, 6], [5, 7]],
  [[3, 2], [5, 1], [6, 4], [3, 7]],
  [[1, 4], [3, 5], [6, 2]],
  [[3, 1], [4, 2], [6, 7]],
  [[1, 2], [4, 7], [6, 5]],
];

export function schedule() {
  const matches = [];
  for (const returnLeg of [false, true]) {
    firstLeg.forEach((round, index) => {
      const date = dates[index + (returnLeg ? firstLeg.length : 0)];
      for (const [home, away] of round) {
        matches.push({
          id: matches.length + 1,
          date,
          home: returnLeg ? away : home,
          away: returnLeg ? home : away,
        });
      }
    });
  }
  return matches;
}
export function score(results=[],target=40,regular=true){let p=[0,0],step=0,cycle=0,tb=false,winner=null;for(const side of results){if(winner!==null||![0,1].includes(side))throw Error('Resultado inválido');p[side]+=tb?10:[10,10,20][step];if(tb||p[side]>=target){winner=side;break;}step++;if(step===3){step=0;cycle++;tb=regular&&p[0]===20&&p[1]===20;}}return {points:p,winner,cycle,next:winner!==null?null:tb?'TB · FT1': ['M1 · FT2','M2 · FT2','M3 · FT3'][step],switched:!regular&&cycle%2===1};}
export function standings(matches,results){let rows=teams.map(t=>({...t,points:0,wins:0,played:0}));for(const m of matches){let s=score(results[m.id]||[]);if(s.winner===null)continue;[m.home,m.away].forEach((id,i)=>{let t=rows[id-1];t.points+=s.points[i];t.played++;if(s.winner===i)t.wins++;});}return rows.sort((a,b)=>b.points-a.points);}
