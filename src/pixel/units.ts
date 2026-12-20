import type { Side } from '../sim/types';
import { INK, PixelCanvas, bayer, darker, lighter, mix, type Color } from './pixel';
import { shinyColor } from './shiny';

// Personagens em campo, desenhados com volume (4 tons por material, luz de cima à esquerda).
// O time aparece numa peça de roupa (touca, coleira, aparelho, marca), não no contorno.
// Estados: parado (2 quadros, respirando), andando (4), atacando (3: prepara, golpe, recua).

export type UnitState = 'walk' | 'attack' | 'idle';

/** cor do time (peças de roupa, círculo no chão, barra de vida) */
export const TEAM_LINE: Record<Side, Color> = { player: 0x1f56d8, enemy: 0xc0213f };

interface Team {
  m: Color;
  l: Color;
  d: Color;
}
const TEAM_PAL: Record<Side, Team> = {
  player: { m: 0x3a78f0, l: 0x9ac4ff, d: 0x1f3fa0 },
  enemy: { m: 0xe0405a, l: 0xffa8b4, d: 0x8a1a30 },
};
interface Pose {
  kind: UnitState;
  /** quadro: andar 0..3, atacar 0..2 (prepara, golpe, recua), parado 0..1 */
  f: number;
}
interface Design {
  w: number;
  h: number;
  draw: (p: PixelCanvas, s: Pose, T: Team) => void;
}

const W = 0xffffff;
const SK = 0xffd2a8;

// ---------------- ferramentas de volume ----------------

/** elipse com volume: 4 tons + pontilhado entre eles */
const SHADOW = 0x2a1a4a;
/** rostos: sombra só na borda, sem "barba" escura */
const FACES = new Set<Color>([0xffd2a8, 0xf8ece8]);
function orb(p: PixelCanvas, cx: number, cy: number, rx: number, ry: number, c: Color, hi = true): void {
  const face = FACES.has(c);
  const tones = [mix(c, SHADOW, face ? 0.22 : 0.42), mix(c, SHADOW, face ? 0.08 : 0.2), c, mix(c, 0xffffff, 0.35)];
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const nz = Math.sqrt(1 - d);
      const v = -0.5 * nx - 0.65 * ny + 0.55 * nz + (bayer(x, y) - 0.5) * 0.22;
      const i = face ? (d > 0.82 && v < 0.3 ? 1 : v > 0.85 ? 3 : 2) : v < 0.05 ? 0 : v < 0.38 ? 1 : v < 0.78 || !hi ? 2 : 3;
      p.set(x, y, tones[i]);
    }
}

/** retângulo com volume: luz em cima/esquerda, sombra embaixo/direita */
function slab(p: PixelCanvas, x: number, y: number, w: number, h: number, c: Color): void {
  p.rect(x, y, w, h, c);
  p.rect(x, y, w, 1, lighter(c, 0.18));
  p.rect(x, y + 1, 1, Math.max(0, h - 1), lighter(c, 0.08));
  p.rect(x, y + h - 1, w, 1, darker(c, 0.25));
  p.rect(x + w - 1, y + 1, 1, Math.max(0, h - 2), darker(c, 0.14));
}

const walkBob = (s: Pose) => (s.kind === 'walk' && s.f % 2 === 1 ? -1 : 0);
const breathe = (s: Pose) => (s.kind === 'idle' && s.f % 2 === 1 ? 1 : 0);
/** passo: quanto cada perna avança (frente, trás) */
const stride = (s: Pose): [number, number] => (s.kind !== 'walk' ? [0, 0] : ([[2, -2], [0, 0], [-2, 2], [0, 0]][s.f % 4] as [number, number]));
const lift = (s: Pose, leg: 0 | 1) => (s.kind === 'walk' && s.f % 4 === (leg === 0 ? 1 : 3) ? -1 : 0);

function eye(p: PixelCanvas, x: number, y: number): void {
  p.rect(x, y, 2, 2, W);
  p.rect(x + 1, y, 1, 2, INK);
  p.set(x + 1, y, 0x4a3a6a);
}

/** rastro de golpe (meia-lua branca) */
function slash(p: PixelCanvas, cx: number, cy: number, r: number, from: number, to: number): void {
  for (let a = from; a <= to; a += 0.12) {
    p.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), W);
    p.set(Math.round(cx + Math.cos(a) * (r - 1)), Math.round(cy + Math.sin(a) * (r - 1)), 0xd8ecff);
  }
}

// ---------------- os personagens ----------------

