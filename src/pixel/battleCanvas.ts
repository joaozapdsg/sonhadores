import { resolveCard, type Battle } from '../sim/battle';
import { BOARD_H, BOARD_W, MID } from '../sim/constants';
import type { CardDef, Unit } from '../sim/types';
import { TEAM, lampSprite } from './battleArt';
import { flashOf, unitFrame, unitHeight, type UnitState } from './units';
import { NATAL } from './island';

const ATTACK_ANIM = 0.32;
import { bayer } from './pixel';
import { BH, BW, BX, BY, NH, NW, T, drawAmbient, renderScene, themed } from './scenery';

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const darkTeam = { player: 0x0e2a6e, enemy: 0x5a0e1e } as const;

interface Track {
  x: number;
  y: number;
  flip: boolean;
  lastCooldown: number;
  attackT: number;
  moving: boolean;
  lastHp: number;
  flashT: number;
  /** direção do golpe (para o tranco) */
  lungeX: number;
}

export interface DragPreview {
  card: CardDef;
  at: { x: number; y: number } | null;
  ok: boolean;
}

/** Desenha uma rodada em resolução nativa; o CSS amplia com pixels nítidos. */
export class BattleCanvas {
  readonly canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement;
  private lamps = new Map<string, HTMLCanvasElement>();
  private tracks = new Map<number, Track>();
  private poofs: { x: number; y: number; t: number }[] = [];
  private battle: Battle;
  /** transição "o sonho apodrece": fundo antigo e progresso 0→1 */
  private fromBg: HTMLCanvasElement | null = null;
  private transT = 1;
  private mask: ImageData | null = null;

  constructor(battle: Battle) {
    this.battle = battle;
    this.canvas = document.createElement('canvas');
    this.canvas.width = NW;
    this.canvas.height = NH;
    this.canvas.className = 'battle-canvas';
    this.g = this.canvas.getContext('2d')!;
    this.g.imageSmoothingEnabled = false;
    this.bg = themed(renderScene(battle.layer), battle.mods.theme);
  }

  /** troca para a rodada seguinte com a transição dissolvendo o cenário */
  setBattle(battle: Battle): void {
    this.fromBg = this.bg;
    this.battle = battle;
    this.bg = themed(renderScene(battle.layer), battle.mods.theme);
    this.tracks.clear();
    this.poofs = [];
    this.transT = 0;
  }

  get transitioning(): boolean {
    return this.transT < 1;
  }

  toBoard(nx: number, ny: number): { x: number; y: number } | null {
    const x = (nx - BX) / T;
    const y = (ny - BY) / T;
    return x >= 0 && x <= BOARD_W && y >= 0 && y <= BOARD_H ? { x, y } : null;
  }

  toNative(x: number, y: number): { x: number; y: number } {
    return { x: BX + x * T, y: BY + y * T };
  }

  private lampImg(side: 'player' | 'enemy', dead: boolean): HTMLCanvasElement {
    const k = `${this.battle.layer}${side}${dead}`;
    let c = this.lamps.get(k);
    if (!c) {
      c = lampSprite(this.battle.layer, side, dead);
      this.lamps.set(k, c);
    }
    return c;
  }

