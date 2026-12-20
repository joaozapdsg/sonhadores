import { Battle } from './battle';
import type { ArenaDef, CardDef, Layer, Side, Winner } from './types';

export interface Decks {
  sonho: CardDef[];
  pesadelo: CardDef[];
}

export interface RoundResult {
  layer: Layer;
  score: Record<Side, number>;
  /** quem apagou a Lamparina do outro nesta rodada */
  ko: Side | null;
}

/** Partida: uma rodada por camada da arena (Sonho, depois Pesadelo), pontos somados. */
export class Match {
  readonly results: RoundResult[] = [];
  round = 0;
  battle: Battle;

  constructor(
    readonly arena: ArenaDef,
    private readonly decks: Record<Side, Decks>,
    private readonly seed = Date.now(),
  ) {
    this.battle = this.makeBattle(0);
  }

  get layer(): Layer {
    return this.arena.rounds[this.round];
  }

  get isLastRound(): boolean {
    return this.round >= this.arena.rounds.length - 1;
  }

  get finished(): boolean {
    return this.results.length >= this.arena.rounds.length;
  }

  total(side: Side): number {
    return this.results.reduce((s, r) => s + r.score[side], 0);
  }

  get winner(): Winner {
    const p = this.total('player');
    const e = this.total('enemy');
    return p > e ? 'player' : e > p ? 'enemy' : 'draw';
  }

  /** registra o resultado da rodada atual (chamar quando battle.ended) */
  closeRound(): RoundResult {
    const b = this.battle;
    const ko: Side | null = b.lampOf('enemy').hp <= 0 ? 'player' : b.lampOf('player').hp <= 0 ? 'enemy' : null;
    const r: RoundResult = { layer: this.layer, score: { player: b.score('player'), enemy: b.score('enemy') }, ko };
    this.results.push(r);
    return r;
  }

  nextRound(): Battle {
    this.round++;
    this.battle = this.makeBattle(this.round);
    return this.battle;
  }

  private makeBattle(i: number): Battle {
    const layer = this.arena.rounds[i];
    return new Battle(layer, this.decks.player[layer], this.decks.enemy[layer], this.seed + i * 101, this.arena.mods);
  }
}
