import type { Decks } from '../sim/match';
import { CARDS } from './cards';

const pick = (ids: string[]) => ids.map((id) => CARDS[id]);

/** decks iniciais (GDD 4.4). Cada Lúcida aparece em um deck só. */
export const STARTER_DECKS: Decks = {
  sonho: pick(['carneirinho', 'cavaleiro', 'fada', 'chuva', 'aviao', 'gato']),
  pesadelo: pick(['dentes', 'grito', 'monstro', 'aranha', 'sombra', 'sonambulo']),
};