  draw(t: number, dt: number, drag: DragPreview | null): void {
    const g = this.g;
    const b = this.battle;
    g.clearRect(0, 0, NW, NH);

    if (this.transT < 1) {
      this.transT = Math.min(1, this.transT + dt / 2.2);
      this.drawTransition();
      return;
    }

    // tremor de tela no impacto do Grito no Escuro
    const shake = b.effects.some((e) => e.kind === 'spell' && e.cardId === 'grito' && e.ttl / e.maxTtl > 0.55);
    g.setTransform(1, 0, 0, 1, shake ? Math.round(Math.sin(t * 90) * 1.5) : 0, shake ? Math.round(Math.cos(t * 70)) : 0);
    g.drawImage(this.bg, 0, 0);
    drawAmbient(g, b.layer, t);
    if (drag) this.drawZones(drag);

    // teias da Aranha no chão
    for (const z of b.zones) {
      const p = this.toNative(z.x, z.y);
      const r = z.radius * T;
      const a = Math.min(1, z.ttl / 1.2) * 0.85;
      g.globalAlpha = a;
      g.strokeStyle = '#e8e4f4';
      g.lineWidth = 1;
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + 0.3;
        g.beginPath();
        g.moveTo(Math.round(p.x), Math.round(p.y));
        g.lineTo(Math.round(p.x + Math.cos(ang) * r), Math.round(p.y + Math.sin(ang) * r * 0.7));
        g.stroke();
      }
      for (const rr of [0.4, 0.75, 1]) {
        g.beginPath();
        g.ellipse(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, r * rr, r * rr * 0.7, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.globalAlpha = 1;
    }

    const drawables: { y: number; fn: () => void }[] = [];

    for (const l of b.lamps) {
      const p = this.toNative(l.x, l.y);
      const img = this.lampImg(l.side, l.hp <= 0);
      if (l.hp > 0) {
        const glow = b.layer === 'sonho' ? 'rgba(255,233,168,' : 'rgba(182,255,138,';
        const k = 0.14 + Math.sin(t * 4 + (l.side === 'player' ? 0 : 2)) * 0.05;
        g.fillStyle = `${glow}${k})`;
        g.beginPath();
        g.ellipse(p.x, p.y - 8, 16, 13, 0, 0, Math.PI * 2);
        g.fill();
      }
      drawables.push({ y: p.y + 2, fn: () => g.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height + 6)) });
    }

    const alive = new Set<number>();
    for (const u of b.units) {
      alive.add(u.id);
      const tr = this.track(u, dt);
      const p = this.toNative(u.x, u.y);
      if (u.hidden && u.side === 'enemy') continue; // invisível para você
      g.fillStyle = u.flying ? 'rgba(0,0,0,0.28)' : hex(TEAM[u.side].light) + '70';
      g.beginPath();
      g.ellipse(Math.round(p.x), Math.round(p.y) + 1, Math.max(3, u.radius * T * 0.9), Math.max(1.5, u.radius * T * 0.4), 0, 0, Math.PI * 2);
      g.fill();
      drawables.push({ y: p.y, fn: () => this.drawUnit(u, tr, p, t) });
    }
    for (const [id, tr] of this.tracks) {
      if (!alive.has(id)) {
        const p = this.toNative(tr.x, tr.y);
        this.poofs.push({ x: p.x, y: p.y, t: 0 });
        this.tracks.delete(id);
      }
    }

    drawables.sort((a, c) => a.y - c.y);
    for (const d of drawables) d.fn();

    this.drawEffects(t);
    this.drawPoofs(dt);
    if (NATAL && b.layer === 'sonho') {
      // neve caindo no Sonho (Natal)
      g.fillStyle = 'rgba(244,248,255,0.85)';
      for (let i = 0; i < 50; i++) {
        const sx = (i * 37.7 + Math.sin(t * 0.9 + i) * 5 + t * 3) % NW;
        const sy = (i * 23.3 + t * (9 + (i % 5) * 3)) % NH;
        g.fillRect(Math.round(sx), Math.round(sy), 1, 1);
      }
    }
    this.drawDark(t);
    if (drag?.at) this.drawGhost(drag);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  private drawTransition(): void {
    const g = this.g;
    // o cenário novo "escorre" de cima para baixo com dithering
    g.drawImage(this.fromBg!, 0, 0);
    if (!this.mask) this.mask = g.createImageData(NW, NH);
    const tmp = document.createElement('canvas');
    tmp.width = NW;
    tmp.height = NH;
    const tg = tmp.getContext('2d')!;
    tg.drawImage(this.bg, 0, 0);
    const img = tg.getImageData(0, 0, NW, NH);
    const k = this.transT;
    for (let y = 0; y < NH; y++) {
      const wave = Math.sin(y * 0.15 + k * 8) * 0.04;
      const reveal = k * 1.6 - (y / NH) * 0.6 + wave;
      for (let x = 0; x < NW; x++) {
        const i = (y * NW + x) * 4;
        const drip = Math.sin(x * 0.7) * 0.06 + Math.sin(x * 0.23) * 0.05;
        if (reveal + drip <= bayer(x, y)) img.data[i + 3] = 0;
      }
    }
    tg.putImageData(img, 0, 0);
    g.drawImage(tmp, 0, 0);
  }

