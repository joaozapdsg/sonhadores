// Simulação da economia: um jogador típico por N dias, usando as regras de verdade do jogo.
// Uso: npx tsx scripts/economy.ts [dias] [jogadores]
// Mostra como as cartas evoluem com o tempo, para calibrar prêmios e custos.

import { ALL_CARDS } from '../src/data/cards';
import { BOM_DIA, BOSS_TIERS, PILLOWS, addPillow, applyReward, expeditionReward, rollPillow, upgradeCost, xpToNext, type Reward } from '../src/game/economy';
import { grantLevel, levelReward, rollCatch } from '../src/game/progress';
import type { PillowKind, SaveData } from '../src/game/save';

const DAYS = Number(process.argv[2] ?? 30);
const PLAYERS = Number(process.argv[3] ?? 200);
const MATCHES_PER_DAY = 6;
const WIN_RATE = 0.55;
const PACK_OPENS_PER_DAY = 3; // limitado pelos timers (3h/8h/12h/24h, 1 por vez) e por quantas vezes a pessoa abre o jogo
const FISH_PER_DAY = 3;

function fresh(): SaveData {
  const cards: SaveData['cards'] = {};
  for (const c of ALL_CARDS) cards[c.id] = { level: 1, copies: 0 };
  return {
    level: 1, xp: 0, trophies: 0, bestTrophies: 0, wins: 0, losses: 0, draws: 0, gems: 100, dust: 200, cards,
    decks: { sonho: ['carneirinho', 'cavaleiro', 'fada', 'chuva', 'aviao', 'gato'], pesadelo: ['dentes', 'grito', 'monstro', 'aranha', 'sombra', 'sonambulo'] },
    pillows: [{ kind: 'fronha', readyAt: null }, null, null, null],
  } as unknown as SaveData;
}

function addXp(s: SaveData, n: number): void {
  s.xp += n;
  while (s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level++;
    grantLevel(s, s.level);
  }
}

/** melhora o que der, começando pelas cartas do deck */
function upgradeAll(s: SaveData): void {
  const deck = [...s.decks.sonho, ...s.decks.pesadelo];
  const order = [...deck, ...ALL_CARDS.map((c) => c.id).filter((id) => !deck.includes(id))];
  let again = true;
  while (again) {
    again = false;
    for (const id of order) {
      const p = s.cards[id];
      const cost = upgradeCost(p.level);
      if (cost && p.copies >= cost.copies && s.dust >= cost.dust) {
        p.copies -= cost.copies;
        s.dust -= cost.dust;
        p.level++;
        again = true;
      }
    }
  }
}

interface Snap { deckAvg: number; maxLvl: number; col2: number; dust: number; gems: number; level: number }

function run(): { snaps: Snap[]; firstL4: number; firstL6: number } {
  const s = fresh();
  const snaps: Snap[] = [];
  let firstL4 = -1;
  let firstL6 = -1;
  let trophies = 0;
  for (let day = 1; day <= DAYS; day++) {
    // Bom Dia
    const bd = BOM_DIA[(day - 1) % 7].reward;
    if ('pillow' in bd) addPillow(s, bd.pillow);
    else applyReward(s, bd as Reward);
    // partidas
    for (let m = 0; m < MATCHES_PER_DAY; m++) {
      const win = Math.random() < WIN_RATE;
      if (win) {
        trophies += 30;
        const roll = Math.random();
        const kind: PillowKind = roll < 0.05 ? 'estrelado' : roll < 0.2 ? 'plumas' : roll < 0.5 ? 'fofo' : 'fronha';
        addPillow(s, kind);
        s.dust += 40;
        addXp(s, 20);
      } else {
        trophies = Math.max(0, trophies - 20);
        s.dust += 15;
        addXp(s, 8);
      }
    }
    s.trophies = trophies;
    // pacotes que a pessoa consegue abrir no dia
    for (let k = 0; k < PACK_OPENS_PER_DAY; k++) {
      const i = s.pillows.findIndex((p) => p);
      if (i < 0) break;
      const kind = s.pillows[i]!.kind;
      s.pillows[i] = null;
      applyReward(s, rollPillow(kind, trophies));
    }
    // missões (média dos prêmios do dia)
    s.dust += 70;
    s.gems += 6;
    // pesca, árvores e expedições
    for (let f = 0; f < FISH_PER_DAY; f++) {
      const c = rollCatch(trophies);
      if (c.kind === 'card') applyReward(s, c.reward);
      else if (c.kind === 'dust') s.dust += c.amount;
      else s.gems += c.amount;
    }
    addXp(s, 48);
    const deck = [...s.decks.sonho, ...s.decks.pesadelo];
    for (const h of [8, 4, 1]) applyReward(s, expeditionReward(s, deck[Math.floor(Math.random() * deck.length)], h));
    // Chefão: em média passa da primeira faixa, às vezes da segunda
    applyReward(s, BOSS_TIERS[0].reward!);
    if (Math.random() < 0.4) addPillow(s, 'plumas');
    upgradeAll(s);
    const lv = deck.map((id) => s.cards[id].level);
    const maxLvl = Math.max(...Object.values(s.cards).map((c) => c.level));
    if (firstL4 < 0 && maxLvl >= 4) firstL4 = day;
    if (firstL6 < 0 && maxLvl >= 6) firstL6 = day;
    snaps.push({
      deckAvg: lv.reduce((a, b) => a + b, 0) / lv.length,
      maxLvl,
      col2: ALL_CARDS.filter((c) => s.cards[c.id].level >= 2).length / ALL_CARDS.length,
      dust: s.dust,
      gems: s.gems,
      level: s.level,
    });
  }
  return { snaps, firstL4, firstL6 };
}

const runs = Array.from({ length: PLAYERS }, run);
const avg = (f: (r: (typeof runs)[number]) => number) => runs.reduce((a, r) => a + f(r), 0) / runs.length;
const med = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
console.log(`\nEconomia — ${PLAYERS} jogadores típicos, ${DAYS} dias (${MATCHES_PER_DAY} partidas/dia, ${WIN_RATE * 100}% de vitória)\n`);
console.log('dia | deck médio | maior carta | coleção nv2+ | Poeira | Gemas | nível');
for (const d of [1, 3, 7, 14, 21, 30, 45, 60].filter((d) => d <= DAYS)) {
  const i = d - 1;
  console.log(
    `${String(d).padStart(3)} | ${avg((r) => r.snaps[i].deckAvg).toFixed(2).padStart(10)} | ${avg((r) => r.snaps[i].maxLvl).toFixed(1).padStart(11)} | ${(avg((r) => r.snaps[i].col2) * 100).toFixed(0).padStart(11)}% | ${avg((r) => r.snaps[i].dust).toFixed(0).padStart(6)} | ${avg((r) => r.snaps[i].gems).toFixed(0).padStart(5)} | ${avg((r) => r.snaps[i].level).toFixed(1).padStart(5)}`,
  );
}
const l4 = runs.map((r) => r.firstL4).filter((d) => d > 0);
const l6 = runs.map((r) => r.firstL6).filter((d) => d > 0);
console.log(`\nprimeira carta nível 4 (Ouro): dia ${l4.length ? med(l4) : '—'} (mediana)`);
console.log(`primeira carta nível 6 (máximo): dia ${l6.length ? med(l6) : 'não chegou'}${l6.length ? ` (mediana, ${Math.round((l6.length / runs.length) * 100)}% chegaram)` : ''}`);
void PILLOWS;
void levelReward;
