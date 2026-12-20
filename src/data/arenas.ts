import type { ArenaDef } from '../sim/types';

export const ARENAS: ArenaDef[] = [
  {
    id: 1,
    name: 'Cochilo',
    rule: 'Só a rodada do Sonho. Apague a Lamparina inimiga.',
    rounds: ['sonho'],
    trophies: 0,
  },
  {
    id: 2,
    name: 'Quarto de Infância',
    rule: 'Duas rodadas: o Sonho e depois o Pesadelo. Os pontos somam.',
    rounds: ['sonho', 'pesadelo'],
    trophies: 100,
  },
];

/** o covil do Chefão (fora da trilha de arenas) */
export const BOSS_ARENA: ArenaDef = {
  id: 99,
  name: 'Covil do Rei Pesadelo',
  rule: 'Cause o máximo de dano no Rei Pesadelo.',
  rounds: ['pesadelo'],
  trophies: 0,
};

export function getArena(id: number): ArenaDef {
  if (id === BOSS_ARENA.id) return BOSS_ARENA;
  return ARENAS.find((a) => a.id === id) ?? ARENAS[0];
}
