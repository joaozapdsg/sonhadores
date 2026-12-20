import { Battle, opponent, resolveCard } from './battle';
import { BOARD_H, BOARD_W, MID } from './constants';
import type { CardDef, Side, Unit } from './types';

export interface Difficulty {
  name: string;
  /** segundos entre decidir e jogar */
  reaction: number;
  /** chance de fazer uma jogada aleatória */
  randomChance: number;
  /** Sono a partir do qual o bot ataca sem ser provocado */
  attackAt: number;
}

export const DIFFICULTIES: Record<string, Difficulty> = {
  sonolento: { name: 'Sonolento', reaction: 1.5, randomChance: 0.25, attackAt: 9.5 },
  desperto: { name: 'Desperto', reaction: 0.8, randomChance: 0.1, attackAt: 8.5 },
  lucido: { name: 'Lúcido', reaction: 0.3, randomChance: 0, attackAt: 7.5 },
};

interface Action {
  handIndex: number;
  x: number;
  y: number;
}

const THINK_EVERY = 0.5;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** IA por regras (GDD seção 7). Funciona para qualquer lado. */
export class Bot {
  private thinkTimer = 0;
  private pending: (Action & { delay: number }) | null = null;

  constructor(
    private readonly b: Battle,
    private readonly side: Side,
    private readonly diff: Difficulty,
    private readonly rand: () => number = Math.random,
  ) {}

  update(dt: number): void {
    if (this.b.ended) return;
    if (this.pending) {
      this.pending.delay -= dt;
      if (this.pending.delay <= 0) {
        const a = this.pending;
        this.pending = null;
        this.b.playCard(this.side, a.handIndex, a.x, a.y);
      }
      return;
    }
    this.thinkTimer -= dt;
    if (this.thinkTimer > 0) return;
    this.thinkTimer = THINK_EVERY;
    const action = this.decide();
    if (action) this.pending = { ...action, delay: this.diff.reaction };
  }

  private get state() {
    return this.b.sides[this.side];
  }

  private decide(): Action | null {
    if (this.rand() < this.diff.randomChance) {
      const a = this.randomAction();
      if (a) return a;
    }
    return this.defend() ?? this.attack();
  }

  private affordable(): { card: CardDef; i: number }[] {
    return this.state.hand.map((card, i) => ({ card, i })).filter(({ card }) => card.cost <= this.state.energy && this.b.cardFits(card));
  }

  private ownY(y: number): number {
    return this.side === 'enemy' ? clamp(y, 0.5, MID - 0.5) : clamp(y, MID + 0.5, BOARD_H - 0.5);
  }

  private inOwnHalf(u: Unit): boolean {
    return this.side === 'enemy' ? u.y < MID + 1.5 : u.y > MID - 1.5;
  }

  private defend(): Action | null {
    const threats = this.b.units.filter((u) => u.side !== this.side && u.deploy <= 0 && !u.hidden && this.inOwnHalf(u));
    if (threats.length === 0) return null;
    const myLamp = this.b.lampOf(this.side);
    const d = (u: Unit) => Math.hypot(u.x - myLamp.x, u.y - myLamp.y);
    const lead = threats.reduce((a, u) => (d(u) < d(a) ? u : a));
    const cluster = threats.filter((u) => Math.hypot(u.x - lead.x, u.y - lead.y) <= 2.5);
    const options = this.affordable();

    if (cluster.length >= 3 || (lead.troop.hp >= 1000 && cluster.length >= 1)) {
      const spell = options.find((o) => o.card.spell);
      if (spell) {
        const cx = cluster.reduce((s, u) => s + u.x, 0) / cluster.length;
        const cy = cluster.reduce((s, u) => s + u.y, 0) / cluster.length;
        return { handIndex: spell.i, x: cx, y: cy };
      }
    }

    const troops = options
      .map((o) => ({ ...o, t: resolveCard(o.card, this.b.layer).troop }))
      .filter((o) => o.t && !o.t.lampOnly && (!lead.flying || o.t.targetsAir))
      .sort((a, b) => b.card.cost - a.card.cost);
    if (troops.length === 0) return null;
    const back = this.side === 'enemy' ? -2.5 : 2.5;
    // defende ao lado do atacante (não em cima dele), puxando para fora do meio
    const side = lead.x < BOARD_W / 2 ? 1 : -1;
    return { handIndex: troops[0].i, x: clamp(lead.x + side * (1 + this.rand()), 0.5, BOARD_W - 0.5), y: this.ownY(lead.y + back) };
  }

  private attack(): Action | null {
    // no escuro do Pesadelo as Lamparinas não atiram: hora de atacar
    const dark = this.b.darkPhase !== 'none';
    if (this.state.energy < this.diff.attackAt - (dark ? 3 : 0)) return null;
    if (this.b.lampOf(opponent(this.side)).hp <= 0) return null;
    const troops = this.affordable()
      .map((o) => ({ ...o, t: resolveCard(o.card, this.b.layer).troop }))
      .filter((o) => o.t && o.t.speed > 0)
      .sort((a, b) => b.t!.hp * b.t!.count - a.t!.hp * a.t!.count);
    if (troops.length === 0) return null;
    const front = this.side === 'enemy' ? MID - 1 : MID + 1;
    return { handIndex: troops[0].i, x: 1.5 + this.rand() * (BOARD_W - 3), y: front };
  }

  private randomAction(): Action | null {
    for (let tries = 0; tries < 10; tries++) {
      const handIndex = Math.floor(this.rand() * this.state.hand.length);
      const x = 0.5 + this.rand() * (BOARD_W - 1);
      const y = this.ownY(this.rand() * BOARD_H);
      if (!this.b.canPlay(this.side, handIndex, x, y)) return { handIndex, x, y };
    }
    return null;
  }
}
