// Economia e progressão (GDD seção 6): XP, travesseiros, Gemas, Poeira, missões,
// prêmio diário, loja e melhoria de cartas.
import { ALL_CARDS, CARDS, cardUnlocked, eventActive } from '../data/cards';
import { ARENAS } from '../data/arenas';
import type { Decks } from '../sim/match';
import type { CardDef, Rarity } from '../sim/types';
import { NO_LOSS_UNTIL_ARENA, TROPHY_LOSS, TROPHY_WIN, today, type PillowKind, type SaveData } from './save';

// ---------------- nível da conta ----------------

export const xpToNext = (level: number) => 60 + (level - 1) * 40;

// ---------------- travesseiros ----------------

export interface PillowDef {
  kind: PillowKind;
  name: string;
  hours: number;
  dust: [number, number];
  copies: number;
  guarantee?: Rarity;
  gems?: [number, number];
  color: number;
}

export const PILLOWS: Record<PillowKind, PillowDef> = {
  fronha: { kind: 'fronha', name: 'Pacote Cochilo', hours: 3, dust: [40, 70], copies: 4, color: 0xd9ccf5 },
  fofo: { kind: 'fofo', name: 'Pacote Soneca', hours: 8, dust: [100, 150], copies: 8, guarantee: 'rara', color: 0x8fc0ff },
  plumas: { kind: 'plumas', name: 'Pacote Sono Profundo', hours: 12, dust: [200, 280], copies: 14, guarantee: 'epica', gems: [2, 6], color: 0xc58bff },
  estrelado: { kind: 'estrelado', name: 'Pacote Sonho Estrelado', hours: 24, dust: [450, 600], copies: 24, guarantee: 'epica', gems: [8, 15], color: 0xffd24a },
};

/** custo em gemas para abrir agora: 1 gema a cada 10 min restantes (mín. 5) */
export function gemsToOpen(msLeft: number): number {
  return Math.max(5, Math.ceil(msLeft / 600000));
}

export interface Reward {
  dust: number;
  gems: number;
  cards: { id: string; copies: number; shiny?: boolean }[];
}

const rnd = (a: number, b: number) => Math.round(a + Math.random() * (b - a));

/** cartas que podem cair para quem tem estes troféus (as de evento só durante o evento) */
export function dropPool(trophies: number): CardDef[] {
  return ALL_CARDS.filter((c) => (c.event ? eventActive(c.event) : cardUnlocked(c, trophies, ARENAS)));
}

const PACK_KINDS: Record<PillowKind, number> = { fronha: 2, fofo: 3, plumas: 4, estrelado: 5 };

export function rollPillow(kind: PillowKind, trophies = 0): Reward {
  const def = PILLOWS[kind];
  const pool = dropPool(trophies);
  const byRarity = (r: Rarity) => pool.filter((c) => c.rarity === r);
  const picks = new Map<string, number>();
  let left = def.copies;
  if (def.guarantee) {
    const g = byRarity(def.guarantee);
    const c = g[Math.floor(Math.random() * g.length)];
    const n = def.guarantee === 'epica' ? 1 : 2;
    picks.set(c.id, n);
    left -= n;
  }
  // cartas diferentes por pacote (mais variedade = mais cartas para virar), pesando comuns
  const weighted = pool.flatMap((c) => Array(c.rarity === 'comum' ? 6 : c.rarity === 'rara' ? 3 : 1).fill(c) as CardDef[]);
  const kinds = Math.min(PACK_KINDS[kind], left);
  for (let i = 0; i < kinds && left > 0; i++) {
    let c = weighted[Math.floor(Math.random() * weighted.length)];
    // evita repetir carta quando ainda há outras
    for (let tries = 0; tries < 6 && picks.has(c.id); tries++) c = weighted[Math.floor(Math.random() * weighted.length)];
    const n = i === kinds - 1 ? left : Math.max(1, Math.floor(left / (kinds - i)) + rnd(-1, 1));
    picks.set(c.id, (picks.get(c.id) ?? 0) + Math.min(n, left));
    left -= Math.min(n, left);
  }
  const cards: Reward['cards'] = [...picks].map(([id, copies]) => ({ id, copies }));
  // Brilhante: raríssima, mais provável nos travesseiros melhores
  if (Math.random() < SHINY_CHANCE[kind]) cards[0].shiny = true;
  return {
    dust: rnd(def.dust[0], def.dust[1]),
    gems: def.gems ? rnd(def.gems[0], def.gems[1]) : 0,
    cards,
  };
}

