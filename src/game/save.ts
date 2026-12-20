// Progresso salvo no navegador (GDD 10: Alpha usa localStorage).
import { ALL_CARDS } from '../data/cards';
import { DEFAULT_LOOK, type Look } from '../pixel/guardian';

const KEY = 'sonhadores.save.v2';
const OLD_KEY = 'sonhadores.save.v1';

export type PillowKind = 'fronha' | 'fofo' | 'plumas' | 'estrelado';

export interface PillowSlot {
  kind: PillowKind;
  /** momento (ms) em que termina de abrir; null = ainda não começou */
  readyAt: number | null;
}

export interface CardProgress {
  level: number;
  copies: number;
  /** tem a versão Brilhante */
  shiny?: boolean;
}

export interface DailyStats {
  date: string;
  battles: number;
  wins: number;
  kos: number;
  lucid: number;
  lampDamage: number;
  claimed: string[];
}

export interface SaveData {
  name: string;
  level: number;
  xp: number;
  trophies: number;
  bestTrophies: number;
  wins: number;
  losses: number;
  draws: number;
  gems: number;
  dust: number;
  cards: Record<string, CardProgress>;
  decks: { sonho: string[]; pesadelo: string[] };
  pillows: (PillowSlot | null)[];
  bomDia: { last: string; streak: number };
  daily: DailyStats;
  seenIntro: boolean;
  /** visual do Guardião */
  look: Look;
  /** já passou pela criação de perfil */
  profileDone: boolean;
  /** já fez a primeira batalha guiada */
  tutorialDone: boolean;
  /** cartas em expedição (3 vagas) */
  expeditions: ({ cardId: string; endsAt: number; hours: number } | null)[];
  /** Chefão: melhor dano do dia (uma tentativa com prêmio por dia) */
  boss: { date: string; best: number; claimed: boolean };
  /** último presente pego na árvore de Natal */
  natalGift: string;
  /** time escolhido no começo da jornada */
  team?: 'sonho' | 'pesadelo';
  /** insígnias conquistadas (ids, na ordem em que vieram) */
  badges: string[];
  /** Apagões causados no total (para insígnias) */
  kosTotal: number;
  /** vezes que derrotou o Rei Pesadelo */
  bossKills: number;
  /** quando dá para pescar de novo (ms) */
  fishAt: number;
  /** peixes pescados (para insígnia) */
  fishCount: number;
  /** árvores cortadas: índice → quando foi cortada (ms) */
  trees: Record<string, number>;
  /** cortes de hoje (tem limite diário) */
  chops: { date: string; n: number };
  /** já fez o tour guiado pela Ilha */
  tourDone: boolean;
  /** dicas de recurso novo já mostradas (pesca, expedições…) */
  tipsSeen: string[];
}

export const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function freshDaily(): DailyStats {
  return { date: today(), battles: 0, wins: 0, kos: 0, lucid: 0, lampDamage: 0, claimed: [] };
}

function defaults(): SaveData {
  const cards: Record<string, CardProgress> = {};
  for (const c of ALL_CARDS) cards[c.id] = { level: 1, copies: 0 };
  return {
    name: 'Guardião',
    level: 1,
    xp: 0,
    trophies: 0,
    bestTrophies: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    gems: 100,
    dust: 200,
    cards,
    decks: {
      sonho: ['carneirinho', 'cavaleiro', 'fada', 'chuva', 'aviao', 'gato'],
      pesadelo: ['dentes', 'grito', 'monstro', 'aranha', 'sombra', 'sonambulo'],
    },
    pillows: [{ kind: 'fronha', readyAt: null }, null, null, null],
    bomDia: { last: '', streak: 0 },
    daily: freshDaily(),
    seenIntro: false,
    look: { ...DEFAULT_LOOK },
    profileDone: false,
    tutorialDone: false,
    expeditions: [null, null, null],
    boss: { date: '', best: 0, claimed: false },
    natalGift: '',
    badges: [],
    kosTotal: 0,
    bossKills: 0,
    fishAt: 0,
    fishCount: 0,
    trees: {},
    chops: { date: '', n: 0 },
    tourDone: false,
    tipsSeen: [],
  };
}

export function loadSave(): SaveData {
  const base = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = { ...base, ...JSON.parse(raw) } as SaveData;
      // cartas novas adicionadas depois do save
      for (const c of ALL_CARDS) if (!s.cards[c.id]) s.cards[c.id] = { level: 1, copies: 0 };
      if (s.daily.date !== today()) s.daily = freshDaily();
      s.look = { ...DEFAULT_LOOK, ...s.look };
      // cartas que saíram do jogo: o deck volta para o inicial
      const known = new Set(ALL_CARDS.map((c) => c.id));
      for (const l of ['sonho', 'pesadelo'] as const) if (!s.decks[l] || s.decks[l].some((id) => !known.has(id))) s.decks[l] = [...base.decks[l]];
      return s;
    }
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const o = JSON.parse(old);
      return { ...base, trophies: o.trophies ?? 0, bestTrophies: o.trophies ?? 0, wins: o.wins ?? 0, losses: o.losses ?? 0, draws: o.draws ?? 0 };
    }
  } catch {
    // save corrompido: começa do zero
  }
  return base;
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // sem localStorage (modo privado etc.): o jogo segue sem salvar
  }
}

export function resetSave(): void {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* nada */
  }
}

export const TROPHY_WIN = 30;
export const TROPHY_LOSS = 15;
/** Nas arenas 1 e 2 não se perde troféu (GDD 6.1). */
export const NO_LOSS_UNTIL_ARENA = 2;