  private track(u: Unit, dt: number): Track {
    let tr = this.tracks.get(u.id);
    if (!tr) {
      tr = { x: u.x, y: u.y, flip: u.side === 'enemy', lastCooldown: 0, attackT: 0, moving: false, lastHp: u.hp, flashT: 0, lungeX: 0 };
      this.tracks.set(u.id, tr);
    }
    const dx = u.x - tr.x;
    tr.moving = Math.hypot(dx, u.y - tr.y) > 0.001;
    if (Math.abs(dx) > 0.004) tr.flip = dx < 0;
    if (u.cooldown > tr.lastCooldown + 0.05) {
      tr.attackT = ATTACK_ANIM;
      tr.lungeX = tr.flip ? -1 : 1;
    }
    tr.lastCooldown = u.cooldown;
    tr.attackT = Math.max(0, tr.attackT - dt);
    if (u.hp < tr.lastHp - 0.5) tr.flashT = 0.1;
    tr.lastHp = u.hp;
    tr.flashT = Math.max(0, tr.flashT - dt);
    tr.x = u.x;
    tr.y = u.y;
    return tr;
  }

  private drawUnit(u: Unit, tr: Track, p: { x: number; y: number }, t: number): void {
    const g = this.g;
    const asleep = u.sleepT > 0;
    const state: UnitState = asleep ? 'idle' : tr.attackT > 0 ? 'attack' : tr.moving ? 'walk' : 'idle';
    // ataque em 3 tempos: prepara, golpe, recua
    const ak = 1 - tr.attackT / ATTACK_ANIM;
    const frame =
      state === 'attack' ? (ak < 0.3 ? 0 : ak < 0.65 ? 1 : 2) : state === 'idle' ? Math.floor(t * 1.6 + u.id * 0.7) : Math.floor(t * (u.troop.speed > 1.2 ? 10 : 7) + u.id * 1.7);
    const img = unitFrame(u.card.id, u.side, state, frame, tr.flip, undefined, !!u.card.shiny);
    const lunge = state === 'attack' && frame === 1 ? tr.lungeX * 2 : 0;
    const h = unitHeight(u.card.id);
    const float = u.flying ? 6 + Math.round(Math.sin(t * 4 + u.id)) : 0;
    const x = Math.round(p.x - img.width / 2) + lunge;
    const y = Math.round(p.y - (h + 5) - float);

    // surgindo: aparece suave subindo do chão (sem piscar)
    const k = u.deploy > 0 ? Math.min(1, Math.max(0, 1 - u.deploy)) : 1;
    if (k < 1) {
      const ease = 1 - (1 - k) * (1 - k);
      g.strokeStyle = hex(TEAM[u.side].light);
      g.globalAlpha = 0.6 * (1 - ease);
      g.beginPath();
      g.ellipse(Math.round(p.x), Math.round(p.y) + 1, 3 + ease * 7, 1.5 + ease * 3, 0, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 0.25 + 0.75 * ease;
      g.drawImage(img, x, y + Math.round((1 - ease) * 5));
      g.globalAlpha = 1;
      return;
    }

    if (u.troop.taunt) {
      // escudo de provocação pulsando no chão
      const pr = u.troop.taunt * T * (0.92 + Math.sin(t * 3) * 0.05);
      g.strokeStyle = hex(TEAM[u.side].light);
      g.globalAlpha = 0.35;
      g.setLineDash([3, 3]);
      g.beginPath();
      g.ellipse(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, pr, pr * 0.7, 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
    }
    if (u.hidden) g.globalAlpha = 0.4 + Math.sin(t * 6) * 0.1;
    g.drawImage(tr.flashT > 0 ? flashOf(img) : img, x, y);
    g.globalAlpha = 1;
    // Brilhante: estrelinhas piscando em volta
    if (u.card.shiny) {
      const k = (t * 1.7 + u.id * 0.37) % 1;
      if (k < 0.45) {
        const sx = x + ((u.id * 7 + Math.floor(t * 1.7) * 11) % img.width);
        const sy = y + ((u.id * 5 + Math.floor(t * 1.7) * 7) % Math.max(1, img.height - 6));
        g.fillStyle = '#fff6c2';
        g.fillRect(sx, sy - 1, 1, 3);
        g.fillRect(sx - 1, sy, 3, 1);
      }
    }

    // teia (lentidão)
    if (u.slowT > 0) {
      g.fillStyle = 'rgba(235,235,245,0.85)';
      for (let i = 0; i < img.width; i += 2) g.fillRect(x + i, y + ((i * 5) % img.height), 1, 1);
      g.fillRect(x + 2, y + Math.floor(img.height / 2), img.width - 4, 1);
    }
    // dormindo
    if (asleep) {
      const kk = (t * 1.5) % 1;
      g.fillStyle = '#e6dcff';
      const zx = x + img.width - 3;
      const zy = Math.round(y - 2 - kk * 4);
      g.fillRect(zx, zy, 3, 1);
      g.fillRect(zx + 1, zy + 1, 1, 1);
      g.fillRect(zx, zy + 2, 3, 1);
    }

    // barra de vida sempre visível
    const big = u.maxHp >= 300;
    const w = big ? Math.max(10, Math.min(18, Math.round(u.maxHp / 90))) : 6;
    const bx = Math.round(p.x - w / 2);
    const by = y + 2;
    g.fillStyle = '#140c22';
    g.fillRect(bx - 1, by - 1, w + 2, 3);
    g.fillStyle = hex(darkTeam[u.side]);
    g.fillRect(bx, by, w, 1);
    g.fillStyle = hex(TEAM[u.side].light);
    g.fillRect(bx, by, Math.max(1, Math.round((w * u.hp) / u.maxHp)), 1);
  }

  private drawZones(drag: DragPreview): void {
    const g = this.g;
    const b = this.battle;
    if (!b.cardFits(drag.card)) {
      g.fillStyle = 'rgba(5,3,14,0.6)';
      g.fillRect(BX, BY, BW, BH);
      return;
    }
    const r = resolveCard(drag.card, b.layer);
    const anywhere = !!r.spell || r.abilities.includes('deployAnywhere');
    const top = anywhere ? BY : BY + Math.round((MID + 0.5) * T);
    g.fillStyle = 'rgba(125,255,176,0.16)';
    g.fillRect(BX, top, BW, BY + BH - top);
    g.fillStyle = 'rgba(125,255,176,0.85)';
    for (let x = BX; x < BX + BW; x += 4) g.fillRect(x, top, 2, 1);
    if (!anywhere) {
      g.fillStyle = 'rgba(5,3,14,0.35)';
      g.fillRect(BX, BY, BW, top - BY);
    }
  }

  private drawGhost(drag: DragPreview): void {
    const g = this.g;
    const p = this.toNative(drag.at!.x, drag.at!.y);
    const r0 = resolveCard(drag.card, this.battle.layer);
    const r = (r0.spell ? r0.spell.radius : (r0.troop?.radius ?? 0.5) + (r0.troop && r0.troop.count > 1 ? 0.6 : 0)) * T;
    g.strokeStyle = drag.ok ? '#ffffff' : '#ff5a6e';
    g.fillStyle = drag.ok ? hex(drag.card.color) + '55' : 'rgba(255,90,110,0.3)';
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, r, r, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    if (r0.troop && drag.ok) {
      const img = unitFrame(drag.card.id, 'player', 'idle', 0, false);
      g.globalAlpha = 0.7;
      g.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - (unitHeight(drag.card.id) + 5)));
      g.globalAlpha = 1;
    }
  }

