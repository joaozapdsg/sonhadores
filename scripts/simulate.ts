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
