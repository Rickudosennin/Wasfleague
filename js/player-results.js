import {characters} from './tekken-characters.js';

const characterIds = new Set(characters.map(([id]) => id));
export const playerKey = name => name.trim().normalize('NFC').toLowerCase();

export function readLineups(data, rounds) {
  return rounds.map((_, index) => data?.lineups?.[index] ?? null);
}

export function addLineup(data, rounds, side, lineup, winner, target) {
  const previous = readLineups(data, rounds);
  if (side === null) return previous.slice(0, -1);
  if (!lineup) return [...previous, null];

  const {first, second} = lineup;
  const valid = entry => typeof entry?.name === 'string' && entry.name.length <= 80 &&
    Boolean(playerKey(entry.name)) && characterIds.has(entry.character);
  if (!valid(first) || !valid(second)) throw new Error('Selecione jogador e personagem nos dois lados.');

  const last = previous.at(-1);
  if ([first, second].some((entry, index) => {
    const lastName = (index === 0 ? last?.first : last?.second)?.name;
    return typeof lastName === 'string' && playerKey(entry.name) === playerKey(lastName);
  })) throw new Error('O jogador do set anterior deve ficar um set de fora.');

  const scores = [first.games, second.games];
  if (scores.some(value => value !== null) &&
      (!scores.every(value => Number.isInteger(value) && value >= 0) ||
       scores[winner] !== target || scores[1 - winner] >= target)) {
    throw new Error('Confira o placar de games e o lado vencedor.');
  }
  return [...previous, lineup];
}