  private drawEffects(t: number): void {
    const g = this.g;
    for (const e of this.battle.effects) {
      const a = Math.max(0, e.ttl / e.maxTtl);
      const p = this.toNative(e.x, e.y);
      if (e.kind === 'shot' && e.x2 !== undefined && e.y2 !== undefined) {
        const q = this.toNative(e.x2, e.y2);
        const k = 1 - a;
        const x = Math.round(p.x + (q.x - p.x) * k);
        const y = Math.round(p.y + (q.y - p.y) * k - Math.sin(k * Math.PI) * 6 - 6);
        g.fillStyle = hex(e.color);
        g.fillRect(x - 1, y - 1, 3, 3);
        g.fillStyle = '#ffffff';
        g.fillRect(x, y, 1, 1);
      } else if (e.kind === 'cast' && e.x2 !== undefined && e.y2 !== undefined) {
        drawCast(g, e.cardId ?? '', p, this.toNative(e.x2, e.y2), 1 - a, e.radius * T, e.color, t);
      } else if (e.kind === 'spell') {
        drawImpact(g, e.cardId ?? '', p, 1 - a, e.radius * T, e.color, t, this.battle.layer === 'pesadelo');
      } else if (e.kind === 'heal') {
        // anel verde abrindo + cruzinhas subindo
        const k = 1 - a;
        g.strokeStyle = '#7dffb0';
        g.globalAlpha = a * 0.8;
        g.beginPath();
        g.ellipse(p.x, p.y, e.radius * T * k, e.radius * T * k * 0.7, 0, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = a;
        for (let i = 0; i < 5; i++) {
          const ang = (i / 5) * Math.PI * 2 + e.x;
          const cx = Math.round(p.x + Math.cos(ang) * e.radius * T * 0.6);
          const cy = Math.round(p.y + Math.sin(ang) * e.radius * T * 0.4 - k * 10);
          g.fillStyle = '#7dffb0';
          g.fillRect(cx - 1, cy, 3, 1);
          g.fillRect(cx, cy - 1, 1, 3);
        }
        g.globalAlpha = 1;
      } else if (e.kind === 'steal' && e.x2 !== undefined && e.y2 !== undefined) {
        // um "Z" de Sono voando do alvo até a Sombra
        const q = this.toNative(e.x2, e.y2);
        const k = 1 - a;
        const x = Math.round(p.x + (q.x - p.x) * k);
        const y = Math.round(p.y + (q.y - p.y) * k - Math.sin(k * Math.PI) * 8 - 6);
        g.fillStyle = '#c8b6ff';
        g.fillRect(x - 1, y - 2, 3, 1);
        g.fillRect(x, y - 1, 1, 1);
        g.fillRect(x - 1, y, 3, 1);
        g.fillStyle = '#ffffff';
        g.fillRect(x, y - 2, 1, 1);
      } else if (e.kind === 'pop') {
        const k = 1 - a;
        g.fillStyle = hex(e.color);
        g.globalAlpha = a;
        for (let i = 0; i < 7; i++) {
          const ang = (i / 7) * Math.PI * 2;
          const r = 2 + k * e.radius * T;
          g.fillRect(Math.round(p.x + Math.cos(ang) * r) - 1, Math.round(p.y - 3 + Math.sin(ang) * r * 0.6 - k * 3) - 1, 2, 2);
        }
        g.globalAlpha = 1;
      } else if (e.kind === 'zzz' || e.kind === 'web') {
        // desenhados junto com a tropa
      } else {
        const big = e.kind === 'boom';
        const r = e.radius * T * (big ? 0.6 + (1 - a) * 0.7 : 1 + (1 - a));
        g.strokeStyle = hex(e.color);
        g.globalAlpha = a;
        g.lineWidth = big ? 2 : 1;
        g.beginPath();
        g.ellipse(p.x, p.y - (big ? 4 : 0), r, big ? r * 0.8 : r, 0, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
        g.lineWidth = 1;
      }
    }
    void t;
  }

  private darkCv: HTMLCanvasElement | null = null;
  /** Escuridão do Pesadelo: pisca antes, depois apaga tudo menos um pouquinho de luz em volta das tropas */
  private drawDark(t: number): void {
    const phase = this.battle.darkPhase;
    if (phase === 'none') return;
    const g = this.g;
    if (phase === 'warn') {
      const f = Math.sin(t * 37) * Math.sin(t * 13);
      if (f > 0.2) {
        g.fillStyle = `rgba(4,1,10,${0.25 + f * 0.4})`;
        g.fillRect(0, 0, NW, NH);
      }
      return;
    }
    if (!this.darkCv) {
      this.darkCv = document.createElement('canvas');
      this.darkCv.width = NW;
      this.darkCv.height = NH;
    }
    const d = this.darkCv.getContext('2d')!;
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, NW, NH);
    d.fillStyle = 'rgba(4,1,12,0.86)';
    d.fillRect(0, 0, NW, NH);
    d.globalCompositeOperation = 'destination-out';
    for (const u of this.battle.units) {
      const p = this.toNative(u.x, u.y);
      const r = 13 + u.radius * 6;
      const gr = d.createRadialGradient(p.x, p.y - 6, 2, p.x, p.y - 6, r);
      gr.addColorStop(0, 'rgba(0,0,0,0.85)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = gr;
      d.fillRect(p.x - r, p.y - 6 - r, r * 2, r * 2);
    }
    g.drawImage(this.darkCv, 0, 0);
    // brasinha nas Lamparinas apagadas
    for (const l of this.battle.lamps) {
      const p = this.toNative(l.x, l.y);
      g.fillStyle = Math.sin(t * 6) > 0 ? '#5a1a2a' : '#3a0a1a';
      g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 14, 3, 2);
    }
  }

  private drawPoofs(dt: number): void {
    const g = this.g;
    for (const p of this.poofs) {
      p.t += dt;
      const k = p.t / 0.4;
      g.fillStyle = `rgba(240,232,255,${1 - k})`;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 2 + k * 7;
        g.fillRect(Math.round(p.x + Math.cos(a) * r) - 1, Math.round(p.y - 4 + Math.sin(a) * r * 0.7 - k * 3) - 1, 3, 3);
      }
    }
    this.poofs = this.poofs.filter((p) => p.t < 0.4);
  }
}

