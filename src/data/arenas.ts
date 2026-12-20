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
  {
    id: 3,
    name: 'Sótão Esquecido',
    rule: 'No Pesadelo, as luzes apagam com mais frequência.',
    rounds: ['sonho', 'pesadelo'],
    trophies: 250,
    mods: { darkEvery: 14, theme: 'sotao' },
  },
  {
    id: 4,
    name: 'Biblioteca Infinita',
    rule: 'Ao contrário: começa no Pesadelo e acorda no Sonho.',
    rounds: ['pesadelo', 'sonho'],
    trophies: 500,
    mods: { theme: 'biblioteca' },
  },
  {
    id: 5,
    name: 'Castelo das Nuvens',
    rule: 'Sono acelerado: a energia enche 25% mais rápido.',
    rounds: ['sonho', 'pesadelo'],
    trophies: 900,
    mods: { energyMul: 1.25, theme: 'castelo' },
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
