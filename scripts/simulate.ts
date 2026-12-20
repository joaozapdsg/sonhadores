// Roda partidas bot × bot sem tela para checar se tudo termina e ver
// estatísticas grosseiras de balanceamento. Uso: npm run sim [jogos]
import { ARENAS } from '../src/data/arenas';
import { STARTER_DECKS } from '../src/data/decks';
import { Bot, DIFFICULTIES } from '../src/sim/bot';
import { Match } from '../src/sim/match';

const STEP = 1 / 30;
const GAMES = Number(process.argv[2] ?? 50);

for (const arena of ARENAS) {
  const tally = { player: 0, enemy: 0, draw: 0 };
  let kos = 0;
  let rounds = 0;
  let totalTime = 0;
  let margin = 0;
  for (let g = 0; g < GAMES; g++) {
    const m = new Match(arena, { player: STARTER_DECKS, enemy: STARTER_DECKS }, g + 1);
    for (;;) {
      const b = m.battle;
      const p = new Bot(b, 'player', DIFFICULTIES.desperto);
      const e = new Bot(b, 'enemy', DIFFICULTIES.desperto);
      let guard = 0;
      while (!b.ended && guard++ < 30 * 200) {
        p.update(STEP);
        e.update(STEP);
        b.step(STEP);
      }
      if (!b.ended) throw new Error(`Arena ${arena.id}, jogo ${g}: rodada não terminou`);
      totalTime += b.time;
      rounds++;
      if (m.closeRound().ko) kos++;
      if (m.finished) break;
      m.nextRound();
    }
    tally[m.winner]++;
    margin += Math.abs(m.total('player') - m.total('enemy'));
  }
  console.log(
    `Arena ${arena.id} (${arena.name}): ${GAMES} jogos | azul ${tally.player} · vermelho ${tally.enemy} · empate ${tally.draw} | ` +
      `rodada média ${(totalTime / rounds).toFixed(0)}s | apagões ${kos}/${rounds} rodadas | diferença média ${(margin / GAMES).toFixed(0)} pts`,
  );
}

// ---------- força de cada carta: decks sorteados, taxa de vitória de quem usou ----------
import { ALL_CARDS } from '../src/data/cards';
import type { CardDef } from '../src/sim/types';

function rnd(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randomDecks(r: () => number) {
  const shuffle = <T,>(xs: T[]) => xs.map((x) => [r(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const lucid = shuffle(ALL_CARDS.filter((c) => c.layer === 'lucida'));
  const lucidSonho = lucid.slice(0, Math.floor(r() * 3));
  const lucidPes = lucid.slice(lucidSonho.length, lucidSonho.length + Math.floor(r() * (3 - lucidSonho.length + 1)));
  const build = (layer: 'sonho' | 'pesadelo', extra: CardDef[]) => [...extra, ...shuffle(ALL_CARDS.filter((c) => c.layer === layer))].slice(0, 6);
  return { sonho: build('sonho', lucidSonho), pesadelo: build('pesadelo', lucidPes) };
}

const CARD_GAMES = Number(process.argv[3] ?? 300);
const stat = new Map<string, { n: number; w: number }>();
const arena2 = ARENAS[ARENAS.length - 1];
let ko2 = 0;
let r2 = 0;
for (let g = 0; g < CARD_GAMES; g++) {
  const r = rnd(1000 + g);
  const decks = { player: randomDecks(r), enemy: randomDecks(r) };
  const m = new Match(arena2, decks, g + 7);
  for (;;) {
    const b = m.battle;
    const p = new Bot(b, 'player', DIFFICULTIES.desperto);
    const e = new Bot(b, 'enemy', DIFFICULTIES.desperto);
    let guard = 0;
    while (!b.ended && guard++ < 30 * 200) {
      p.update(STEP);
      e.update(STEP);
      b.step(STEP);
    }
    r2++;
    if (m.closeRound().ko) ko2++;
    if (m.finished) break;
    m.nextRound();
  }
  for (const side of ['player', 'enemy'] as const) {
    const ids = new Set([...decks[side].sonho, ...decks[side].pesadelo].map((c) => c.id));
    for (const id of ids) {
      const s = stat.get(id) ?? { n: 0, w: 0 };
      s.n++;
      if (m.winner === side) s.w++;
      else if (m.winner === 'draw') s.w += 0.5;
      stat.set(id, s);
    }
  }
}
console.log(`\nForça das cartas (${CARD_GAMES} jogos com decks sorteados, apagões ${ko2}/${r2} rodadas):`);
for (const [id, s] of [...stat.entries()].sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)) console.log(`  ${id.padEnd(12)} ${((s.w / s.n) * 100).toFixed(0)}%  (${s.n} decks)`);
