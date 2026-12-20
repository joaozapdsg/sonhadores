import { ALL_CARDS } from '../data/cards';
import { MAX_LEVEL, NIGHT_LEVEL, addPillow, dropPool, xpToNext, type Reward } from './economy';
import { today } from './save';
import type { PillowKind, SaveData } from './save';

// Progressão do Guardião: títulos por faixa de nível, o que cada nível dá e as insígnias.

// ---------------- títulos ----------------
export interface Rank {
  min: number;
  name: string;
  /** cor da moldura do avatar */
  color: string;
}
export const RANKS: Rank[] = [
  { min: 1, name: 'Sonolento', color: '#9a8ad0' },
  { min: 5, name: 'Cochilador', color: '#6fb2ff' },
  { min: 10, name: 'Sonhador', color: '#7dffb0' },
  { min: 15, name: 'Guardião Lúcido', color: '#c06cff' },
  { min: 20, name: 'Mestre dos Sonhos', color: '#ffd04a' },
];
export const rankOf = (level: number): Rank => [...RANKS].reverse().find((r) => level >= r.min)!;
export const rankIndex = (level: number): number => RANKS.indexOf(rankOf(level));

// ---------------- o que vai liberando com o nível ----------------
export type Feature = 'pesca' | 'expedicoes' | 'noites' | 'chefao';
export const UNLOCKS: { id: Feature; level: number; name: string; desc: string }[] = [
  { id: 'pesca', level: 2, name: 'Pesca e lenha', desc: 'Pesque cartas no lago e corte árvores por XP' },
  { id: 'expedicoes', level: 3, name: 'Expedições', desc: 'Mande cartas viajarem pelos sonhos' },
  { id: 'noites', level: NIGHT_LEVEL, name: 'Noite do dia', desc: 'Todo dia um bônus diferente' },
  { id: 'chefao', level: 5, name: 'Rei Pesadelo', desc: 'O Chefão diário, com prêmios por dano' },
];
export const unlockLevel = (f: Feature) => UNLOCKS.find((u) => u.id === f)!.level;
export const hasFeature = (s: SaveData, f: Feature) => s.level >= unlockLevel(f);

// ---------------- Caminho do Guardião: o prêmio de cada nível ----------------
export interface LevelReward {
  gems: number;
  dust: number;
  pack?: PillowKind;
}
export function levelReward(level: number): LevelReward {
  const pack: PillowKind | undefined = level % 10 === 0 ? 'estrelado' : level % 5 === 0 ? 'plumas' : level % 2 === 0 ? 'fofo' : undefined;
  return { gems: 10 + Math.floor(level / 5) * 5, dust: 40 + level * 10, pack };
}
/** entrega o prêmio de um nível; se a cama estiver cheia, o pacote vira gemas */
export function grantLevel(s: SaveData, level: number): LevelReward & { packLost?: boolean } {
  const r = levelReward(level);
  s.gems += r.gems;
  s.dust += r.dust;
  if (r.pack && !addPillow(s, r.pack)) {
    s.gems += 20;
    return { ...r, packLost: true };
  }
  return r;
}

// ---------------- insígnias ----------------
export type BadgeTier = 'bronze' | 'prata' | 'ouro' | 'sonho';
export type BadgeIcon = 'estrela' | 'trofeu' | 'lua' | 'gema' | 'espada' | 'caveira' | 'sol' | 'coroa' | 'nuvem' | 'olho' | 'chama' | 'coracao';
export interface Badge {
  id: string;
  name: string;
  desc: string;
  tier: BadgeTier;
  icon: BadgeIcon;
  check: (s: SaveData) => boolean;
}

const shinies = (s: SaveData) => Object.values(s.cards).filter((c) => c.shiny).length;
const maxCardLevel = (s: SaveData) => Math.max(...Object.values(s.cards).map((c) => c.level));

