import {
  AGGRO_RANGE,
  BLINK_DISTANCE,
  BOARD_H,
  BOARD_W,
  DEPLOY_TIME,
  DOUBLE_ENERGY_AT,
  ENERGY_MAX,
  ENERGY_REGEN,
  ENERGY_START,
  HAND_SIZE,
  KO_BONUS,
  LAMP_DAMAGE,
  LAMP_HP,
  LAMP_INTERVAL,
  LAMP_RADIUS,
  LAMP_RANGE,
  LAMP_Y,
  MID,
  ROUND_TIME,
  SPELL_LAMP_FACTOR,
  SPELL_TRAVEL,
  DARK_EVERY,
  DARK_FIRST,
  DARK_LEN,
  DARK_WARN,
} from './constants';
import { TOKENS } from '../data/cards';
import type { Ability, ArenaMods, CardDef, Effect, Lamp, Layer, Side, SpellStats, TroopStats, Unit, Winner, Zone } from './types';

export interface SideState {
  energy: number;
  hand: CardDef[];
  queue: CardDef[];
}

export const opponent = (s: Side): Side => (s === 'player' ? 'enemy' : 'player');
/** direção (em y) para onde as tropas deste lado avançam */
export const forward = (s: Side): number => (s === 'player' ? -1 : 1);

type Target = Unit | Lamp;

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Atributos efetivos de uma carta numa camada (Lúcidas mudam conforme a rodada). */
export function resolveCard(card: CardDef, layer: Layer): { troop?: TroopStats; spell?: SpellStats; abilities: Ability[]; modText?: string } {
  const mod = card.layerMods?.[layer];
  return {
    troop: card.troop ? { ...card.troop, ...mod?.troop } : undefined,
    spell: card.spell ? { ...card.spell, ...mod?.spell } : undefined,
    abilities: [...(card.abilities ?? []), ...(mod?.abilities ?? [])],
    modText: mod?.text,
  };
}

/**
 * Uma rodada (um campo só: Sonho ou Pesadelo), sem dependência de renderização.
 * A partida completa (duas rodadas + pontuação) fica em match.ts.
 */
export class Battle {
  time = 0;
  ended = false;
  /** quem tinha mais vida na Lamparina ao fim da rodada (informativo) */
  winner: Winner | null = null;

  units: Unit[] = [];
  lamps: Lamp[] = [];
  effects: Effect[] = [];
  /** teias no chão */
  zones: Zone[] = [];
  sides: Record<Side, SideState>;

  private nextId = 1;
  private rng: () => number;
  /** feitiços voando até o alvo (o efeito acontece quando caem) */
  private flying: { side: Side; card: CardDef; sp: SpellStats; x: number; y: number; t: number }[] = [];

  constructor(
    readonly layer: Layer,
    playerDeck: CardDef[],
    enemyDeck: CardDef[],
    seed = Date.now(),
    readonly mods: ArenaMods = {},
  ) {
    this.rng = mulberry32(seed);
    this.sides = { player: this.makeSide(playerDeck), enemy: this.makeSide(enemyDeck) };
    for (const side of ['player', 'enemy'] as Side[]) {
      this.lamps.push({ kind: 'lamp', side, layer, x: BOARD_W / 2, y: LAMP_Y[side], hp: LAMP_HP, maxHp: LAMP_HP, radius: LAMP_RADIUS, cooldown: 0 });
    }
  }

  // ---------- consultas ----------

  get timeLeft(): number {
    return Math.max(0, ROUND_TIME - this.time);
  }

  /** Escuridão do Pesadelo: 'warn' (piscando), 'dark' (apagado, Lamparinas não atiram) */
  get darkPhase(): 'none' | 'warn' | 'dark' {
    if (this.layer !== 'pesadelo') return 'none';
    const k = this.time - (DARK_FIRST - DARK_WARN);
    if (k < 0) return 'none';
    const c = k % (this.mods.darkEvery ?? DARK_EVERY);
    return c < DARK_WARN ? 'warn' : c < DARK_WARN + DARK_LEN ? 'dark' : 'none';
  }