/** chance de vir uma carta Brilhante em cada travesseiro */
export const SHINY_CHANCE: Record<PillowKind, number> = { fronha: 1 / 120, fofo: 1 / 70, plumas: 1 / 40, estrelado: 1 / 18 };

export function applyReward(s: SaveData, r: Reward): void {
  s.dust += r.dust;
  s.gems += r.gems;
  for (const c of r.cards) {
    s.cards[c.id].copies += c.copies;
    if (c.shiny) s.cards[c.id].shiny = true;
  }
}

/** guarda um travesseiro no primeiro espaço vazio; false se estiver tudo cheio */
export function addPillow(s: SaveData, kind: PillowKind): boolean {
  const i = s.pillows.findIndex((p) => p === null);
  if (i < 0) return false;
  s.pillows[i] = { kind, readyAt: null };
  return true;
}

export const anyUnlocking = (s: SaveData) => s.pillows.some((p) => p && p.readyAt !== null && p.readyAt > Date.now());

// ---------------- Travesseiro do Bom Dia ----------------

export const BOM_DIA: { label: string; reward: Reward | { pillow: PillowKind } }[] = [
  { label: '100 Poeira', reward: { dust: 100, gems: 0, cards: [] } },
  { label: 'Cochilo', reward: { pillow: 'fronha' } },
  { label: '10 Gemas', reward: { dust: 0, gems: 10, cards: [] } },
  { label: '200 Poeira', reward: { dust: 200, gems: 0, cards: [] } },
  { label: 'Soneca', reward: { pillow: 'fofo' } },
  { label: '20 Gemas', reward: { dust: 0, gems: 20, cards: [] } },
  { label: 'Profundo', reward: { pillow: 'plumas' } },
];

export const bomDiaAvailable = (s: SaveData) => s.bomDia.last !== today();

// ---------------- missões diárias ----------------

export interface Mission {
  id: string;
  text: string;
  goal: number;
  stat: 'battles' | 'wins' | 'kos' | 'lucid' | 'lampDamage';
  reward: { dust?: number; gems?: number };
}

const MISSION_POOL: Mission[] = [
  { id: 'jogar3', text: 'Jogue 3 partidas', goal: 3, stat: 'battles', reward: { dust: 60 } },
  { id: 'vencer2', text: 'Vença 2 partidas', goal: 2, stat: 'wins', reward: { gems: 10 } },
  { id: 'apagao1', text: 'Dê 1 Apagão (apague uma Lamparina)', goal: 1, stat: 'kos', reward: { gems: 8 } },
  { id: 'lucida5', text: 'Jogue 5 cartas Lúcidas', goal: 5, stat: 'lucid', reward: { dust: 80 } },
  { id: 'dano4000', text: 'Cause 4000 de dano em Lamparinas', goal: 4000, stat: 'lampDamage', reward: { dust: 100 } },
  { id: 'vencer1', text: 'Vença 1 partida', goal: 1, stat: 'wins', reward: { dust: 40 } },
];