export const BADGES: Badge[] = [
  { id: 'lado', name: 'Lado Escolhido', desc: 'Escolher entre Sonho e Pesadelo', tier: 'bronze', icon: 'coracao', check: (s) => !!s.team },
  { id: 'vitoria1', name: 'Primeiro Sonho', desc: 'Vencer uma partida', tier: 'bronze', icon: 'estrela', check: (s) => s.wins >= 1 },
  { id: 'vitoria10', name: 'Sonhador Dedicado', desc: 'Vencer 10 partidas', tier: 'prata', icon: 'estrela', check: (s) => s.wins >= 10 },
  { id: 'vitoria50', name: 'Lenda da Cama', desc: 'Vencer 50 partidas', tier: 'ouro', icon: 'coroa', check: (s) => s.wins >= 50 },
  { id: 'apagao', name: 'Apaga a Luz', desc: 'Apagar 10 Lamparinas', tier: 'prata', icon: 'chama', check: (s) => s.kosTotal >= 10 },
  { id: 'sotao', name: 'Explorador do Sótão', desc: 'Chegar à Arena 3', tier: 'prata', icon: 'trofeu', check: (s) => s.bestTrophies >= 250 },
  { id: 'nuvens', name: 'Rei das Nuvens', desc: 'Chegar à Arena 5', tier: 'ouro', icon: 'nuvem', check: (s) => s.bestTrophies >= 900 },
  { id: 'brilho1', name: 'Olho Brilhante', desc: 'Ganhar uma carta Brilhante', tier: 'prata', icon: 'gema', check: (s) => shinies(s) >= 1 },
  { id: 'brilho5', name: 'Caçador de Brilhos', desc: 'Ter 5 cartas Brilhantes', tier: 'sonho', icon: 'gema', check: (s) => shinies(s) >= 5 },
  { id: 'ouro', name: 'Toque de Ouro', desc: 'Levar uma carta ao nível 4', tier: 'prata', icon: 'sol', check: (s) => maxCardLevel(s) >= 4 },
  { id: 'maximo', name: 'Acima das Nuvens', desc: 'Levar uma carta ao nível máximo', tier: 'ouro', icon: 'nuvem', check: (s) => maxCardLevel(s) >= MAX_LEVEL },
  { id: 'colecao', name: 'Coleção Completa', desc: 'Ter todas as cartas no nível 2+', tier: 'sonho', icon: 'coroa', check: (s) => ALL_CARDS.every((c) => (s.cards[c.id]?.level ?? 1) >= 2) },
  { id: 'chefao', name: 'Caçador de Pesadelos', desc: 'Derrotar o Rei Pesadelo', tier: 'ouro', icon: 'caveira', check: (s) => s.bossKills >= 1 },
  { id: 'madrugador', name: 'Madrugador', desc: 'Pegar o Bom Dia 7 dias seguidos', tier: 'prata', icon: 'lua', check: (s) => s.bomDia.streak >= 7 },
  { id: 'veterano', name: 'Guardião Veterano', desc: 'Chegar ao nível 10', tier: 'ouro', icon: 'espada', check: (s) => s.level >= 10 },
  { id: 'pescador', name: 'Pescador de Sonhos', desc: 'Pescar 10 vezes no lago', tier: 'prata', icon: 'lua', check: (s) => (s.fishCount ?? 0) >= 10 },
  { id: 'lenhador', name: 'Lenhador', desc: 'Cortar 30 árvores diferentes', tier: 'bronze', icon: 'espada', check: (s) => Object.keys(s.trees ?? {}).length >= 30 },
  { id: 'lucido', name: 'Olhos Abertos', desc: 'Chegar ao nível 15', tier: 'sonho', icon: 'olho', check: (s) => s.level >= 15 },
];

/** marca as insígnias novas e devolve quais foram (para a cerimônia) */
export function checkBadges(s: SaveData): Badge[] {
  s.badges ??= [];
  const got = BADGES.filter((b) => !s.badges.includes(b.id) && b.check(s));
  for (const b of got) s.badges.push(b.id);
  return got;
}

// ---------------- XP fora das partidas ----------------
/** soma XP; devolve os níveis alcançados (já com os prêmios entregues) */
export function addXp(s: SaveData, n: number): number[] {
  const levels: number[] = [];
  s.xp += n;
  while (s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level++;
    levels.push(s.level);
    grantLevel(s, s.level);
  }
  return levels;
}

// ---------------- cortar árvores ----------------
export const CHOP_XP = 4;
export const CHOPS_PER_DAY = 12;
/** a árvore volta a crescer depois de 6 horas */
export const TREE_REGROW_MS = 6 * 3600000;
export const stumpsNow = (s: SaveData): number[] =>
  Object.entries(s.trees ?? {})
    .filter(([, at]) => Date.now() - at < TREE_REGROW_MS)
    .map(([i]) => Number(i));
export function chopsLeft(s: SaveData): number {
  if (!s.chops || s.chops.date !== today()) s.chops = { date: today(), n: 0 };
  return CHOPS_PER_DAY - s.chops.n;
}

// ---------------- pescar ----------------
export const FISH_COOLDOWN_MS = 3600000;
export type Catch = { kind: 'card'; reward: Reward } | { kind: 'dust'; amount: number; what: string } | { kind: 'gems'; amount: number };
/** o que vem no anzol: quase sempre cartas; às vezes uma bota cheia de Poeira ou uma gema */
export function rollCatch(trophies: number): Catch {
  const roll = Math.random();
  if (roll < 0.12) return { kind: 'dust', amount: 50 + Math.floor(Math.random() * 60), what: 'Uma bota velha... cheia de Poeira de Sonho!' };
  if (roll < 0.18) return { kind: 'gems', amount: 4 + Math.floor(Math.random() * 5) };
  const pool = dropPool(trophies);
  const weighted = pool.flatMap((c) => Array(c.rarity === 'comum' ? 8 : c.rarity === 'rara' ? 4 : c.rarity === 'epica' ? 2 : 1).fill(c));
  const pick = () => weighted[Math.floor(Math.random() * weighted.length)];
  const a = pick();
  let b = pick();
  for (let k = 0; k < 6 && b.id === a.id; k++) b = pick();
  const copies = (r: string) => (r === 'comum' ? 2 + Math.floor(Math.random() * 2) : 1);
  const cards: Reward['cards'] = [{ id: a.id, copies: copies(a.rarity) }];
  if (b.id !== a.id && Math.random() < 0.5) cards.push({ id: b.id, copies: copies(b.rarity) });
  if (Math.random() < 1 / 60) cards[cards.length - 1].shiny = true;
  return { kind: 'card', reward: { dust: 0, gems: 0, cards } };
}