  get doubleEnergy(): boolean {
    return this.time >= DOUBLE_ENERGY_AT;
  }

  lampOf(side: Side): Lamp {
    return this.lamps.find((l) => l.side === side)!;
  }

  /** pontos da rodada: vida que sobrou + bônus de Apagão */
  score(side: Side): number {
    const own = Math.max(0, Math.ceil(this.lampOf(side).hp));
    const ko = this.lampOf(opponent(side)).hp <= 0 ? KO_BONUS : 0;
    return own + ko;
  }

  cardFits(card: CardDef): boolean {
    return card.layer === 'lucida' || card.layer === this.layer;
  }

  /** Retorna uma mensagem de erro, ou null se a jogada for válida. */
  canPlay(side: Side, handIndex: number, x: number, y: number): string | null {
    const s = this.sides[side];
    const card = s.hand[handIndex];
    if (this.ended) return 'A rodada acabou';
    if (!card) return 'Carta inválida';
    if (!this.cardFits(card)) return this.layer === 'sonho' ? 'Essa carta é do Pesadelo' : 'Essa carta é do Sonho';
    if (s.energy < card.cost) return 'Sono insuficiente';
    if (x < 0.3 || x > BOARD_W - 0.3 || y < 0.3 || y > BOARD_H - 0.3) return 'Fora do campo';
    const r = resolveCard(card, this.layer);
    if (r.troop && !r.abilities.includes('deployAnywhere')) {
      const ok = side === 'player' ? y >= MID + 0.5 : y <= MID - 0.5;
      if (!ok) return 'Solte no seu lado do campo';
    }
    if (r.troop && r.abilities.includes('deployAnywhere') && dist({ x, y }, this.lampOf(opponent(side))) < 3.5) return 'Perto demais da Lamparina';
    return null;
  }

  // ---------- ações ----------

  playCard(side: Side, handIndex: number, x: number, y: number): string | null {
    const err = this.canPlay(side, handIndex, x, y);
    if (err) return err;
    const s = this.sides[side];
    const card = s.hand[handIndex];
    s.energy -= card.cost;
    const next = s.queue.shift();
    s.queue.push(card);
    if (next) s.hand[handIndex] = next;

    const r = resolveCard(card, this.layer);
    if (r.spell) this.throwSpell(side, card, r.spell, x, y);
    else if (r.troop) this.spawn(side, card, r.troop, r.abilities, x, y);
    return null;
  }

  step(dt: number): void {
    if (this.ended) return;
    this.time += dt;

    const regen = ENERGY_REGEN * (this.mods.energyMul ?? 1) * (this.doubleEnergy ? 2 : 1) * dt;
    for (const s of Object.values(this.sides)) s.energy = Math.min(ENERGY_MAX, s.energy + regen);

    this.updateSpells(dt);
    this.updateZones(dt);
    this.updateUnits(dt);
    this.updateLamps(dt);
    // quem quebra em pedaços
    for (const u of this.units) {
      const ds = u.troop.deathSplit;
      if (u.hp > 0 || !ds) continue;
      const tok = TOKENS[ds.cardId];
      if (tok?.troop) {
        this.spawn(u.side, tok, { ...tok.troop, count: ds.count }, [], u.x, u.y, 0.25);
        this.effects.push({ kind: 'pop', layer: this.layer, x: u.x, y: u.y, radius: 0.9, ttl: 0.45, maxTtl: 0.45, color: u.card.color });
      }
    }
    this.units = this.units.filter((u) => u.hp > 0);

    for (const e of this.effects) e.ttl -= dt;
    this.effects = this.effects.filter((e) => e.ttl > 0);

    this.checkEnd();
  }

  // ---------- internos ----------

  private makeSide(deck: CardDef[]): SideState {
    const cards = deck.filter((c) => this.cardFits(c));
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return { energy: ENERGY_START, hand: cards.slice(0, HAND_SIZE), queue: cards.slice(HAND_SIZE) };
  }