/** 3 missões do dia, escolhidas pela data (iguais para todo mundo) */
export function todaysMissions(): Mission[] {
  const d = today();
  let h = 0;
  for (const ch of d) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pool = [...MISSION_POOL];
  const out: Mission[] = [];
  while (out.length < 3) {
    h = (h * 1103515245 + 12345) >>> 0;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out;
}

// ---------------- loja ----------------

export interface Offer {
  id: string;
  cardId: string;
  copies: number;
  gems: number;
}

export function todaysOffers(): Offer[] {
  const d = today();
  let h = 7;
  for (const ch of d) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  const cards = ALL_CARDS.filter((c) => !c.unlock && (!c.event || eventActive(c.event)));
  const out: Offer[] = [];
  for (let i = 0; i < 3; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    const c = cards.splice(h % cards.length, 1)[0];
    const copies = c.rarity === 'comum' ? 10 : c.rarity === 'rara' ? 4 : 1;
    const gems = c.rarity === 'comum' ? 20 : c.rarity === 'rara' ? 30 : 60;
    out.push({ id: `${d}-${c.id}`, cardId: c.id, copies, gems });
  }
  return out;
}

export const PILLOW_PRICES: Partial<Record<PillowKind, number>> = { fofo: 60, plumas: 160, estrelado: 400 };
export const DUST_PACKS = [
  { dust: 500, gems: 25 },
  { dust: 2000, gems: 90 },
];
export const GEM_PACKS = [
  { gems: 80, price: 'R$ 4,90' },
  { gems: 500, price: 'R$ 24,90' },
  { gems: 1200, price: 'R$ 49,90' },
  { gems: 2500, price: 'R$ 99,90' },
];

// ---------------- melhoria de cartas ----------------

export const MAX_LEVEL = 6;
const COPIES_NEEDED = [0, 2, 8, 22, 45, 90];
const DUST_NEEDED = [0, 100, 300, 900, 2200, 5000];

export function upgradeCost(level: number): { copies: number; dust: number } | null {
  if (level >= MAX_LEVEL) return null;
  return { copies: COPIES_NEEDED[level], dust: DUST_NEEDED[level] };
}

/** +8% de vida e dano por nível (GDD 6.2) */
export function leveled(card: CardDef, level: number): CardDef {
  if (level <= 1) return { ...card, level: 1 };
  const k = Math.pow(1.08, level - 1);
  const up = (n: number) => Math.round(n * k);
  return {
    ...card,
    level,
    troop: card.troop ? { ...card.troop, hp: up(card.troop.hp), damage: up(card.troop.damage) } : undefined,
    spell: card.spell ? { ...card.spell, damage: up(card.spell.damage) } : undefined,
    layerMods: card.layerMods
      ? Object.fromEntries(
          Object.entries(card.layerMods).map(([k2, m]) => [k2, m?.troop?.damage ? { ...m, troop: { ...m.troop, damage: up(m.troop.damage) } } : m]),
        )
      : undefined,
  };
}

export function playerDecks(s: SaveData): Decks {
  const n = nightFor(s);
  const mk = (ids: string[]) => ids.map((id) => nightBuff({ ...leveled(CARDS[id], s.cards[id]?.level ?? 1), shiny: !!s.cards[id]?.shiny }, n));
  return { sonho: mk(s.decks.sonho), pesadelo: mk(s.decks.pesadelo) };
}

/** o bot acompanha o jogador: nível médio das cartas ajustado pelos troféus */
export function botDecks(s: SaveData, base: Decks, arenaId = 1): Decks {
  const lvl = 1 + Math.floor(s.trophies / 300);
  // nas arenas novas o bot também usa as cartas novas (troca 2 de cada deck)
  const fresh = ALL_CARDS.filter((c) => (c.unlock && c.unlock <= arenaId) || (c.event && eventActive(c.event)));
  const mix = (cards: CardDef[], layer: 'sonho' | 'pesadelo') => {
    const extra = fresh.filter((c) => c.layer === layer).sort(() => Math.random() - 0.5).slice(0, 2);
    const keep = cards.filter((c) => c.layer === 'lucida' || !extra.length).slice(0, 6 - extra.length);
    const filler = cards.filter((c) => !keep.includes(c));
    return [...keep, ...extra, ...filler].slice(0, 6);
  };
  const mk = (cards: CardDef[]) => cards.map((c) => leveled(c, Math.min(MAX_LEVEL, lvl)));
  return arenaId >= 3 || fresh.length ? { sonho: mk(mix(base.sonho, 'sonho')), pesadelo: mk(mix(base.pesadelo, 'pesadelo')) } : { sonho: mk(base.sonho), pesadelo: mk(base.pesadelo) };
}

/** valida os decks: 6 cartas cada, camada certa, Lúcida em um deck só */
export function deckProblem(s: SaveData): string | null {
  for (const layer of ['sonho', 'pesadelo'] as const) {
    const ids = s.decks[layer];
    if (ids.length !== 6) return `O deck do ${layer === 'sonho' ? 'Sonho' : 'Pesadelo'} precisa de 6 cartas`;
    for (const id of ids) {
      const c = CARDS[id];
      if (c.layer !== 'lucida' && c.layer !== layer) return `${c.name} não pode ir no deck do ${layer === 'sonho' ? 'Sonho' : 'Pesadelo'}`;
    }
  }
  const dup = s.decks.sonho.find((id) => s.decks.pesadelo.includes(id));
  if (dup) return `${CARDS[dup].name} está nos dois decks`;
  return null;
}

// ---------------- fim de partida ----------------

export interface MatchReport {
  arenaId: number;
  winner: 'player' | 'enemy' | 'draw';
  kos: number;
  lucidPlayed: number;
  lampDamage: number;
}

export interface MatchRewards {
  trophyDelta: number;
  xp: number;
  dust: number;
  levelUp: boolean;
  /** níveis alcançados nesta partida (para a cerimônia) */
  levels: number[];
  pillow: PillowKind | null;
  pillowLost: boolean;
}

export function applyMatch(s: SaveData, r: MatchReport): MatchRewards {
  const out: MatchRewards = { trophyDelta: 0, xp: 0, dust: 0, levelUp: false, levels: [], pillow: null, pillowLost: false };
  const night = nightFor(s);
  if (r.winner === 'player') {
    out.trophyDelta = TROPHY_WIN;
    s.wins++;
    out.xp = 20;
    // vitória dá travesseiro (mais raro de vez em quando)
    const roll = Math.random();
    const kind: PillowKind = roll < 0.05 ? 'estrelado' : roll < 0.2 ? 'plumas' : roll < 0.5 ? 'fofo' : 'fronha';
    if (addPillow(s, kind)) out.pillow = kind;
    else out.pillowLost = true;
  } else if (r.winner === 'enemy') {
    out.trophyDelta = r.arenaId <= NO_LOSS_UNTIL_ARENA ? 0 : -Math.min(TROPHY_LOSS, s.trophies);
    s.losses++;
    out.xp = 8;
  } else {
    s.draws++;
    out.xp = 12;
  }
  // Poeira por partida (a Noite dos Carneirinhos triplica; a Noite Calma dobra o XP)
  out.dust = r.winner === 'player' ? 40 : 15;
  if (night.id === 'carneirinhos') out.dust *= 3;
  if (night.id === 'calma' || night.id === 'natal') out.xp *= 2;
  if (night.id === 'natal') out.dust *= 2;
  s.dust += out.dust;
  s.trophies += out.trophyDelta;
  s.bestTrophies = Math.max(s.bestTrophies, s.trophies);
  s.xp += out.xp;
  while (s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level++;
    out.levels.push(s.level);
    out.levelUp = true;
  }
  if (s.daily.date !== today()) s.daily = { date: today(), battles: 0, wins: 0, kos: 0, lucid: 0, lampDamage: 0, claimed: [] };
  s.daily.battles++;
  if (r.winner === 'player') s.daily.wins++;
  s.daily.kos += r.kos;
  s.kosTotal = (s.kosTotal ?? 0) + r.kos;
  s.daily.lucid += r.lucidPlayed;
  s.daily.lampDamage += r.lampDamage;
  return out;
}

// ---------------- Noite do dia: um bônus diferente a cada dia ----------------

export interface Night {
  id: 'fadas' | 'carneirinhos' | 'estrelada' | 'lua' | 'pesadelo' | 'lucida' | 'calma' | 'natal' | 'nenhuma';
  name: string;
  desc: string;
}
export const NIGHTS: Night[] = [
  { id: 'fadas', name: 'Noite das Fadas', desc: 'Suas tropas voadoras com +15% de vida e dano' },
  { id: 'carneirinhos', name: 'Noite dos Carneirinhos', desc: 'Poeira em triplo nas partidas' },
  { id: 'estrelada', name: 'Noite Estrelada', desc: 'Seus feitiços com +20% de dano' },
  { id: 'lua', name: 'Lua Cheia', desc: 'Pacotes ficam prontos na metade do tempo' },
  { id: 'pesadelo', name: 'Noite do Pesadelo', desc: 'Suas cartas do Pesadelo com +10% de vida e dano' },
  { id: 'lucida', name: 'Noite Lúcida', desc: 'Suas Lúcidas com +15% de vida e dano' },
  { id: 'calma', name: 'Noite Calma', desc: 'XP em dobro nas partidas' },
];
const NOITE_DE_NATAL: Night = { id: 'natal', name: 'Noite de Natal', desc: 'Poeira e XP em dobro nas partidas' };
/** a Noite do dia só vale a partir deste nível do Guardião */
export const NIGHT_LEVEL = 4;
const NO_NIGHT: Night = { id: 'nenhuma', name: '', desc: '' };
/** a noite que vale para este jogador (antes do nível 4, nenhuma) */
export const nightFor = (s: SaveData): Night => (s.level >= NIGHT_LEVEL ? tonight() : NO_NIGHT);
export function tonight(): Night {
  const d = new Date();
  if (d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25)) return NOITE_DE_NATAL;
  const day = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
  return NIGHTS[((day % 7) + 7) % 7];
}
function nightBuff(card: CardDef, n: Night): CardDef {
  const k =
    n.id === 'fadas' && card.troop?.flying ? 1.15 : n.id === 'pesadelo' && card.layer === 'pesadelo' ? 1.1 : n.id === 'lucida' && card.layer === 'lucida' ? 1.15 : n.id === 'estrelada' && card.spell ? 1.2 : 1;
  if (k === 1) return card;
  return {
    ...card,
    troop: card.troop ? { ...card.troop, hp: Math.round(card.troop.hp * k), damage: Math.round(card.troop.damage * k) } : undefined,
    spell: card.spell ? { ...card.spell, damage: Math.round(card.spell.damage * k) } : undefined,
  };
}
/** horas de um travesseiro hoje (Lua Cheia corta pela metade) */
export const pillowHours = (kind: PillowKind) => PILLOWS[kind].hours * (tonight().id === 'lua' ? 0.5 : 1);