// ------------------------------------------------------------------
// feitiços: voo (arremesso) e impacto, cada carta com a sua cara
// ------------------------------------------------------------------

type Pt = { x: number; y: number };
const px = (g: CanvasRenderingContext2D, x: number, y: number, c: string, w = 1, h = 1) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};

function star(g: CanvasRenderingContext2D, x: number, y: number, s: number, c: string): void {
  px(g, x - s, y, c, s * 2 + 1, 1);
  px(g, x, y - s, c, 1, s * 2 + 1);
  if (s >= 2) px(g, x - 1, y - 1, c, 3, 3);
  px(g, x, y, '#ffffff');
}

/** posição no arco do arremesso */
function arc(from: Pt, to: Pt, k: number): Pt {
  const h = 26 + Math.hypot(to.x - from.x, to.y - from.y) * 0.25;
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * h };
}

function drawCast(g: CanvasRenderingContext2D, id: string, from: Pt, to: Pt, k: number, r: number, color: number, t: number): void {
  // mira no chão crescendo
  g.strokeStyle = hex(color);
  g.globalAlpha = 0.35 + k * 0.4;
  g.setLineDash([2, 2]);
  g.beginPath();
  g.ellipse(to.x, to.y, r * (0.5 + k * 0.5), r * (0.5 + k * 0.5) * 0.8, 0, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.globalAlpha = 1;

  // rastro
  for (let i = 1; i <= 5; i++) {
    const q = arc(from, to, Math.max(0, k - i * 0.04));
    g.globalAlpha = 0.5 - i * 0.08;
    px(g, q.x - 1, q.y - 1, hex(color), 2, 2);
  }
  g.globalAlpha = 1;
  const p = arc(from, to, k);
  if (id === 'chuva') {
    star(g, p.x, p.y, 3, '#ffe27a');
    if (Math.floor(t * 20) % 2) px(g, p.x + 3, p.y - 3, '#ffffff');
  } else if (id === 'grito') {
    // fantasminha com olhos voando
    g.fillStyle = '#b48bff';
    g.beginPath();
    g.ellipse(p.x, p.y, 4, 4, 0, 0, Math.PI * 2);
    g.fill();
    for (let i = -3; i <= 3; i += 2) px(g, p.x + i, p.y + 3 + ((i + Math.floor(t * 12)) % 2), '#b48bff', 2, 2);
    px(g, p.x - 2, p.y - 1, '#140c22', 1, 2);
    px(g, p.x + 1, p.y - 1, '#140c22', 1, 2);
    px(g, p.x - 1, p.y + 1, '#140c22', 2, 2);
  } else if (id === 'areia') {
    // ampulheta girando soltando areia
    const s = Math.floor(t * 10) % 2 ? 1 : 0;
    px(g, p.x - 3, p.y - 4, '#9a6a48', 7, 1);
    px(g, p.x - 3, p.y + 4, '#9a6a48', 7, 1);
    px(g, p.x - 2 + s, p.y - 3, '#f0d58a', 5 - s * 2, 3);
    px(g, p.x - 2, p.y + 1, '#f0d58a', 5, 3);
    px(g, p.x, p.y, '#f0d58a');
    for (let i = 0; i < 4; i++) px(g, p.x - 4 + ((i * 7 + Math.floor(t * 30)) % 9), p.y + 5 + i, '#fff0b0');
  } else {
    px(g, p.x - 2, p.y - 2, hex(color), 5, 5);
    px(g, p.x - 1, p.y - 1, '#ffffff');
  }
}

function drawImpact(g: CanvasRenderingContext2D, id: string, c: Pt, k: number, r: number, color: number, t: number, night: boolean): void {
  if (id === 'chuva') {
    // estrelas caindo do céu em pontos do círculo, depois faíscas
    const n = 7;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + 0.5;
      const d = i === 0 ? 0 : r * (0.35 + ((i * 37) % 10) / 18);
      const tx = c.x + Math.cos(ang) * d;
      const ty = c.y + Math.sin(ang) * d * 0.8;
      const fall = Math.min(1, (k * 1.8 - i * 0.05) / 0.6);
      if (fall < 1 && fall > 0) {
        const y = ty - (1 - fall) * 60;
        const x = tx - (1 - fall) * 14;
        for (let s = 1; s < 6; s++) {
          g.globalAlpha = 0.6 - s * 0.1;
          px(g, x - s * 2, y - s * 4, '#fff6c2', 1, 2);
        }
        g.globalAlpha = 1;
        star(g, x, y, 3, '#ffd84a');
      } else if (fall >= 1) {
        const q = Math.min(1, (k * 1.8 - i * 0.05 - 0.6) / 0.8);
        g.globalAlpha = 1 - q;
        for (let s = 0; s < 6; s++) {
          const a2 = (s / 6) * Math.PI * 2;
          px(g, tx + Math.cos(a2) * q * 9, ty + Math.sin(a2) * q * 7 - q * 4, s % 2 ? '#fff6c2' : '#ffd84a', 3, 3);
        }
        g.globalAlpha = 1;
      }
    }
    if (k > 0.3 && k < 0.6) {
      g.globalAlpha = (0.6 - k) * 2;
      g.fillStyle = '#fff6c2';
      g.beginPath();
      g.ellipse(c.x, c.y, r, r * 0.8, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
  } else if (id === 'grito') {
    // rosto de fantasma gritando + ondas de choque
    for (let w = 0; w < 3; w++) {
      const q = Math.min(1, Math.max(0, k * 1.4 - w * 0.15));
      if (q <= 0 || q >= 1) continue;
      g.strokeStyle = w % 2 ? '#e6d2ff' : '#b05cff';
      g.globalAlpha = 1 - q;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(c.x, c.y, r * q * 1.1, r * q * 0.9, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.lineWidth = 1;
    const s = 4 + Math.min(1, k * 3) * 5;
    g.globalAlpha = Math.max(0, 1 - k * 1.3);
    g.fillStyle = '#b48bff';
    g.beginPath();
    g.ellipse(c.x, c.y - 4, s, s * 1.1, 0, 0, Math.PI * 2);
    g.fill();
    px(g, c.x - s * 0.5, c.y - 4 - s * 0.4, '#140c22', 2, 3);
    px(g, c.x + s * 0.3, c.y - 4 - s * 0.4, '#140c22', 2, 3);
    g.fillStyle = '#140c22';
    g.beginPath();
    g.ellipse(c.x, c.y - 4 + s * 0.35, s * 0.3, s * 0.45, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  } else if (id === 'areia') {
    // nuvem de areia dourada girando e assentando
    const n = 40;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + k * 3 + (i % 3);
      const d = r * Math.min(1, k * 1.6) * (0.3 + ((i * 13) % 10) / 14);
      const rise = Math.sin(Math.min(1, k * 1.2) * Math.PI) * (6 + (i % 5));
      g.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.6) * 2.5);
      px(g, c.x + Math.cos(ang) * d, c.y + Math.sin(ang) * d * 0.7 - rise, i % 4 === 0 ? '#ffffff' : i % 2 ? '#f0d58a' : '#e0b860');
    }
    g.globalAlpha = 0.25 * (1 - k);
    g.fillStyle = night ? '#c8b6ff' : '#f0d58a';
    g.beginPath();
    g.ellipse(c.x, c.y, r, r * 0.75, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    if (night) {
      for (let i = 0; i < 3; i++) {
        const q = (k * 1.5 + i * 0.3) % 1;
        g.globalAlpha = 1 - q;
        const zx = c.x - 6 + i * 6;
        const zy = c.y - 4 - q * 12;
        px(g, zx, zy, '#e6dcff', 3, 1);
        px(g, zx + 1, zy + 1, '#e6dcff');
        px(g, zx, zy + 2, '#e6dcff', 3, 1);
      }
      g.globalAlpha = 1;
    }
  } else {
    g.fillStyle = hex(color);
    g.globalAlpha = 0.4 * (1 - k);
    g.beginPath();
    g.ellipse(c.x, c.y, r, r, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  void t;
}