  private spawn(side: Side, card: CardDef, t: TroopStats, abilities: Ability[], x: number, y: number, deploy = DEPLOY_TIME): void {
    for (let k = 0; k < t.count; k++) {
      const ang = (Math.PI * 2 * k) / t.count;
      const r = t.count > 1 ? 0.55 + t.count * 0.12 : 0;
      this.units.push({
        kind: 'unit',
        id: this.nextId++,
        side,
        layer: this.layer,
        card,
        troop: t,
        abilities,
        x: clamp(x + Math.cos(ang) * r, 0.3, BOARD_W - 0.3),
        y: clamp(y + Math.sin(ang) * r, 0.3, BOARD_H - 0.3),
        hp: t.hp,
        maxHp: t.hp,
        radius: t.radius,
        flying: t.flying,
        deploy,
        cooldown: 0,
        blinked: false,
        hidden: abilities.includes('stealth'),
        slowT: 0,
        slowMul: 1,
        sleepT: 0,
        age: 0,
        tick: 0,
      });
    }
  }

  private targetable(u: Unit, by: { targetsAir: boolean }): boolean {
    return u.hp > 0 && u.deploy <= 0 && !u.hidden && (!u.flying || by.targetsAir);
  }

  private nearestEnemyUnit(u: Unit, range: number): Unit | null {
    let best: Unit | null = null;
    let bestD = Infinity;
    // provocar: um inimigo com provocação por perto vira o alvo obrigatório
    for (const e of this.units) {
      if (e.side === u.side || !e.troop.taunt || !this.targetable(e, u.troop)) continue;
      const d = dist(u, e) - u.radius - e.radius;
      if (d <= Math.min(e.troop.taunt, range) && d < bestD) {
        best = e;
        bestD = d;
      }
    }
    if (best) return best;
    for (const e of this.units) {
      if (e.side === u.side || !this.targetable(e, u.troop)) continue;
      const d = dist(u, e) - u.radius - e.radius;
      if (d <= range && d < bestD) {
        best = e;
        bestD = d;
      }
    }
    return best;
  }

