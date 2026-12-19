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

export function getArena(id: number): ArenaDef {
  return ARENAS.find((a) => a.id === id) ?? ARENAS[0];
}