const DESIGNS: Record<string, Design> = {
  // Ovelhinha de lã encaracolada, cara preta e sininho na coleira
  carneirinho: {
    w: 20,
    h: 16,
    draw: (p, s, T) => {
      const y = walkBob(s);
      const lean = s.kind === 'attack' ? [-1, 3, 1][s.f] : 0;
      const [a, b] = stride(s);
      const LEG = 0x2e2438;
      for (const [x, d, l] of [[4, a, 0], [8, b, 1], [11, a, 0], [14, b, 1]] as [number, number, 0 | 1][]) {
        p.rect(x + d / 2, 11 + lift(s, l), 2, 4 - lift(s, l), LEG);
        p.set(x + d / 2, 14, 0x5a4a6a);
      }
      const WOOL = 0xf6f0e4;
      orb(p, 9, 8 + y, 7.5, 5.5 + breathe(s) * 0.4, WOOL);
      for (const [cx, cy, r] of [[4, 7, 3], [8, 3.5, 3.2], [12, 4, 3], [3.5, 10, 2.6], [14, 10, 2.6]] as [number, number, number][]) orb(p, cx, cy + y, r, r * 0.9, WOOL);
      for (const [cx, cy] of [[6, 6], [10, 7], [12, 9], [7, 10], [9, 4]]) p.set(cx, cy + y, 0xd8cdb8).set(cx + 1, cy - 1 + y, 0xd8cdb8);
      // cabeça
      const hx = 16 + lean;
      const hy = 7 + y;
      orb(p, hx, hy, 3.4, 3.8, 0x3a2e48);
      p.rect(hx - 4, hy - 2, 2, 1, 0x3a2e48).set(hx - 4, hy - 1, 0x2a2038);
      orb(p, hx - 0.5, hy - 3.6, 2.4, 1.6, WOOL);
      eye(p, hx, hy - 1);
      p.set(hx + 2, hy + 2, 0xff8fa8);
      // coleira do time com sininho
      p.rect(hx - 3, hy + 3, 4, 1, T.m).set(hx - 3, hy + 3, T.l);
      p.set(hx - 1, hy + 4, 0xffd25a).set(hx - 1, hy + 5, 0xb08020);
      if (s.kind === 'attack' && s.f === 1) {
        p.star(hx + 4, hy - 3, 2, 0xffe27a);
        p.set(hx + 5, hy + 1, W);
      }
    },
  },

  // Cavaleiro de pijama listrado: touca do time, escudo de travesseiro, espada de brinquedo
  cavaleiro: {
    w: 24,
    h: 29,
    draw: (p, s, T) => {
      const y = walkBob(s) + breathe(s);
      const [a, b] = stride(s);
      const PJ = 0x9cc4ff;
      // pantufas de coelho
      for (const [x, d, l] of [[7, a, 0], [12, b, 1]] as [number, number, 0 | 1][]) {
        const ly = lift(s, l);
        p.rect(x + d / 2, 21 + y, 3, 4 + ly, darker(PJ, 0.15));
        orb(p, x + 1.5 + d / 2, 26 + ly, 2.8, 1.8, 0xffc2d8);
        p.set(x + d / 2, 24 + ly, 0xffc2d8).set(x + 3 + d / 2, 24 + ly, 0xffc2d8).set(x + 2 + d / 2, 26 + ly, INK);
      }
      // corpo listrado
      orb(p, 11, 17 + y, 6, 5.5, PJ);
      for (const yy of [14, 17, 20]) for (let x = 5; x < 18; x++) if (p.get(x, yy + y) !== null) p.set(x, yy + y, mix(p.get(x, yy + y)!, 0xffffff, 0.55));
      p.rect(6, 20 + y, 10, 1, 0x7a5030);
      // cabeça
      orb(p, 11, 9 + y, 4.6, 4.3, SK);
      eye(p, 12, 8 + y);
      p.set(15, 10 + y, 0xff9fb0);
      p.rect(7, 6 + y, 3, 2, 0x7a4a30);
      // touca do time caindo para trás
      p.rect(6, 5 + y, 10, 2, W);
      p.poly([[7, 5 + y], [16, 5 + y], [12, 1 + y], [7, 2 + y]], T.m);
      p.line(8, 2 + y, 12, 1 + y, T.l);
      p.line(7, 2 + y, 3, 4 + y, T.m).line(3, 4 + y, 2, 7 + y, T.m);
      orb(p, 2, 8 + y, 1.8, 1.8, W, false);
      // escudo de travesseiro
      const sx = s.kind === 'attack' ? 3 : 4;
      orb(p, sx + 1, 17 + y, 3.2, 4.6, 0xf4ecff);
      p.star(sx + 1, 17 + y, 2, T.m);
      for (let yy = 13; yy <= 21; yy += 2) p.set(sx - 1, yy + y, 0xc8b8e8);
      // espada de pau
      const WOOD = 0xc8935a;
      if (s.kind === 'attack' && s.f === 0) {
        p.rect(14, 12 + y, 2, 2, SK);
        p.line(15, 11 + y, 11, 2 + y, WOOD).line(16, 11 + y, 12, 2 + y, darker(WOOD, 0.2));
        p.rect(13, 12 + y, 4, 1, 0x7a5030);
      } else if (s.kind === 'attack' && s.f === 1) {
        p.rect(16, 15 + y, 2, 2, SK);
        p.rect(18, 15 + y, 6, 2, WOOD).rect(18, 16 + y, 6, 1, darker(WOOD, 0.2));
        p.rect(17, 14 + y, 1, 4, 0x7a5030);
        slash(p, 15, 16 + y, 8, -1.4, 0.9);
      } else {
        const sw = s.kind === 'attack' ? 2 : s.kind === 'walk' ? (s.f % 2 ? 1 : 0) : 0;
        p.rect(16, 16 + y, 2, 2, SK);
        p.line(17, 15 + y - sw, 20, 9 + y - sw, WOOD).line(18, 15 + y - sw, 21, 9 + y - sw, darker(WOOD, 0.2));
        p.rect(15, 15 + y - sw, 4, 1, 0x7a5030);
      }
    },
  },

  // Fada dos Dentes: asas batendo, vestido rosa, varinha com a estrela do time
  fada: {
    w: 24,
    h: 25,
    draw: (p, s, T) => {
      const flap = s.kind === 'attack' ? 0 : (s.f + (s.kind === 'idle' ? 1 : 0)) % 2;
      const y = flap ? 1 : 0;
      const WING = 0xc8ecff;
      orb(p, 7, 9 - (flap ? 0 : 2), 5.5, flap ? 4.5 : 7, WING);
      orb(p, 7, 16, 4, 3.2, WING);
      for (let i = 0; i < 6; i++) p.set(5 + i, 6 + i - (flap ? 0 : 1), 0xeaf8ff);
      // vestido
      p.poly([[9, 12 + y], [15, 12 + y], [18, 21 + y], [6, 21 + y]], 0xff9fc8);
      p.rect(7, 19 + y, 11, 2, 0xff7ab0);
      for (let x = 7; x < 18; x += 2) p.set(x, 21 + y, 0xffc8e0);
      p.rect(9, 12 + y, 6, 2, lighter(0xff9fc8, 0.15));
      p.rect(10, 22 + y, 1, 2, SK).rect(13, 22 + y, 1, 2, SK);
      // cabeça e coque dourado
      orb(p, 12, 8 + y, 4, 3.8, SK);
      orb(p, 11, 4 + y, 3.2, 2.4, 0xffd24a);
      orb(p, 12, 1.8 + y, 1.6, 1.4, 0xffd24a);
      p.rect(8, 6 + y, 2, 3, 0xffd24a);
      eye(p, 13, 8 + y);
      p.set(15, 10 + y, 0xff9fb0);
      p.set(11, 3 + y, W).set(13, 3 + y, 0xb8e8ff);
      // varinha
      const up = s.kind === 'attack' && s.f < 2;
      const wx = up ? 19 : 18;
      const wy = up ? 5 : 12;
      p.rect(15, 14 + y, 2, 2, SK);
      p.line(16, 14 + y, wx, wy + y, 0xf4ecff);
      p.star(wx, wy - 1 + y, 2, T.m);
      p.set(wx, wy - 1 + y, W);
      if (s.kind === 'attack' && s.f === 1) {
        p.star(wx + 2, wy - 4 + y, 3, 0xffe27a);
        p.set(wx - 3, wy - 3 + y, W).set(wx + 4, wy + 1 + y, W);
      }
    },
  },

  // Dentes Caindo: dentinho com perninhas e aparelho na cor do time
  dentes: {
    w: 14,
    h: 15,
    draw: (p, s, T) => {
      const y = s.kind === 'walk' ? [0, -2, 0, -1][s.f] : breathe(s);
      const [a, b] = stride(s);
      p.rect(4 + a / 2, 11 + y, 2, 3 - y, 0xe8dcc8).rect(4 + a / 2, 13, 2, 1, 0xc8b8a0);
      p.rect(8 + b / 2, 11 + y, 2, 3 - y, 0xe8dcc8).rect(8 + b / 2, 13, 2, 1, 0xc8b8a0);
      orb(p, 7, 6.5 + y, 5.5, 5.5, 0xfbf8f0);
      orb(p, 4.5, 2.5 + y, 2.2, 1.8, 0xfbf8f0);
      orb(p, 9.5, 2.5 + y, 2.2, 1.8, 0xfbf8f0);
      p.set(7, 1 + y, null).set(7, 2 + y, 0xd8cfc0);
      eye(p, 4, 5 + y);
      eye(p, 8, 5 + y);
      const open = s.kind === 'attack' && s.f === 1;
      if (open) p.rect(5, 8 + y, 5, 3, 0x5a1a2a).rect(6, 10 + y, 3, 1, 0xff7a9a);
      else p.rect(5, 9 + y, 5, 1, 0x5a1a2a);
      // aparelho do time
      p.rect(4, 8 + y + (open ? 0 : 1), 7, 1, T.m);
      for (const x of [5, 7, 9]) p.set(x, 8 + y + (open ? 0 : 1), 0xd8e0ff);
      p.set(3, 7 + y, 0xffb0c0).set(11, 7 + y, 0xffb0c0);
    },
  },

  // Monstro do Armário: bola de pelo roxa, olho único, chifres com faixa do time
  monstro: {
    w: 28,
    h: 27,
    draw: (p, s, T) => {
      const y = walkBob(s) + breathe(s);
      const [a, b] = stride(s);
      const FUR = 0x7a4ac8;
      for (const [x, d] of [[8, a], [16, b]]) orb(p, x + d / 2, 24.5, 3.4, 2.4, darker(FUR, 0.15));
      orb(p, 13, 14 + y, 11, 10, FUR);
      for (let i = 0; i < 16; i++) {
        const ang = -Math.PI * 0.95 + (i / 15) * Math.PI * 0.9;
        const x = Math.round(13 + Math.cos(ang) * 11);
        const yy = Math.round(14 + y + Math.sin(ang) * 10);
        p.set(x + (i % 2 ? 1 : -1), yy - 1, darker(FUR, 0.1));
      }
      // chifres com faixa do time
      for (const [x0, dir] of [[6, -1], [20, 1]]) {
        p.line(x0, 6 + y, x0 + dir * 2, 2 + y, 0xf4e6c8).line(x0 + dir, 6 + y, x0 + dir * 3, 2 + y, 0xd8c8a8);
        p.line(x0 + dir * 2, 2 + y, x0 + dir * 2, 0 + y, 0xf4e6c8);
        p.rect(x0 - (dir < 0 ? 0 : 1), 5 + y, 2, 1, T.m);
      }
      // olho
      orb(p, 13, 11 + y, 4.6, 4.3, 0xfdf8ff, false);
      orb(p, 13.5, 11.5 + y, 2.6, 2.6, 0xffb23a, false);
      p.rect(13, 10 + y, 2, 3, INK);
      p.set(12, 9 + y, W);
      p.line(8, 6 + y, 11, 7 + y, darker(FUR, 0.35)).line(18, 7 + y, 15, 6 + y, darker(FUR, 0.35));
      // boca
      const roar = s.kind === 'attack' && s.f >= 1;
      p.rect(8, 18 + y, 11, roar ? 4 : 2, 0x2a0a2a);
      for (let x = 8; x < 19; x += 2) p.set(x, 18 + y, W).set(x + 1, (roar ? 21 : 19) + y, W);
      // braços com garras
      const armY = s.kind === 'attack' ? [6, 12, 15][s.f] : 15 + (s.kind === 'walk' ? (s.f % 2 ? -1 : 1) : 0);
      orb(p, 24, armY + y, 2.6, 3.4, FUR);
      for (const dy of [-2, 0, 2]) p.set(26, armY + dy + y, 0xf4e6c8);
      orb(p, 2.5, 16 + y, 2.4, 3.2, darker(FUR, 0.1));
      if (s.kind === 'attack' && s.f === 1) slash(p, 21, 13 + y, 7, -1.2, 1.2);
    },
  },

  // Gato que Sorri: listrado, sorrisão, rabo enrolado e coleira do time
  gato: {
    w: 25,
    h: 19,
    draw: (p, s, T) => {
      const y = walkBob(s);
      const pounce = s.kind === 'attack' ? [0, 3, 1][s.f] : 0;
      const [a, b] = stride(s);
      const C = 0x4ac8b8;
      const tw = s.kind === 'idle' ? s.f : s.kind === 'walk' ? s.f % 2 : 0;
      p.line(4, 11 + y, 2, 7 + y, darker(C, 0.1)).line(2, 7 + y, 3, 3 + y + tw, darker(C, 0.1)).line(3, 3 + y + tw, 6, 2 + y + tw, C);
      p.set(6, 3 + y + tw, darker(C, 0.4));
      for (const [x, d] of [[6, a], [10, b], [14, a], [17, b]]) p.rect(x + d / 2 + pounce, 15, 2, 3, darker(C, 0.15)).set(x + d / 2 + pounce, 17, 0xd8fff4);
      orb(p, 11 + pounce, 12 + y, 7.5, 4.6, C);
      for (const x of [7, 10, 13]) p.line(x + pounce, 8 + y, x + 1 + pounce, 11 + y, darker(C, 0.35));
      const hx = 18 + pounce;
      const hy = 8 + y;
      orb(p, hx, hy, 5, 4.6, C);
      p.poly([[hx - 4, hy - 3], [hx - 3, hy - 7], [hx - 1, hy - 4]], C);
      p.poly([[hx + 1, hy - 4], [hx + 3, hy - 7], [hx + 4, hy - 3]], C);
      p.set(hx - 3, hy - 5, 0xff9fb0).set(hx + 3, hy - 5, 0xff9fb0);
      p.rect(hx - 3, hy - 2, 2, 2, 0xfff06a).set(hx - 2, hy - 2, INK).set(hx - 2, hy - 1, INK);
      p.rect(hx + 1, hy - 2, 2, 2, 0xfff06a).set(hx + 2, hy - 2, INK).set(hx + 2, hy - 1, INK);
      // sorrisão
      p.rect(hx - 4, hy + 1, 9, 2, 0x2a0a2a);
      for (let x = hx - 4; x < hx + 5; x++) p.set(x, hy + 1, W);
      p.set(hx - 5, hy, 0x2a0a2a).set(hx + 5, hy, 0x2a0a2a);
      // coleira do time
      p.rect(hx - 4, hy + 4, 7, 1, T.m).set(hx - 1, hy + 5, 0xffd25a);
      if (s.kind === 'attack' && s.f === 1) for (const dy of [-1, 1, 3]) p.line(hx + 6, hy + dy, hx + 8, hy + dy - 2, W);
    },
  },

  // Aranha Gigante: 8 patas finas em "Λ", olhos vermelhos e marca do time nas costas
  aranha: {
    w: 30,
    h: 19,
    draw: (p, s, T) => {
      const y = walkBob(s);
      const BODY = 0x2e1e40;
      const LEG = 0x6a4a8a;
      const cx = 13;
      const atk = s.kind === 'attack' && s.f < 2;
      for (let j = 3; j >= 0; j--)
        for (const dir of [-1, 1]) {
          const k = s.kind === 'walk' ? (((s.f + j + (dir > 0 ? 1 : 0)) % 2) * 2 - 1) : 0;
          const raise = atk && dir > 0 && j === 0 ? -4 : 0;
          const bx = cx + dir * 2;
          const by = 9 + j + y;
          const kx = cx + dir * (5 + j * 2.4);
          const ky = 3 + j * 1.3 + k + y + raise;
          const fx = cx + dir * (8 + j * 3.2) + (dir > 0 ? 2 : 0);
          const fy = 17 + raise;
          const c = j % 2 ? LEG : lighter(LEG, 0.1);
          p.line(bx, by, Math.round(kx), Math.round(ky), c);
          p.line(Math.round(kx), Math.round(ky), Math.round(fx), fy, c);
          p.set(Math.round(kx), Math.round(ky), lighter(LEG, 0.3));
        }
      orb(p, cx - 1, 10 + y, 6, 4.8, BODY);
      // marca do time (ampulheta)
      p.poly([[cx - 3, 7 + y], [cx + 1, 7 + y], [cx - 1, 10 + y]], T.m);
      p.poly([[cx - 3, 13 + y], [cx + 1, 13 + y], [cx - 1, 10 + y]], T.m);
      p.set(cx - 2, 8 + y, T.l);
      // cabeça
      const hx = cx + 6 + (atk ? 1 : 0);
      orb(p, hx, 11 + y, 3.2, 2.8, lighter(BODY, 0.1));
      for (const [x, yy] of [[hx - 1, 9], [hx + 1, 9], [hx, 11], [hx + 2, 11]]) p.set(x, yy + y, 0xff3a4a);
      p.set(hx - 1, 9 + y, 0xffb0b8);
      const bite = s.kind === 'attack' && s.f === 1 ? 2 : 0;
      p.rect(hx + 1 + bite, 13 + y, 1, 2, W).rect(hx + 3 + bite, 13 + y, 1, 2, W);
    },
  },

  // Poste Apagado: ferro, chama verde e fita do time
  poste: {
    w: 15,
    h: 32,
    draw: (p, s, T) => {
      const flare = s.kind === 'attack' ? [1, 2, 1][s.f] : 0;
      slab(p, 3, 28, 9, 4, 0x5a5078);
      slab(p, 4, 26, 7, 2, 0x6a6088);
      slab(p, 6, 10, 3, 17, 0x3a3050);
      p.set(7, 12, 0x5a5078).set(7, 18, 0x5a5078);
      p.rect(5, 15, 5, 2, T.m).set(5, 15, T.l);
      p.line(9, 17, 11, 20, T.m).line(5, 17, 4, 20, T.d);
      p.rect(3, 3, 9, 1, 0x2a2238);
      p.poly([[3, 3], [7.5, 0], [12, 3]], 0x2a2238);
      slab(p, 4, 4, 7, 6, 0x2a2238);
      const g = flare ? 0xc8ffd8 : s.f % 2 ? 0x7dffb0 : 0x5ae090;
      p.rect(5, 5, 5, 4, g);
      p.rect(7, 4, 1, 6, 0x2a2238);
      p.set(6, 6, W);
      p.rect(5, 10, 5, 1, 0x2a2238);
      if (flare === 2) for (const [dx, dy] of [[-2, 6], [13, 6], [7, -2], [0, 1], [14, 1]]) p.set(dx, dy, 0xc8ffd8);
    },
  },

  // Sonâmbulo: camisolão, braços esticados, olhos fechados, arrastando o ursinho
  sonambulo: {
    w: 24,
    h: 31,
    draw: (p, s, T) => {
      const sway = s.kind === 'walk' ? [0, 1, 0, -1][s.f] : 0;
      const y = breathe(s);
      const GOWN = 0xf0e6d4;
      const [a, b] = stride(s);
      p.rect(8 + a / 2, 26, 2, 4, SK).rect(12 + b / 2, 26, 2, 4, SK);
      // ursinho arrastado
      const swing = s.kind === 'attack' ? [0, -8, -3][s.f] : 0;
      orb(p, 3, 24 + swing / 2, 2.8, 3.2, 0xb07a50);
      orb(p, 3, 20 + swing, 2.4, 2.2, 0xb07a50);
      p.set(2, 18 + swing, 0xb07a50).set(4, 18 + swing, 0xb07a50).set(3, 20 + swing, INK);
      p.line(4, 22 + swing / 2, 7, 18 + y, SK);
      // camisolão
      p.poly([[8 + sway, 11 + y], [15 + sway, 11 + y], [17, 26], [6, 26]], GOWN);
      for (let yy = 12; yy < 26; yy++) p.set(16, yy, darker(GOWN, 0.15));
      p.rect(6, 25, 12, 1, darker(GOWN, 0.2));
      for (const yy of [15, 20]) p.rect(10 + sway, yy, 1, 1, 0xc8b8e8);
      // braços esticados
      const ay = s.kind === 'attack' ? 11 : 12;
      p.rect(14 + sway, ay + y, 8, 2, GOWN).rect(14 + sway, ay + 1 + y, 8, 1, darker(GOWN, 0.15));
      p.rect(22 + sway, ay + y, 2, 2, SK);
      // cabeça de olhos fechados, babando
      orb(p, 12 + sway, 7 + y, 4.2, 4, SK);
      p.rect(13 + sway, 7 + y, 2, 1, 0x5a3a2a).rect(10 + sway, 7 + y, 2, 1, 0x5a3a2a);
      p.set(14 + sway, 10 + y, 0x9ad8ff).set(14 + sway, 11 + y, 0x9ad8ff);
      p.rect(8 + sway, 4 + y, 3, 3, 0x7a4a30);
      // touca do time
      p.rect(7 + sway, 3 + y, 10, 2, W);
      p.poly([[8 + sway, 3 + y], [16 + sway, 3 + y], [12 + sway, 0 + y]], T.m);
      p.line(9 + sway, 1 + y, 5 + sway, 2 + y, T.m).line(5 + sway, 2 + y, 4 + sway, 5 + y, T.m);
      p.set(4 + sway, 6 + y, W).set(3 + sway, 6 + y, W);
      if (s.kind === 'attack' && s.f === 1) p.star(1, 11, 2, 0xffe27a);
    },
  },

  // Caixa de Música: caixinha aberta com a bailarina girando e laço do time
  caixa: {
    w: 20,
    h: 22,
    draw: (p, s, T) => {
      const WOOD = 0xc0704a;
      const spin = (s.f + (s.kind === 'idle' ? 0 : 1)) % 2;
      p.poly([[3, 10], [17, 10], [16, 2], [4, 2]], darker(WOOD, 0.12));
      p.poly([[5, 9], [15, 9], [14, 4], [6, 4]], 0xbfe0ff);
      p.set(7, 5, W).set(8, 6, W);
      slab(p, 2, 13, 16, 8, WOOD);
      p.rect(2, 16, 16, 1, 0xffd25a);
      p.rect(2, 13, 16, 1, lighter(WOOD, 0.25));
      // laço do time
      p.rect(8, 16, 4, 2, T.m).set(7, 15, T.m).set(12, 15, T.m).set(7, 18, T.d).set(12, 18, T.d);
      // bailarina girando
      p.rect(9, 7, 2, 6, SK);
      p.rect(spin ? 6 : 7, 9, spin ? 8 : 6, 2, 0xff9fc8);
      orb(p, 10, 5, 1.8, 1.8, SK);
      p.set(10, 3, 0x7a4a30).set(9, 4, 0x7a4a30);
      if (spin) p.line(11, 6, 14, 4, SK);
      else p.line(9, 6, 6, 4, SK);
      // manivela
      p.rect(18, 16, 2, 1, 0xb8b0c8).set(19, 15 - spin, 0xff8fb6);
    },
  },

  // Soldadinho de Chumbo: quepe alto, casaca do time, marcha dura
  soldadinho: {
    w: 13,
    h: 20,
    draw: (p, s, T) => {
      const y = walkBob(s);
      const [a, b] = stride(s);
      p.rect(4 + a / 2, 14, 2, 5, 0x3a3a50).rect(7 + b / 2, 14, 2, 5, 0x3a3a50);
      slab(p, 3, 8 + y, 7, 7, T.m);
      p.rect(6, 8 + y, 1, 7, 0xffd25a);
      p.rect(3, 13 + y, 7, 1, W);
      orb(p, 6.5, 5 + y, 2.6, 2.4, SK);
      p.set(7, 5 + y, INK);
      p.rect(4, 0 + y, 5, 3, 0x2a2a3a).rect(4, 3 + y, 5, 1, 0xffd25a);
      p.set(6, -1 + y, 0xff4a5a);
      // baioneta de brinquedo
      const atk = s.kind === 'attack' && s.f === 1;
      p.rect(10, 9 + y, 1, 2, SK);
      if (atk) p.rect(11, 10 + y, 5, 1, 0xb8b0c8).set(16, 10 + y, W);
      else p.rect(11, 3 + y, 1, 8, 0xb8b0c8).set(11, 2 + y, W);
    },
  },

  // Avião de Papel: voa inclinado, com dobra e rastro
  aviao: {
    w: 18,
    h: 10,
    draw: (p, s) => {
      const tilt = s.f % 2;
      p.poly([[0, 7 - tilt], [17, 2], [6, 9]], 0xf4f6ff);
      p.poly([[17, 2], [6, 9], [8, 5]], 0xc8d0ec);
      p.line(0, 7 - tilt, 17, 2, W);
      p.line(8, 5, 6, 9, 0x9aa4c8);
      p.set(11, 4, 0xff7a9a);
      for (let i = 0; i < 3; i++) p.set(-2 - i * 2, 8 - tilt + (i % 2), 0xeaf2ff);
    },
  },

  // Sombra Gulosa: vulto esfiapado, olhos amarelos, bocão; pescoço do time
  sombra: {
    w: 20,
    h: 21,
    draw: (p, s, T) => {
      const y = s.kind === 'walk' ? [0, -1, 0, -1][s.f] : breathe(s);
      const S = 0x3a2460;
      for (let i = 0; i < 4; i++) {
        const k = (s.f + i) % 2;
        p.poly([[3 + i * 4, 15 + y], [7 + i * 4, 15 + y], [5 + i * 4 + k, 20]], darker(S, 0.1));
      }
      orb(p, 10, 10 + y, 8, 7.5, S);
      orb(p, 8, 7 + y, 3.5, 3, lighter(S, 0.15));
      p.rect(5, 7 + y, 3, 2, 0xffe27a).set(6, 7 + y, INK).set(6, 8 + y, INK);
      p.rect(12, 7 + y, 3, 2, 0xffe27a).set(13, 7 + y, INK).set(13, 8 + y, INK);
      const open = s.kind === 'attack' && s.f === 1;
      p.rect(5, 11 + y, 10, open ? 4 : 2, INK);
      for (let x = 5; x < 15; x += 2) p.set(x, 11 + y, W);
      if (open) for (let x = 6; x < 15; x += 2) p.set(x, 14 + y, W);
      // fita do time no pescoço
      p.rect(4, 15 + y, 12, 1, T.m).set(4, 15 + y, T.l);
    },
  },

  // Boneca de Porcelana: anda dura, rosto rachado, laço do time
  boneca: {
    w: 16,
    h: 24,
    draw: (p, s, T) => {
      const sway = s.kind === 'walk' ? [0, 1, 0, -1][s.f] : 0;
      const PORC = 0xf8ece8;
      const [a, b] = stride(s);
      p.rect(5 + a / 2, 19, 2, 4, PORC).rect(9 + b / 2, 19, 2, 4, PORC);
      p.rect(5 + a / 2, 22, 2, 1, 0x2a1a2a).rect(9 + b / 2, 22, 2, 1, 0x2a1a2a);
      p.poly([[5 + sway, 11], [11 + sway, 11], [14, 20], [2, 20]], 0x8a3a5a);
      p.rect(2, 19, 13, 1, 0xf4e4e0);
      for (let x = 2; x < 15; x += 2) p.set(x, 20, 0xf4e4e0);
      p.rect(6 + sway, 11, 4, 2, 0xf4e4e0);
      const arm = s.kind === 'attack' ? [0, 4, 2][s.f] : 0;
      p.rect(3 + sway, 12, 2, 5, PORC).rect(12 + sway, 12 - arm, 2, 5, PORC);
      orb(p, 8 + sway, 6, 4.4, 4.4, PORC);
      for (const [x, yy] of [[4, 4], [12, 4], [4, 8], [12, 8], [8, 1]]) orb(p, x + sway, yy, 1.6, 1.6, 0x5a3424);
      p.rect(5 + sway, 1, 6, 2, 0x5a3424);
      // laço do time
      p.rect(6 + sway, 0, 4, 1, T.m).set(5 + sway, -1, T.m).set(10 + sway, -1, T.m);
      p.set(6 + sway, 6, 0x3a2a6a).set(10 + sway, 6, 0x3a2a6a);
      p.set(5 + sway, 8, 0xffb0c0).set(11 + sway, 8, 0xffb0c0).set(8 + sway, 9, 0xc8304a);
      p.line(10 + sway, 3, 11 + sway, 5, 0x6a5a5a).line(11 + sway, 5, 10 + sway, 7, 0x6a5a5a);
    },
  },

  // Ursinho de Pelúcia: costuras, focinho claro e gravata-borboleta do time
  ursinho: {
    w: 22,
    h: 24,
    draw: (p, s, T) => {
      const y = walkBob(s) + breathe(s);
      const [a, b] = stride(s);
      const F = 0xb07a4a;
      for (const [x, d] of [[7, a], [13, b]]) orb(p, x + d / 2, 21.5, 3, 2.2, darker(F, 0.1));
      orb(p, 10.5, 15 + y, 7, 6.5, F);
      orb(p, 10.5, 16 + y, 4, 3.5, 0xe8c090, false);
      const hug = s.kind === 'attack' ? [0, 4, 2][s.f] : 0;
      orb(p, 3 - hug / 2, 14 + y, 2.4, 3.2, F);
      orb(p, 18 + hug, 14 + y, 2.4, 3.2, F);
      orb(p, 10.5, 7 + y, 5.5, 5, F);
      orb(p, 6, 2.5 + y, 2.2, 2.2, F);
      orb(p, 15, 2.5 + y, 2.2, 2.2, F);
      p.set(6, 2 + y, 0xe8c090).set(15, 2 + y, 0xe8c090);
      orb(p, 10.5, 9 + y, 2.6, 2, 0xe8c090, false);
      p.rect(10, 8 + y, 2, 1, INK);
      p.set(8, 6 + y, INK).set(13, 6 + y, INK).set(8, 5 + y, 0x4a3a6a).set(13, 5 + y, 0x4a3a6a);
      p.rect(8, 12 + y, 2, 2, T.m).rect(12, 12 + y, 2, 2, T.m).rect(10, 12 + y, 2, 2, T.d);
      for (const yy of [15, 17, 19]) p.set(10, yy + y, darker(F, 0.3));
    },
  },

  // Pipa Encantada: losango com carinha e rabiola com laços do time
  pipa: {
    w: 20,
    h: 24,
    draw: (p, s, T) => {
      const tilt = s.f % 2;
      p.poly([[10, 0 + tilt], [19, 8], [10, 17 - tilt], [1, 8]], 0xff8fb6);
      p.poly([[10, 0 + tilt], [19, 8], [10, 8]], 0xffe27a);
      p.poly([[10, 17 - tilt], [1, 8], [10, 8]], 0x8ac8ff);
      p.line(10, 0 + tilt, 10, 17 - tilt, 0x8a5a3c).line(1, 8, 19, 8, 0x8a5a3c);
      p.set(7, 6, INK).set(13, 6, INK).set(9, 10, 0xc8304a).set(10, 11, 0xc8304a).set(11, 10, 0xc8304a);
      for (let i = 0; i < 4; i++) {
        const x = 10 + Math.round(Math.sin((i + s.f) * 1.2) * 2);
        p.set(x, 18 + i * 2, 0xe8e0d0);
        if (i % 2) p.rect(x - 1, 18 + i * 2, 3, 1, T.m);
      }
      if (s.kind === 'attack' && s.f === 1) p.star(18, 2, 2, 0xffe27a);
    },
  },

  // Rena Saltitante: chifres, nariz vermelho e cachecol do time
  rena: {
    w: 24,
    h: 22,
    draw: (p, s, T) => {
      const y = s.kind === 'walk' ? [0, -2, 0, -1][s.f] : breathe(s);
      const lean = s.kind === 'attack' ? [-1, 3, 1][s.f] : 0;
      const [a, b] = stride(s);
      const F = 0xa86a40;
      for (const [x, d] of [[5, a], [8, b], [13, a], [16, b]]) p.rect(x + d / 2, 15, 2, 6, darker(F, 0.2)).set(x + d / 2, 20, 0x3a2418);
      orb(p, 11, 12 + y, 8, 5, F);
      orb(p, 10, 14 + y, 5, 2.5, 0xe8c8a0, false);
      p.set(2, 10 + y, 0xf4e6d0).set(3, 9 + y, 0xf4e6d0);
      const hx = 19 + lean;
      orb(p, hx, 7 + y, 3.6, 3.4, F);
      orb(p, hx + 2.5, 8.5 + y, 1.6, 1.4, 0xff3a3a, false);
      p.set(hx + 2, 8 + y, 0xffb0b0);
      p.set(hx, 6 + y, INK);
      for (const dx of [-2, 1]) {
        p.line(hx + dx, 4 + y, hx + dx - 1, 0 + y, 0xe8d8b0).line(hx + dx - 1, 1 + y, hx + dx - 3, 0 + y, 0xe8d8b0).line(hx + dx, 2 + y, hx + dx + 2, 0 + y, 0xe8d8b0);
      }
      p.rect(hx - 4, 10 + y, 5, 2, T.m).rect(hx - 4, 12 + y, 2, 3, T.d);
      if (s.kind === 'attack' && s.f === 1) for (const dx of [-3, 4]) p.star(hx + dx, 16, 1, 0xffffff);
    },
  },

  // Boneco de Neve: cartola, nariz de cenoura e cachecol do time (construção)
  bonecoNeve: {
    w: 18,
    h: 26,
    draw: (p, s, T) => {
      const throwing = s.kind === 'attack' && s.f === 1;
      orb(p, 9, 20, 7, 5.5, 0xf4f8ff);
      orb(p, 9, 11, 5, 4.5, 0xf4f8ff);
      orb(p, 9, 4.5, 3.8, 3.4, 0xf4f8ff);
      p.set(7, 4, INK).set(11, 4, INK);
      p.poly([[9, 5], [14, 6], [9, 7]], 0xff8a3a);
      for (const yy of [10, 13, 18]) p.set(9, yy, 0x2a2438);
      p.rect(4, 7, 10, 2, T.m).rect(11, 9, 2, 4, T.d);
      p.rect(5, 0, 8, 1, INK).rect(6, -4, 6, 4, 0x2a2438).rect(6, -1, 6, 1, 0xc8304a);
      p.line(3, 11, 0, throwing ? 6 : 9, 0x8a5a3c).line(15, 11, 18, throwing ? 5 : 9, 0x8a5a3c);
      if (throwing) orb(p, 19, 3, 1.6, 1.6, 0xffffff, false);
    },
  },

  // Morcegos: asinhas batendo, olhos vermelhos
  morcego: {
    w: 16,
    h: 10,
    draw: (p, s, T) => {
      const up = s.f % 2 === 0;
      const B = 0x4a2a6a;
      p.poly([[7, 4], [0, up ? 0 : 6], [2, up ? 5 : 8], [5, 6]], darker(B, 0.1));
      p.poly([[9, 4], [16, up ? 0 : 6], [14, up ? 5 : 8], [11, 6]], darker(B, 0.1));
      orb(p, 8, 5, 3, 3, B);
      p.set(7, 1, B).set(9, 1, B);
      p.set(7, 4, 0xff3a4a).set(9, 4, 0xff3a4a).set(8, 7, W);
      p.set(8, 8, T.m);
    },
  },
  morceguinho: {
    w: 16,
    h: 10,
    draw: (p, s, T) => DESIGNS.morcego.draw(p, s, T),
  },

  // Palhaço da Caixa: pula dentro da caixa com mola, cabelo do time
  palhaco: {
    w: 18,
    h: 24,
    draw: (p, s, T) => {
      const y = s.kind === 'walk' ? [0, -3, 0, -1][s.f] : 0;
      for (let yy = 16; yy < 24; yy++) for (let x = 3; x < 15; x++) p.set(x, yy, Math.floor(x / 3) % 2 ? 0xe8403a : 0xffe27a);
      p.rect(3, 16, 12, 1, 0xfff6c2);
      p.rect(15, 19, 2, 1, 0xb8b0c8).rect(16, 17, 1, 3, 0xb8b0c8);
      const spring = s.kind === 'attack' && s.f >= 1 ? 4 : 0;
      for (let k = 0; k < 4 + spring / 2; k++) p.rect(7 + (k % 2), 14 - k * 1.2 + y, 4, 1, 0xb8b0c8);
      const hy = 7 + y - spring;
      orb(p, 9, hy, 4.5, 4.2, 0xf8ece8);
      orb(p, 4, hy - 2, 2.4, 2.2, T.m);
      orb(p, 14, hy - 2, 2.4, 2.2, T.m);
      p.poly([[6, hy - 4], [12, hy - 4], [9, hy - 10]], 0x6a4ac8);
      p.set(9, hy - 10, 0xffe27a);
      p.set(7, hy - 1, INK).set(11, hy - 1, INK);
      orb(p, 9, hy + 1, 1.3, 1.2, 0xff3a3a, false);
      p.rect(7, hy + 3, 5, 1, 0xc8304a);
    },
  },

  // Fantasma do Corredor: lençol flutuando, olhos ocos
  fantasma: {
    w: 16,
    h: 20,
    draw: (p, s, T) => {
      const y = s.f % 2;
      orb(p, 8, 7 + y, 6.5, 6.5, 0xf0f4ff);
      p.rect(2, 7 + y, 13, 7, 0xf0f4ff);
      p.rect(2, 7 + y, 2, 7, 0xd8e0f4);
      for (let x = 2; x < 15; x++) p.set(x, 14 + y + ((x + s.f) % 3 === 0 ? 1 : 0), x % 3 === 0 ? 0xd8e0f4 : 0xf0f4ff);
      const boo = s.kind === 'attack' && s.f === 1;
      p.rect(5, 6 + y, 2, boo ? 3 : 2, INK).rect(10, 6 + y, 2, boo ? 3 : 2, INK);
      if (boo) p.rect(7, 10 + y, 3, 3, INK);
      else p.rect(7, 10 + y, 3, 1, 0x8a8aa8);
      p.set(3, 9 + y, 0xffb0c0).set(13, 9 + y, 0xffb0c0);
      p.rect(6, 13 + y, 5, 1, T.m);
    },
  },

  // Lobo do Tapete: orelhas pontudas, olhos amarelos, presas e coleira do time
  lobo: {
    w: 26,
    h: 18,
    draw: (p, s, T) => {
      const y = walkBob(s);
      const lean = s.kind === 'attack' ? [-1, 3, 1][s.f] : 0;
      const [a, b] = stride(s);
      const G = 0x6a6a8a;
      p.line(3, 9 + y, 0, 5 + y + (s.f % 2), G).line(3, 10 + y, 1, 6 + y + (s.f % 2), lighter(G, 0.15));
      for (const [x, d] of [[6, a], [9, b], [15, a], [18, b]]) p.rect(x + d / 2, 13, 2, 4, darker(G, 0.2)).set(x + d / 2, 16, 0x2a2438);
      orb(p, 12, 10 + y, 8.5, 4.6, G);
      orb(p, 11, 12 + y, 5, 2, 0xb8b8d0, false);
      const hx = 20 + lean;
      orb(p, hx, 7 + y, 4, 3.6, G);
      p.poly([[hx + 2, 7 + y], [hx + 7, 8 + y], [hx + 2, 10 + y]], lighter(G, 0.1));
      p.set(hx + 7, 8 + y, INK);
      p.poly([[hx - 3, 5 + y], [hx - 2, 0 + y], [hx, 4 + y]], G).poly([[hx, 4 + y], [hx + 1, 0 + y], [hx + 3, 5 + y]], G);
      p.set(hx + 1, 6 + y, 0xffd23a);
      p.set(hx + 4, 10 + y, W).set(hx + 6, 10 + y, W);
      p.rect(hx - 3, 10 + y, 4, 1, T.m);
      if (s.kind === 'attack' && s.f === 1) slash(p, hx + 5, 9 + y, 5, -1.2, 1.2);
    },
  },

  // Presente Assombrado: caixa verde com laço do time e olhos espiando pela tampa
  presente: {
    w: 18,
    h: 18,
    draw: (p, s, T) => {
      const peek = s.f % 2;
      slab(p, 2, 7, 14, 10, 0x2a7a4a);
      p.rect(8, 7, 2, 10, T.m);
      p.rect(1, 4 - peek, 16, 3, 0x3a9a5a);
      p.rect(8, 4 - peek, 2, 3, T.m);
      p.rect(2, 7, 14, 1, 0x0e2a18);
      if (peek) p.set(5, 6, 0xffd23a).set(12, 6, 0xffd23a);
      p.poly([[9, 4 - peek], [5, 0 - peek], [6, 4 - peek]], T.l).poly([[9, 4 - peek], [13, 0 - peek], [12, 4 - peek]], T.l);
    },
  },

  // Rei Pesadelo (Chefão): bola de sombra gigante, coroa torta, capa e bocão
  reiPesadelo: {
    w: 40,
    h: 40,
    draw: (p, s) => {
      const y = walkBob(s) * 2 + breathe(s);
      const [a, b] = stride(s);
      const BODY = 0x2a1438;
      // capa
      p.poly([[4, 18 + y], [36, 18 + y], [40, 39], [0, 39]], 0x5a0a2a);
      for (let x = 1; x < 40; x += 4) p.set(x, 38, 0x8a1a4a).set(x + 1, 37, 0x8a1a4a);
      for (const [x, d] of [[12, a], [26, b]]) orb(p, x + d / 2, 37, 4.4, 2.6, darker(BODY, 0.1));
      orb(p, 20, 21 + y, 15, 14, BODY);
      // chifres
      for (const dir of [-1, 1]) p.line(20 + dir * 9, 10 + y, 20 + dir * 15, 1 + y, 0xe8d8c0).line(20 + dir * 10, 10 + y, 20 + dir * 16, 2 + y, 0xc8b8a0);
      // coroa
      p.rect(11, 6 + y, 18, 4, 0xffc23a);
      for (const x of [12, 17, 22, 27]) p.poly([[x - 1, 6 + y], [x + 2, 6 + y], [x + 0.5, 1 + y]], 0xffc23a);
      p.rect(11, 9 + y, 18, 1, 0xb07a20);
      p.set(15, 7 + y, 0xff3a5a).set(20, 7 + y, 0x7ae0ff).set(25, 7 + y, 0xff3a5a);
      // olhos
      const rage = s.kind === 'attack' && s.f === 1;
      for (const x of [13, 24]) {
        p.rect(x, 16 + y, 4, 3, rage ? 0xff3a5a : 0xffd23a);
        p.rect(x + 1, 17 + y, 2, 1, INK);
      }
      // bocão
      p.rect(11, 25 + y, 18, rage ? 7 : 4, 0x140010);
      for (let x = 11; x < 29; x += 2) p.set(x, 25 + y, W).set(x + 1, (rage ? 31 : 28) + y, W);
      if (rage) slash(p, 33, 22 + y, 9, -1.1, 1.2);
    },
  },

  // Caquinho: pedaço de porcelana pulando, com um olhinho
  caquinho: {
    w: 9,
    h: 9,
    draw: (p, s, T) => {
      const y = s.kind === 'walk' ? [0, -2, 0, -1][s.f] : 0;
      p.poly([[0, 6 + y], [4, 0 + y], [8, 3 + y], [7, 8 + y], [2, 8 + y]], 0xf8ece8);
      p.line(4, 0 + y, 5, 4 + y, 0xd8c8c4);
      p.set(3, 4 + y, 0x3a2a6a).set(3, 3 + y, W);
      p.rect(2, 7 + y, 4, 1, T.m);
    },
  },
};