  private updateUnits(dt: number): void {
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      if (u.deploy > 0) {
        u.deploy -= dt;
        continue;
      }
      const t = u.troop;
      u.age += dt;
      u.cooldown = Math.max(0, u.cooldown - dt);
      if (t.lifetime) u.hp -= (u.maxHp / t.lifetime) * dt;
      if (t.regen) u.hp = Math.min(u.maxHp, u.hp + t.regen * dt);
      if (u.slowT > 0) {
        u.slowT -= dt;
        if (u.slowT <= 0) u.slowMul = 1;
      }
      if (u.sleepT > 0) {
        u.sleepT -= dt;
        continue;
      }

      if (t.spawn) {
        u.tick += dt;
        const tok = TOKENS[t.spawn.cardId];
        if (u.tick >= t.spawn.every && tok?.troop) {
          u.tick -= t.spawn.every;
          this.spawn(u.side, tok, tok.troop, [], u.x, clamp(u.y + forward(u.side) * 0.9, 0.3, BOARD_H - 0.3), 0.35);
          this.effects.push({ kind: 'pop', layer: this.layer, x: u.x, y: u.y + forward(u.side) * 0.9, radius: 0.5, ttl: 0.35, maxTtl: 0.35, color: tok.color });
        }
      }
      if (t.webTrap) {
        u.tick += dt;
        if (u.tick >= t.webTrap.every) {
          u.tick = 0;
          this.zones.push({ side: u.side, x: u.x, y: u.y, radius: t.webTrap.radius, ttl: t.webTrap.dur, maxTtl: t.webTrap.dur, mul: t.webTrap.mul });
        }
      }
      if (t.heal) {
        this.healer(u, dt);
        continue;
      }

      const lamp = this.lampOf(opponent(u.side));
      let target: Target | null = t.lampOnly ? null : this.nearestEnemyUnit(u, t.speed === 0 ? t.range : AGGRO_RANGE);
      if (!target && lamp.hp > 0) target = lamp;
      if (!target) continue;

      const gap = dist(u, target) - u.radius - target.radius;
      if (gap <= t.range) {
        if (u.cooldown <= 0) this.attack(u, target);
      } else if (t.speed > 0) {
        if (target.kind === 'unit' && gap < 2.5) {
          // cerca o alvo: cada tropa pega um lugar diferente em volta dele
          const slot = ((u.id * 2.399) % (Math.PI * 2)) - Math.PI / 2;
          const ring = target.radius + u.radius + t.range * 0.6;
          const ax = target.x + Math.cos(slot) * ring * 0.9;
          const ay = target.y - forward(u.side) * Math.abs(Math.sin(slot)) * ring * 0.6 + Math.sin(slot) * ring * 0.2;
          this.moveToward(u, { x: clamp(ax, 0.3, BOARD_W - 0.3), y: clamp(ay, 0.3, BOARD_H - 0.3) }, t.speed * u.slowMul * dt);
          if (dist(u, target) - u.radius - target.radius <= t.range) {
            if (u.cooldown <= 0) this.attack(u, target);
          }
        } else if (target.kind === 'lamp' && Math.abs(target.y - u.y) > 4) {
          // marcha reta pela coluna onde foi solta; só curva perto da Lamparina
          const drift = clamp(target.x - u.x, -0.25, 0.25);
          this.moveToward(u, { x: u.x + drift, y: target.y }, t.speed * u.slowMul * dt);
        } else this.moveToward(u, target, t.speed * u.slowMul * dt);
      }
    }
    this.separate();
    this.separate();
  }

  /** Fada: segue a tropa aliada mais à frente e cura quem estiver em volta */
  private healer(u: Unit, dt: number): void {
    const h = u.troop.heal!;
    const allies = this.units.filter((a) => a !== u && a.side === u.side && a.hp > 0 && a.troop.speed > 0);
    if (u.cooldown <= 0) {
      const hurt = allies.filter((a) => a.hp < a.maxHp && dist(a, u) <= h.radius + a.radius);
      if (hurt.length) {
        for (const a of hurt) a.hp = Math.min(a.maxHp, a.hp + h.amount);
        u.cooldown = u.troop.attackInterval;
        this.effects.push({ kind: 'heal', layer: this.layer, x: u.x, y: u.y, radius: h.radius, ttl: 0.7, maxTtl: 0.7, color: 0x7dffb0 });
      }
    }
    // acompanha a tropa mais avançada
    let lead: Unit | null = null;
    for (const a of allies) if (!lead || forward(u.side) * (a.y - lead.y) > 0) lead = a;
    if (lead && dist(u, lead) > u.troop.range) this.moveToward(u, { x: lead.x, y: lead.y - forward(u.side) * 0.8 }, u.troop.speed * u.slowMul * dt);
  }

  private updateZones(dt: number): void {
    for (const z of this.zones) {
      z.ttl -= dt;
      for (const e of this.units) {
        if (e.side === z.side || e.flying || e.hp <= 0 || e.abilities.includes('slowImmune')) continue;
        if (dist(e, z) <= z.radius + e.radius * 0.5) {
          e.slowMul = Math.min(e.slowMul, z.mul);
          e.slowT = Math.max(e.slowT, 0.15);
        }
      }
    }
    this.zones = this.zones.filter((z) => z.ttl > 0);
  }

  private moveToward(u: Unit, p: { x: number; y: number }, step: number): void {
    const d = dist(u, p);
    if (d < 1e-6) return;
    const k = Math.min(1, step / d);
    u.x += (p.x - u.x) * k;
    u.y += (p.y - u.y) * k;
  }

  /** empurra tropas sobrepostas para que não fiquem empilhadas */
  private separate(): void {
    const us = this.units;
    for (let i = 0; i < us.length; i++) {
      const a = us[i];
      if (a.hp <= 0) continue;
      for (let j = i + 1; j < us.length; j++) {
        const b = us[j];
        if (b.hp <= 0 || a.flying !== b.flying) continue;
        const min = (a.radius + b.radius) * 1.15;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= min) continue;
        const push = (min - d) / 2;
        const nx = d > 1e-6 ? dx / d : this.rng() - 0.5;
        const ny = d > 1e-6 ? dy / d : this.rng() - 0.5;
        // construções não são empurradas
        const wa = a.troop.speed === 0 ? 0 : b.troop.speed === 0 ? 2 : 1;
        const wb = b.troop.speed === 0 ? 0 : a.troop.speed === 0 ? 2 : 1;
        a.x = clamp(a.x - nx * push * wa, 0.3, BOARD_W - 0.3);
        a.y = clamp(a.y - ny * push * wa, 0.3, BOARD_H - 0.3);
        b.x = clamp(b.x + nx * push * wb, 0.3, BOARD_W - 0.3);
        b.y = clamp(b.y + ny * push * wb, 0.3, BOARD_H - 0.3);
      }
    }
  }

  private attack(u: Unit, target: Target): void {
    const t = u.troop;
    u.cooldown = t.attackInterval;
    u.hidden = false;

    if (t.range > 1.5) {
      this.effects.push({ kind: 'shot', layer: this.layer, x: u.x, y: u.y, x2: target.x, y2: target.y, radius: 0, ttl: 0.18, maxTtl: 0.18, color: u.card.color });
    }

    if (t.kamikaze || t.splashRadius) {
      const r = t.splashRadius ?? 1;
      this.areaDamage(u.side, target.x, target.y, r, t.damage, 1, u);
      this.effects.push({ kind: 'boom', layer: this.layer, x: target.x, y: target.y, radius: r, ttl: 0.35, maxTtl: 0.35, color: u.card.color });
      if (t.kamikaze) u.hp = 0;
    } else {
      this.damage(target, t.damage, u);
    }

    if (t.stealEnergy) {
      const foe = this.sides[opponent(u.side)];
      const got = Math.min(foe.energy, t.stealEnergy);
      foe.energy -= got;
      const me = this.sides[u.side];
      me.energy = Math.min(ENERGY_MAX, me.energy + got * 0.5);
      if (got > 0) this.effects.push({ kind: 'steal', layer: this.layer, x: target.x, y: target.y, x2: u.x, y2: u.y, radius: 0.4, ttl: 0.5, maxTtl: 0.5, color: 0xc8b6ff });
    }

    if (t.slowOnHit && target.kind === 'unit' && !target.abilities.includes('slowImmune')) {
      target.slowMul = t.slowOnHit.mul;
      target.slowT = t.slowOnHit.dur;
      this.effects.push({ kind: 'web', layer: this.layer, x: target.x, y: target.y, radius: target.radius + 0.2, ttl: 0.5, maxTtl: 0.5, color: 0xe8e8f0 });
    }
  }

  private areaDamage(side: Side, x: number, y: number, r: number, dmg: number, lampFactor: number, source?: Unit): Unit[] {
    const hit: Unit[] = [];
    for (const e of this.units) {
      if (e.side === side || e.hp <= 0) continue;
      if (dist(e, { x, y }) <= r + e.radius) {
        this.damage(e, dmg, source);
        hit.push(e);
      }
    }
    const lamp = this.lampOf(opponent(side));
    if (lamp.hp > 0 && dist(lamp, { x, y }) <= r + lamp.radius) this.damage(lamp, dmg * lampFactor);
    return hit;
  }

  private damage(target: Target, amount: number, source?: Unit): void {
    if (amount <= 0) return;
    if (target.kind === 'lamp') {
      target.hp -= amount;
      if (target.hp <= 0) {
        target.hp = 0;
        this.effects.push({ kind: 'boom', layer: this.layer, x: target.x, y: target.y, radius: 2.4, ttl: 0.9, maxTtl: 0.9, color: 0xffffff });
      }
      return;
    }

    if (target.abilities.includes('blinkOnFirstHit') && !target.blinked) {
      target.blinked = true;
      this.effects.push({ kind: 'blink', layer: this.layer, x: target.x, y: target.y, radius: 0.6, ttl: 0.4, maxTtl: 0.4, color: target.card.color });
      target.y = clamp(target.y + forward(target.side) * BLINK_DISTANCE, 0.3, BOARD_H - 0.3);
      return;
    }

    target.hp -= amount;
    if (target.hp <= 0 && source?.abilities.includes('energyOnKill')) {
      const s = this.sides[source.side];
      s.energy = Math.min(ENERGY_MAX, s.energy + 1);
    }
  }

  private throwSpell(side: Side, card: CardDef, sp: SpellStats, x: number, y: number): void {
    const from = this.lampOf(side);
    this.flying.push({ side, card, sp, x, y, t: SPELL_TRAVEL });
    this.effects.push({ kind: 'cast', layer: this.layer, x: from.x, y: from.y, x2: x, y2: y, radius: sp.radius, ttl: SPELL_TRAVEL, maxTtl: SPELL_TRAVEL, color: card.color, cardId: card.id });
  }

  private updateSpells(dt: number): void {
    for (const s of this.flying) {
      s.t -= dt;
      if (s.t <= 0) this.castSpell(s.side, s.card, s.sp, s.x, s.y);
    }
    this.flying = this.flying.filter((s) => s.t > 0);
  }

  private castSpell(side: Side, card: CardDef, sp: SpellStats, x: number, y: number): void {
    this.effects.push({ kind: 'spell', layer: this.layer, x, y, radius: sp.radius, ttl: 0.9, maxTtl: 0.9, color: card.color, cardId: card.id });
    const hit = this.areaDamage(side, x, y, sp.radius, sp.damage, SPELL_LAMP_FACTOR);
    for (const e of hit) {
      if (e.hp <= 0) continue;
      if (sp.knockback) e.y = clamp(e.y - forward(e.side) * sp.knockback, 0.3, BOARD_H - 0.3);
      if (e.abilities.includes('slowImmune')) continue;
      if (sp.slow) {
        e.slowMul = sp.slow.mul;
        e.slowT = sp.slow.dur;
      }
      if (sp.sleep) {
        e.sleepT = sp.sleep;
        this.effects.push({ kind: 'zzz', layer: this.layer, x: e.x, y: e.y, radius: 0.5, ttl: sp.sleep, maxTtl: sp.sleep, color: 0xc8b6ff });
      }
    }
  }

  private updateLamps(dt: number): void {
    if (this.darkPhase === 'dark') return;
    for (const lamp of this.lamps) {
      if (lamp.hp <= 0) continue;
      lamp.cooldown = Math.max(0, lamp.cooldown - dt);
      if (lamp.cooldown > 0) continue;
      let best: Unit | null = null;
      let bestD = Infinity;
      for (const u of this.units) {
        if (u.side === lamp.side || !this.targetable(u, { targetsAir: true })) continue;
        const d = dist(u, lamp) - u.radius - lamp.radius;
        if (d <= LAMP_RANGE && d < bestD) {
          best = u;
          bestD = d;
        }
      }
      if (!best) continue;
      lamp.cooldown = LAMP_INTERVAL;
      this.effects.push({ kind: 'shot', layer: this.layer, x: lamp.x, y: lamp.y, x2: best.x, y2: best.y, radius: 0, ttl: 0.18, maxTtl: 0.18, color: this.layer === 'sonho' ? 0xfff2a8 : 0xb6ff8a });
      this.damage(best, LAMP_DAMAGE);
    }
  }

  private checkEnd(): void {
    const p = this.lampOf('player').hp;
    const e = this.lampOf('enemy').hp;
    if (p <= 0 || e <= 0 || this.time >= ROUND_TIME) {
      this.ended = true;
      this.winner = p > e ? 'player' : e > p ? 'enemy' : 'draw';
    }
  }
}
