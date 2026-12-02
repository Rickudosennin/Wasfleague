import {schedule, score, standings} from './league-engine.js';

const regularMatches = schedule();

export const playoffStages = [
  {name: 'Eliminatória', target: 50},
  {name: 'Semifinal', target: 50},
  {name: 'Grande Final', target: 70},
];

export function regularRanking(matches, results) {
  return standings(matches, results).map(team => ({
    ...team,
    sp: matches.reduce((sum, match) => {
      if (match.home !== team.id && match.away !== team.id) return sum;
      const rounds = results[match.id] ?? [];
      if (score(rounds).winner === null) return sum;
      const side = match.home === team.id ? 0 : 1;
      return sum + rounds.reduce((difference, winner) => difference + (winner === side ? 1 : -1), 0);
    }, 0),
  })).sort((a, b) => b.points - a.points || b.sp - a.sp);
}

export function qualifyingSeeds(results) {
  if (!regularMatches.every(match => score(results[match.id] ?? []).winner !== null)) return [];
  return regularRanking(regularMatches, results).slice(0, 4).map(team => team.id);
}

export function playoffBracket(seeds, rounds) {
  let previousWinner;
  return playoffStages.map((stage, index) => {
    const teams = index === 0 ? [seeds[2], seeds[3]] : [seeds[2 - index], previousWinner];
    const results = rounds[index] ?? [];
    const state = score(results, stage.target, false);
    previousWinner = state.winner === null ? undefined : teams[state.winner];
    return {...stage, teams, results, state, winner: previousWinner};
  });
}

export function playoffAction(bracket, index, playedSide) {
  const stage = bracket[index];
  if (!stage?.teams.every(Boolean)) throw new Error('Confronto aguardando definição das equipes.');
  if (bracket.slice(index + 1).some(next => next.results.length)) {
    throw new Error('Desfaça primeiro os resultados da fase seguinte.');
  }
  if (playedSide === null && stage.results.length) return stage.results.slice(0, -1);
  if ((playedSide !== 0 && playedSide !== 1) || stage.winner) {
    throw new Error('Resultado inválido para este confronto.');
  }
  const teamSide = stage.state.switched ? 1 - playedSide : playedSide;
  return [...stage.results, teamSide];
}

export function teamName(id, teams) {
  return teams[id]?.team.name || 'Equipe ' + String.fromCharCode(64 + id);
}