// ---------------- quadros prontos (com cache) ----------------

const cache = new Map<string, HTMLCanvasElement>();

export function unitFrame(cardId: string, side: Side, state: UnitState, frame: number, flip: boolean, line: Color = INK, shiny = false): HTMLCanvasElement {
  const d = DESIGNS[cardId] ?? DESIGNS.carneirinho;
  const f = state === 'idle' ? frame % 2 : state === 'attack' ? Math.min(2, Math.max(0, frame)) : ((frame % 4) + 4) % 4;
  const key = `${cardId}|${side}|${state}|${f}|${flip}|${line}|${shiny}`;
  let c = cache.get(key);
  if (!c) {
    const tmp = new PixelCanvas(d.w + 10, d.h + 8);
    tmp.ox = 5;
    tmp.oy = 5;
    d.draw(tmp, { kind: state, f }, TEAM_PAL[side]);
    tmp.ox = 0;
    tmp.oy = 0;
    if (shiny) {
      // Brilhante: outra paleta, mas a peça do time continua na cor do time
      const keep = new Set<Color>([TEAM_PAL[side].m, TEAM_PAL[side].l, TEAM_PAL[side].d]);
      for (let i = 0; i < tmp.px.length; i++) if (tmp.px[i] !== null) tmp.px[i] = shinyColor(tmp.px[i]!, keep);
    }
    const p = new PixelCanvas(d.w + 12, d.h + 10);
    p.blit(tmp, 1, 1, flip);
    p.outline(line);
    c = p.toCanvas();
    cache.set(key, c);
  }
  return c;
}

/** altura útil do sprite (para posicionar a barra de vida) */
export function unitHeight(cardId: string): number {
  return (DESIGNS[cardId] ?? DESIGNS.carneirinho).h;
}

/** silhueta branca do quadro (pisca ao levar dano) */
const flashCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
export function flashOf(img: HTMLCanvasElement): HTMLCanvasElement {
  let c = flashCache.get(img);
  if (!c) {
    c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    flashCache.set(img, c);
  }
  return c;
}
