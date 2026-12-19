import { ENERGY_MAX } from '../sim/constants';
import { INK, PixelCanvas, mix } from './pixel';

// Medidor de Sono: carneirinhos pulando a cerca. Cada ponto de Sono = um carneirinho
// que já pulou e está no seu lugar; o próximo aparece no meio do pulo.

export const SM_W = 132;
export const SM_H = 22;
const FENCE_X = 14;
const SLOT0 = FENCE_X + 12;
const SLOT_W = 10.5;
const GROUND = 18;

function sheepSprite(ghost: boolean, glow: boolean): HTMLCanvasElement {
  const p = new PixelCanvas(11, 9);
  const W = ghost ? 0x3a2f5e : glow ? 0xfff6d0 : 0xf6f0e4;
  const F = ghost ? 0x2a2048 : 0x3d3049;
  p.rect(3, 6, 1, 2, F).rect(7, 6, 1, 2, F);
  p.ball(5.5, 4, 4, 2.8, W, { soft: true, shine: false });
  p.ball(4, 2.5, 2.5, 2, W, { soft: true, shine: false });
  p.ball(1.5, 4, 1.8, 1.8, F, { shine: false });
  if (!ghost) {
    p.outline(INK);
    p.set(1, 3, 0xffffff);
  } else {
    for (let i = 0; i < p.px.length; i++) if (p.px[i] !== null) p.px[i] = mix(p.px[i]!, 0x1a1236, 0.3);
  }
  return p.toCanvas();
}

function backdrop(): HTMLCanvasElement {
  const p = new PixelCanvas(SM_W, SM_H);
  // gramado noturno
  p.vgrad(0, 0, SM_W, SM_H, [0x1a1240, 0x22184e]);
  p.rect(0, GROUND, SM_W, SM_H - GROUND, 0x2f5a4a);
  p.rect(0, GROUND, SM_W, 1, 0x4a8a6a);
  for (let x = 1; x < SM_W; x += 3) p.set(x, GROUND - 1, 0x3f7a5c);
  // cerquinha
  const wood = 0xc8a27a;
  for (const x of [FENCE_X - 4, FENCE_X + 2]) p.rect(x, 7, 2, GROUND - 7, wood).set(x, 7, 0xe8c8a0);
  p.rect(FENCE_X - 6, 10, 11, 2, wood).rect(FENCE_X - 6, 14, 11, 2, wood);
  p.rect(FENCE_X - 6, 10, 11, 1, 0xe8c8a0);
  // marcas dos lugares
  for (let i = 0; i < ENERGY_MAX; i++) {
    const x = Math.round(SLOT0 + i * SLOT_W);
    p.rect(x + 2, GROUND + 1, 6, 1, 0x24483a);
  }
  return p.toCanvas();
}

export class SheepMeter {
  readonly canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private bg = backdrop();
  private full = sheepSprite(false, false);
  private bright = sheepSprite(false, true);
  private ghost = sheepSprite(true, false);
  private shown = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = SM_W;
    this.canvas.height = SM_H;
    this.canvas.className = 'sheep-canvas';
    this.g = this.canvas.getContext('2d')!;
    this.g.imageSmoothingEnabled = false;
  }

  draw(energy: number, t: number, double: boolean, preview = 0): void {
    const g = this.g;
    g.clearRect(0, 0, SM_W, SM_H);
    g.drawImage(this.bg, 0, 0);
    // anima a contagem para não "teletransportar" quando gasta
    this.shown += (energy - this.shown) * 0.35;
    const whole = Math.floor(energy + 1e-6);
    for (let i = 0; i < ENERGY_MAX; i++) {
      const x = Math.round(SLOT0 + i * SLOT_W);
      if (i < whole) {
        const spend = preview > 0 && i >= whole - preview;
        const bob = Math.floor(t * 3 + i * 0.7) % 4 === 0 ? 1 : 0;
        g.globalAlpha = spend ? 0.45 + Math.sin(t * 10) * 0.2 : 1;
        g.drawImage(double ? this.bright : this.full, x, GROUND - 8 - bob);
        g.globalAlpha = 1;
      } else {
        g.globalAlpha = 0.9;
        g.drawImage(this.ghost, x, GROUND - 8);
        g.globalAlpha = 1;
      }
    }
    // o próximo carneirinho no meio do pulo
    if (whole < ENERGY_MAX) {
      const frac = energy - whole;
      const tx = SLOT0 + whole * SLOT_W;
      const sx = FENCE_X - 12;
      const k = Math.min(1, frac * 1.15);
      const x = sx + (tx - sx) * k;
      const y = GROUND - 8 - Math.sin(Math.min(1, k * 1.6) * Math.PI) * 9;
      if (k > 0.02) {
        // ainda não conta: meio transparente até aterrissar
        g.globalAlpha = 0.55;
        g.drawImage(double ? this.bright : this.full, Math.round(x), Math.round(y));
        g.globalAlpha = 1;
      }
    }
    if (double) {
      g.fillStyle = 'rgba(255,233,168,0.10)';
      g.fillRect(SLOT0 - 2, 0, SM_W - SLOT0, SM_H);
    }
  }
}