// ---------------- Expedições: cartas viajam pelos sonhos e voltam com prêmios ----------------

export const EXP_HOURS = [1, 4, 8];
export function expeditionReward(s: SaveData, cardId: string, hours: number): Reward {
  const lv = s.cards[cardId]?.level ?? 1;
  const dust = Math.round(hours * 22 * (1 + 0.1 * (lv - 1)) * (0.85 + Math.random() * 0.3));
  // poucas cópias: a expedição é direcionada (você escolhe a carta), então não pode ser a fonte principal
  const copies = Math.max(1, Math.round(hours / 3)) + rnd(0, 1);
  const gems = hours >= 8 ? rnd(2, 5) : hours >= 4 && Math.random() < 0.35 ? rnd(1, 2) : 0;
  const shiny = !s.cards[cardId]?.shiny && Math.random() < hours / 160;
  return { dust, gems, cards: [{ id: cardId, copies, shiny }] };
}

// ---------------- Chefão: o Rei Pesadelo ----------------

export const BOSS_TIERS = [
  { dmg: 2500, label: '100 Poeira', reward: { dust: 100, gems: 0, cards: [] } as Reward },
  { dmg: 5500, label: 'Pacote Sono Profundo', pillow: 'plumas' as PillowKind },
  { dmg: Infinity, label: 'Pacote Sonho Estrelado + 20 Gemas', pillow: 'estrelado' as PillowKind, gems: 20 },
];
