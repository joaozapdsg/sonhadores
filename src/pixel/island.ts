import { INK, PixelCanvas, bayer, darker, lighter, mix, rng, type Color } from './pixel';
import { eventActive } from '../data/cards';

/** a ilha entra no clima de Natal (dezembro e começo de janeiro) */
export const NATAL = eventActive('natal');

// A Ilha do Guardião: arte (chão, penhasco, construções, portais, Guardião) e o mapa de onde dá pra andar.
// Coordenadas em pixels nativos do mundo (escala 3× no celular).

export const WW = 300;
export const WH = 410;

// ------------------------------------------------------------------
// layout
// ------------------------------------------------------------------

export type PlaceId = 'casa' | 'correio' | 'loja' | 'missoes' | 'cartas' | 'poco' | 'arena-1' | 'arena-2' | 'arena-3' | 'arena-4' | 'arena-5' | 'expedicao' | 'chefao' | 'arvore' | 'lago';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlaceDef {
  id: PlaceId;
  /** âncora do sprite: centro da base */
  ax: number;
  ay: number;
  /** onde o Guardião para para entrar */
  door: [number, number];
  /** área de toque (mundo) */
  hit: Rect;
  solid: Rect[];
}

export const PLACES: PlaceDef[] = [
  { id: 'casa', ax: 110, ay: 96, door: [110, 101], hit: { x: 84, y: 46, w: 52, h: 52 }, solid: [{ x: 86, y: 73, w: 48, h: 23 }] },
  { id: 'correio', ax: 144, ay: 102, door: [144, 107], hit: { x: 137, y: 86, w: 14, h: 18 }, solid: [{ x: 142, y: 99, w: 4, h: 3 }] },
  { id: 'cartas', ax: 44, ay: 130, door: [44, 135], hit: { x: 28, y: 72, w: 32, h: 60 }, solid: [{ x: 30, y: 113, w: 28, h: 17 }] },
  { id: 'missoes', ax: 180, ay: 136, door: [180, 141], hit: { x: 165, y: 104, w: 30, h: 34 }, solid: [{ x: 168, y: 130, w: 24, h: 6 }] },
  { id: 'loja', ax: 48, ay: 200, door: [50, 206], hit: { x: 25, y: 160, w: 46, h: 42 }, solid: [{ x: 28, y: 183, w: 40, h: 17 }] },
  { id: 'poco', ax: 110, ay: 180, door: [110, 185], hit: { x: 99, y: 158, w: 22, h: 24 }, solid: [{ x: 101, y: 171, w: 18, h: 9 }] },
  { id: 'arena-1', ax: 62, ay: 316, door: [62, 322], hit: { x: 44, y: 274, w: 36, h: 44 }, solid: [{ x: 47, y: 302, w: 30, h: 14 }] },
  { id: 'arena-2', ax: 140, ay: 346, door: [140, 352], hit: { x: 122, y: 304, w: 36, h: 44 }, solid: [{ x: 125, y: 332, w: 30, h: 14 }] },
  { id: 'expedicao', ax: 34, ay: 246, door: [38, 251], hit: { x: 20, y: 202, w: 30, h: 46 }, solid: [{ x: 28, y: 238, w: 13, h: 8 }] },
  { id: 'chefao', ax: 110, ay: 252, door: [110, 258], hit: { x: 96, y: 228, w: 28, h: 26 }, solid: [{ x: 100, y: 244, w: 20, h: 8 }] },
  // parte nova da ilha: arenas 3, 4 e 5 e a praça de Natal
  { id: 'arena-3', ax: 224, ay: 326, door: [224, 332], hit: { x: 206, y: 284, w: 36, h: 44 }, solid: [{ x: 209, y: 312, w: 30, h: 14 }] },
  { id: 'arena-4', ax: 262, ay: 238, door: [262, 244], hit: { x: 244, y: 196, w: 36, h: 44 }, solid: [{ x: 247, y: 224, w: 30, h: 14 }] },
  { id: 'arena-5', ax: 226, ay: 58, door: [226, 64], hit: { x: 208, y: 16, w: 36, h: 44 }, solid: [{ x: 211, y: 44, w: 30, h: 14 }] },
  // o lago de pesca (não tem prédio: o lugar é a água)
  { id: 'lago', ax: 168, ay: 214, door: [168, 197], hit: { x: 148, y: 199, w: 40, h: 22 }, solid: [] },
  { id: 'arvore', ax: 236, ay: 168, door: [236, 175], hit: { x: 218, y: 118, w: 36, h: 52 }, solid: [{ x: 226, y: 158, w: 20, h: 10 }] },
];

export const LAMPS: [number, number][] = [
  [98, 124],
  [122, 124],
  [84, 262],
  [196, 92],
  [76, 182],
  [150, 160],
  [190, 232],
  [228, 280],
  [122, 300],
  [214, 186],
];
export const SIGN: [number, number] = [-200, -200]; // a placa saiu: no lugar dela fica a fenda do Chefão
export const START: [number, number] = [110, 114];
export const POND = { x: 168, y: 210, rx: 18, ry: 9 };
export const GARDEN: Rect = { x: 122, y: 112, w: 30, h: 16 };
export const SHEEP_AREAS: Rect[] = [
  { x: 160, y: 228, w: 28, h: 16 },
  { x: 66, y: 140, w: 28, h: 16 },
  { x: 236, y: 296, w: 26, h: 16 },
];

const PATHS: [number, number][][] = [
  [[110, 98], [110, 176]],
  [[110, 174], [50, 206]],
  [[110, 174], [180, 141]],
  [[110, 114], [80, 120], [44, 135]],
  [[110, 112], [144, 107]],
  [[110, 174], [148, 200]],
  [[180, 141], [214, 160], [236, 176]],
  // sul: a fenda do Chefão no meio e os portais em volta, na ordem da jornada
  [[110, 174], [110, 258]],
  [[110, 214], [80, 248], [64, 288], [62, 322]],
  [[110, 258], [126, 300], [140, 352]],
  [[148, 200], [196, 236], [214, 282], [224, 332]],
  [[196, 236], [240, 240], [262, 244]],
  // norte: a trilha sobe pela floresta até o Castelo das Nuvens
  [[180, 141], [192, 108], [210, 82], [226, 64]],
];

// ------------------------------------------------------------------
// utilidades
// ------------------------------------------------------------------

const hash = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
  const b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return a + (b - a) * v;
}
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
function pathDist(x: number, y: number): number {
  let d = Infinity;
  for (const pl of PATHS) for (let i = 0; i < pl.length - 1; i++) d = Math.min(d, segDist(x, y, pl[i][0], pl[i][1], pl[i + 1][0], pl[i + 1][1]));
  d = Math.min(d, Math.hypot(x - 110, y - 178) - 11); // praça
  return d;
}

const CX = 150;
const CY = 200;
const RX = 145;
const RY = 168;
export function onIsland(x: number, y: number): boolean {
  const dx = (x + 0.5 - CX) / RX;
  const dy = (y + 0.5 - CY) / RY;
  const a = Math.atan2(dy, dx);
  const r = Math.pow(Math.pow(Math.abs(dx), 2.4) + Math.pow(Math.abs(dy), 2.4), 1 / 2.4);
  return r < 1 + 0.035 * Math.sin(a * 5 + 0.7) + 0.02 * Math.sin(a * 11 + 2);
}

function scatter(seed: number, n: number, minGap: number, edgeBias: number, avoid: [number, number][]): [number, number][] {
  const r = rng(seed);
  const out: [number, number][] = [];
  for (let tries = 0; tries < 4000 && out.length < n; tries++) {
    const x = 8 + Math.floor(r() * (WW - 16));
    const y = 30 + Math.floor(r() * (WH - 60));
    if (!onIsland(x - 9, y + 3) || !onIsland(x + 9, y + 3) || !onIsland(x, y + 6) || !onIsland(x, y - 10)) continue;
    if (pathDist(x, y) < 10) continue;
    // a copa sobe ~30 px: não pode tampar a trilha
    if (pathDist(x, y - 12) < 9 || pathDist(x, y - 22) < 8) continue;
    // nem a praça e os enfeites dos portais
    if (PLACES.some((p) => p.id.startsWith('arena') && Math.hypot((x - p.ax) / 40, (y - p.ay - 6) / 22) < 1)) continue;
    const ex = (x - CX) / RX;
    const ey = (y - CY) / RY;
    if (Math.hypot(ex, ey) < edgeBias && r() > 0.15) continue;
    if (PLACES.some((p) => x > p.hit.x - 10 && x < p.hit.x + p.hit.w + 10 && y > p.hit.y - 4 && y < p.hit.y + p.hit.h + 34)) continue;
    if (Math.hypot((x - POND.x) / (POND.rx + 10), (y - POND.y) / (POND.ry + 9)) < 1) continue;
    if (x > GARDEN.x - 8 && x < GARDEN.x + GARDEN.w + 8 && y > GARDEN.y - 4 && y < GARDEN.y + GARDEN.h + 12) continue;
    if (LAMPS.some(([lx, ly]) => Math.hypot(lx - x, ly - y) < 10)) continue;
    if (SHEEP_AREAS.some((a) => x > a.x - 6 && x < a.x + a.w + 6 && y > a.y - 2 && y < a.y + a.h + 8)) continue;
    if ([...out, ...avoid].some(([ox, oy]) => Math.hypot(ox - x, oy - y) < minGap)) continue;
    out.push([x, y]);
  }
  return out;
}

export const TREES: [number, number, number][] = scatter(7, 34, 17, 0.62, []).map(([x, y], i) => [x, y, i + 1]);
export const BUSHES: [number, number][] = scatter(31, 26, 11, 0.4, TREES.map(([x, y]) => [x, y]));

// paleta da noite
const G_DARK = 0x223c4a;
const G_MID = 0x2d5058;
const G_BASE = 0x3a6866;
const G_LIGHT = 0x4f8676;
const G_TIP = 0x7ab08f;
const WARM = 0xffd27a;

// ------------------------------------------------------------------
// chão da ilha (estático)
// ------------------------------------------------------------------

export interface IslandBase {
  canvas: HTMLCanvasElement;
  /** grade de 2×2 px: 1 = dá pra andar */
  walk: Uint8Array;
  gw: number;
  gh: number;
}

export const CELL = 2;

export function renderIslandBase(): IslandBase {
  const p = new PixelCanvas(WW, WH);
  const r = rng(2024);

  // grama
  for (let y = 0; y < WH; y++)
    for (let x = 0; x < WW; x++) {
      if (!onIsland(x, y)) continue;
      const v = vnoise(x / 9, y / 9) * 0.65 + vnoise(x / 3.5, y / 3.5) * 0.35 + (bayer(x, y) - 0.5) * 0.18;
      p.set(x, y, v < 0.3 ? G_MID : v < 0.66 ? G_BASE : G_LIGHT);
    }
  // neve no chão (Natal)
  if (NATAL)
    for (let y = 0; y < WH; y++)
      for (let x = 0; x < WW; x++) {
        if (!onIsland(x, y)) continue;
        const v = vnoise(x / 11 + 40, y / 11) * 0.7 + vnoise(x / 4, y / 4 + 9) * 0.3 + (bayer(x, y) - 0.5) * 0.12;
        if (v > 0.7) p.set(x, y, v > 0.76 ? 0xeef4ff : mix(p.get(x, y)!, 0xd8e4f4, 0.6));
      }
  // tufos
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(r() * WW);
    const y = Math.floor(r() * WH);
    if (!onIsland(x, y - 1) || !onIsland(x, y + 2)) continue;
    p.set(x, y - 1, G_TIP).set(x - 1, y, G_LIGHT).set(x + 1, y, G_LIGHT);
  }

  // caminhos de pedra
  for (let y = 0; y < WH; y++)
    for (let x = 0; x < WW; x++) {
      if (!onIsland(x, y)) continue;
      const d = pathDist(x, y);
      const half = 4.2;
      if (d > half + 0.8) continue;
      if (d > half - 0.2) {
        // beirada com grama invadindo
        if (bayer(x, y) > 0.45) p.set(x, y, 0x5a5078);
        continue;
      }
      const row = Math.floor(y / 3);
      const sx = x + (row % 2) * 2;
      const gap = sx % 4 === 0 || y % 3 === 0;
      const shade = hash(Math.floor(sx / 4), row);
      const base = shade < 0.33 ? 0x8a80a8 : shade < 0.7 ? 0x9a90b8 : 0xaaa2c8;
      p.set(x, y, gap ? 0x5a5078 : (sx % 4 === 1 && y % 3 === 1) ? lighter(base, 0.1) : base);
    }

  // praças dos portais: piso no tema da arena + círculo de runas brilhando
  const PLAZA: Record<number, { a: Color; b: Color; rune: Color }> = {
    1: { a: 0xc8b6ff, b: 0xb0a0f0, rune: 0xe6dcff }, // pedra lilás de sonho
    2: { a: 0xc8b6ff, b: 0xfff0c8, rune: 0xff7a9a }, // tapete xadrez do quarto, metade apodrecida
    3: { a: 0x8a5a3c, b: 0x6a4430, rune: 0xffb84a }, // assoalho de sótão
    4: { a: 0x3a7a6a, b: 0x2a5a50, rune: 0x4ae0c8 }, // mármore verde de biblioteca
    5: { a: 0xf4f0ff, b: 0xd8d0f0, rune: 0xffd870 }, // mármore branco
  };
  for (const pl of PLACES) {
    if (!pl.id.startsWith('arena')) continue;
    const n = Number(pl.id.split('-')[1]);
    const c = PLAZA[n];
    const cx = pl.ax;
    const cy = pl.ay + 3;
    const RX = 30;
    const RY = 12;
    for (let y = Math.floor(cy - RY - 1); y <= cy + RY + 1; y++)
      for (let x = Math.floor(cx - RX - 1); x <= cx + RX + 1; x++) {
        if (!onIsland(x, y)) continue;
        const d = Math.hypot((x + 0.5 - cx) / RX, (y + 0.5 - cy) / RY);
        if (d > 1.06) continue;
        if (d > 1) {
          p.set(x, y, 0x3a3050);
          continue;
        }
        let col: Color;
        if (n === 2) {
          col = (Math.floor(x / 4) + Math.floor(y / 3)) % 2 ? c.a : c.b;
          if (x - cx > (y - cy) * 0.6) col = mix(col, 0x3a1030, 0.65);
        } else if (n === 1) col = (Math.floor(x / 5) + Math.floor(y / 4)) % 2 ? c.a : c.b;
        else if (n === 3) col = Math.floor(y / 3) % 2 ? c.a : c.b;
        else col = (Math.floor(x / 5) + Math.floor(y / 4)) % 2 ? c.a : c.b;
        // juntas do piso
        if (n === 3 ? y % 3 === 2 || (x + Math.floor(y / 3) * 5) % 13 === 0 : n !== 2 && (x % 5 === 0 || y % 4 === 0)) col = darker(col, 0.18);
        if (n === 2 && Math.abs(x - cx - (y - cy) * 0.6) < 0.8) col = 0xf4ecff;
        if (d > 0.9) col = darker(col, 0.22);
        p.set(x, y, col);
      }
    // círculo de runas
    for (let k = 0; k < 64; k++) {
      const ang = (k / 64) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(ang) * RX * 0.78);
      const y = Math.round(cy + Math.sin(ang) * RY * 0.78);
      if (k % 8 === 0) {
        p.set(x, y, 0xffffff).set(x - 1, y, c.rune).set(x + 1, y, c.rune).set(x, y - 1, c.rune).set(x, y + 1, c.rune);
      } else if (k % 2 === 0) p.set(x, y, c.rune);
    }
    p.glow(cx, cy, 26, c.rune, 0.28);
  }

  // flores e cogumelos brilhantes
  const FLOWERS = [0xff9fd0, 0xffe27a, 0xc8b6ff, 0xffffff];
  for (let i = 0; i < 70; i++) {
    const x = 4 + Math.floor(r() * (WW - 8));
    const y = 4 + Math.floor(r() * (WH - 8));
    if (!onIsland(x - 2, y + 3) || !onIsland(x + 2, y + 3) || pathDist(x, y) < 7) continue;
    const c = FLOWERS[i % FLOWERS.length];
    p.set(x, y, c).set(x - 1, y + 1, G_DARK).set(x, y + 1, G_TIP);
    if (i % 3 === 0) p.set(x + 2, y + 1, c).set(x + 2, y + 2, G_TIP);
  }
  for (const [x, y] of [[80, 70], [196, 150], [24, 150], [140, 196], [70, 160], [176, 262], [36, 240], [150, 60]] as [number, number][]) {
    if (!onIsland(x, y) || pathDist(x, y) < 6) continue;
    p.glow(x, y, 7, 0x7ae0ff, 0.45);
    p.rect(x - 1, y - 1, 3, 1, 0x7ae0ff).set(x, y - 2, 0xc8f6ff).set(x, y, 0xe6dcff);
    p.set(x + 3, y + 1, 0x7ae0ff).set(x + 3, y + 2, 0xe6dcff);
  }

  // luz no chão: postes, janelas, portais
  for (const [x, y] of LAMPS) p.glow(x, y + 1, 11, WARM, 0.2);
  p.glow(110, 102, 14, WARM, 0.16);
  p.glow(44, 136, 9, WARM, 0.15);

  // laguinho com vitórias-régias e juncos
  for (let y = POND.y - POND.ry - 2; y <= POND.y + POND.ry + 2; y++)
    for (let x = POND.x - POND.rx - 2; x <= POND.x + POND.rx + 2; x++) {
      const d = Math.hypot((x + 0.5 - POND.x) / POND.rx, (y + 0.5 - POND.y) / POND.ry);
      if (d < 1) {
        const deep = d < 0.6;
        let c: Color = deep ? 0x1e3a7a : 0x2a5294;
        if (y - (POND.y - POND.ry) < 2) c = 0x16285a;
        if ((x + y * 3) % 11 === 0 && !deep) c = 0x3a6ab0;
        p.set(x, y, c);
      } else if (d < 1.18) p.set(x, y, d < 1.08 ? 0x5a5078 : 0x8a80a8);
    }
  for (const [x, y] of [[158, 208], [176, 212], [168, 205]] as [number, number][]) {
    p.ball(x, y, 2.5, 1.6, 0x3a8a5a, { shine: false });
    p.set(x + 1, y, 0x2a1d5c);
  }
  p.set(176, 211, 0xff9fd0).set(177, 211, 0xffc8e0);
  for (const x of [149, 151, 186, 188]) {
    p.rect(x, POND.y - 6, 1, 5, 0x3a6a4a);
    p.rect(x, POND.y - 7, 1, 2, 0x8a5a3c);
  }
  // reflexo da lua
  p.rect(170, 207, 4, 1, 0xc8d8ff).rect(171, 209, 3, 1, 0x9ab8f0);

  // canteiro de flores-sonho (a cerca é um sprite)
  for (let y = GARDEN.y + 2; y < GARDEN.y + GARDEN.h - 1; y++)
    for (let x = GARDEN.x + 1; x < GARDEN.x + GARDEN.w - 1; x++) p.set(x, y, (x + y) % 2 ? 0x4a3040 : 0x3e2838);
  for (let i = 0; i < 14; i++) {
    const x = GARDEN.x + 3 + (i % 7) * 4;
    const y = GARDEN.y + 5 + Math.floor(i / 7) * 6;
    const c = [0xff9fd0, 0xffe27a, 0xc8b6ff, 0x7ae0ff][i % 4];
    p.set(x, y + 2, G_TIP).set(x, y + 1, G_LIGHT);
    p.set(x, y, c).set(x - 1, y, c).set(x + 1, y, c).set(x, y - 1, c).set(x, y, 0xffffff);
  }

  // pedrinhas
  for (const [x, y] of scatter(55, 18, 8, 0.3, [])) {
    if (pathDist(x, y) < 6) continue;
    p.ball(x, y, 2, 1.4, 0x7a7298, { shine: false });
    p.set(x - 1, y - 1, 0xaaa2c8);
  }

  // borda de cima iluminada pelo luar, lábio escuro embaixo
  const surf = new PixelCanvas(WW, WH);
  for (let y = 0; y < WH; y++)
    for (let x = 0; x < WW; x++) {
      if (!onIsland(x, y)) continue;
      if (!onIsland(x, y - 1)) p.set(x, y, G_TIP);
      else if (!onIsland(x, y - 2)) p.set(x, y, G_LIGHT);
      surf.set(x, y, 1);
    }

  // penhasco embaixo da ilha
  const cliff = new PixelCanvas(WW, WH);
  const STRATA = [0x5a3a5e, 0x4a2e52, 0x5e3e66, 0x3e2648];
  for (let x = 0; x < WW; x++) {
    let yb = -1;
    for (let y = WH - 1; y >= 0; y--)
      if (onIsland(x, y)) {
        yb = y;
        break;
      }
    if (yb < 0) continue;
    const k = Math.max(0, 1 - Math.pow((x - CX) / RX, 2));
    const depth = Math.round(k * 40 + 5 + vnoise(x / 4, 3) * 9);
    for (let j = 1; j <= depth; j++) {
      const y = yb + j;
      const t = j / depth;
      let c: Color;
      if (j <= 2) c = j === 1 ? G_DARK : 0x2a1a30;
      else c = STRATA[Math.floor((j + vnoise(x / 6, 1) * 4) / 4) % STRATA.length];
      c = mix(c, 0x120a24, t * 0.55 + (x > CX ? 0.15 : 0));
      if (x < CX - 30 && j > 2 && bayer(x, y) > 0.7) c = lighter(c, 0.06);
      cliff.set(x, y, c);
    }
    // raízes pendentes
    if (x % 7 === 3 && depth > 10) {
      const len = 3 + Math.floor(hash(x, 9) * 7);
      for (let j = 0; j < len; j++) cliff.set(x + (j > len / 2 ? 1 : 0), yb + depth + j, 0x2a1a2a);
    }
  }
  // cristais no penhasco
  for (const [x, y, c] of [[60, 300, 0x7ae0ff], [130, 312, 0xc8b6ff], [100, 322, 0x7ae0ff], [168, 296, 0xffb0d0], [40, 280, 0xc8b6ff]] as [number, number, Color][]) {
    if (cliff.get(x, y) === null) continue;
    cliff.set(x, y - 2, lighter(c, 0.3)).rect(x - 1, y - 1, 3, 2, c).set(x, y + 1, darker(c, 0.3)).set(x - 1, y - 1, 0xffffff);
  }
  cliff.outline(INK);
  // estrelas penduradas no fundo da ilha
  for (const [x, len, c] of [[70, 14, 0xffe27a], [112, 22, 0xc8b6ff], [150, 12, 0xffe27a]] as [number, number, Color][]) {
    let yb = 0;
    for (let y = WH - 1; y > 0; y--)
      if (cliff.get(x, y) !== null) {
        yb = y;
        break;
      }
    for (let j = 1; j < len; j++) if (j % 2) cliff.set(x, yb + j, 0x6a5aa8);
    cliff.star(x, yb + len + 1, 3, c);
  }

  const out = new PixelCanvas(WW, WH);
  out.blit(cliff, 0, 0);
  out.blit(p, 0, 0);
  // contorno da ilha inteira
  const sil = new PixelCanvas(WW, WH);
  sil.blit(out, 0, 0);
  sil.outline(INK);
  for (let i = 0; i < out.px.length; i++) if (out.px[i] === null && sil.px[i] !== null) out.px[i] = sil.px[i];

  // grade de andar
  const gw = Math.ceil(WW / CELL);
  const gh = Math.ceil(WH / CELL);
  const walk = new Uint8Array(gw * gh);
  const solids = [
    ...PLACES.flatMap((pl) => pl.solid),
    ...PORTAL_DECOR.map((d) => ({ x: d.x - 5, y: d.y - 3, w: 10, h: 4 })),
    ...LAMPS.map(([x, y]) => ({ x: x - 2, y: y - 3, w: 5, h: 4 })),
    ...TREES.map(([x, y]) => ({ x: x - 3, y: y - 3, w: 7, h: 4 })),
    ...BUSHES.map(([x, y]) => ({ x: x - 4, y: y - 3, w: 9, h: 4 })),
    { x: SIGN[0] - 2, y: SIGN[1] - 3, w: 5, h: 4 },
    { x: GARDEN.x, y: GARDEN.y + 4, w: GARDEN.w, h: GARDEN.h - 3 },
  ];
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const x = i * CELL + 1;
      const y = j * CELL + 1;
      let ok = onIsland(x, y) && onIsland(x - 4, y) && onIsland(x + 4, y) && onIsland(x, y - 3) && onIsland(x, y + 4);
      if (Math.hypot((x - POND.x) / (POND.rx + 3), (y - POND.y) / (POND.ry + 3)) < 1) ok = false;
      if (ok) for (const s of solids) if (x >= s.x - 2 && x < s.x + s.w + 2 && y >= s.y - 1 && y < s.y + s.h + 1) ok = false;
      walk[j * gw + i] = ok ? 1 : 0;
    }
  // as portas sempre são alcançáveis
  for (const pl of PLACES) {
    const i = Math.floor(pl.door[0] / CELL);
    const j = Math.floor(pl.door[1] / CELL);
    walk[j * gw + i] = 1;
  }

  return { canvas: out.toCanvas(), walk, gw, gh };
}

// ------------------------------------------------------------------
// construções (sprites, âncora no centro da base)
// ------------------------------------------------------------------

export interface Sprite {
  canvas: HTMLCanvasElement;
  /** deslocamento da âncora dentro do sprite */
  ax: number;
  ay: number;
}
const sprite = (p: PixelCanvas, ax: number, ay: number): Sprite => ({ canvas: p.toCanvas(), ax, ay });

function shingles(p: PixelCanvas, pts: [number, number][], base: Color, top: number, bottom: number): void {
  const tmp = new PixelCanvas(p.w, p.h);
  tmp.poly(pts, 1);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      if (tmp.get(x, y) === null) continue;
      const t = (y - top) / Math.max(1, bottom - top);
      const row = Math.floor((y - top) / 3);
      const off = (row % 2) * 3;
      let c = mix(lighter(base, 0.2), base, t);
      if ((y - top) % 3 === 2) c = darker(c, 0.22);
      else if ((x + off) % 6 === 0) c = darker(c, 0.12);
      p.set(x, y, c);
    }
}

export function houseSprite(): Sprite {
  const p = new PixelCanvas(50, 48);
  const wall = 0xeadcc4;
  const tim = 0x6a4430;
  // paredes
  p.rect(5, 24, 40, 20, wall);
  for (let y = 24; y < 44; y++) for (let x = 5; x < 45; x++) if (bayer(x, y) > 0.82) p.set(x, y, 0xdccab0);
  p.rect(5, 24, 40, 2, 0xb8a080);
  // vigas
  for (const x of [5, 18, 31, 44]) p.rect(x, 25, 1, 18, tim);
  p.rect(5, 33, 40, 1, tim);
  p.line(6, 32, 10, 27, tim).line(43, 32, 39, 27, tim);
  // base de pedra
  for (let x = 4; x < 46; x++) for (let y = 42; y < 47; y++) p.set(x, y, (x + (y % 2) * 2) % 5 === 0 || y === 44 ? 0x5a5078 : y === 42 ? 0xaaa2c8 : 0x8a80a8);
  // porta em arco
  p.rect(21, 33, 9, 14, INK);
  p.ball(25.5, 33, 4.5, 4, INK, { shine: false });
  p.rect(22, 33, 7, 13, 0x8a5a3c);
  p.ball(25.5, 33, 3.5, 3, 0x8a5a3c, { shine: false });
  for (const x of [24, 27]) p.rect(x, 31, 1, 15, 0x6a4430);
  p.set(28, 39, 0xffe27a);
  // lua sobre a porta
  p.set(25, 27, 0xffe27a).set(24, 28, 0xffe27a).set(24, 29, 0xffe27a).set(25, 30, 0xffe27a);
  // janela redonda
  p.ball(11.5, 31, 4.5, 4.5, tim, { shine: false });
  p.ball(11.5, 31, 3.3, 3.3, WARM, { shine: false });
  p.rect(11, 28, 1, 7, tim).rect(8, 31, 7, 1, tim);
  p.set(10, 29, 0xfff6d0);
  // janela quadrada com cortinas e floreira
  p.rect(33, 27, 9, 8, tim);
  p.rect(34, 28, 7, 6, WARM);
  p.rect(34, 28, 7, 2, 0xfff0c0);
  p.rect(34, 28, 2, 6, 0xff9fb0).rect(39, 28, 2, 6, 0xff9fb0);
  p.rect(32, 35, 11, 3, 0x8a5a3c);
  for (let x = 33; x < 42; x += 2) p.set(x, 34, x % 4 === 1 ? 0xff7aa8 : 0xffe27a).set(x + 1, 34, G_LIGHT);
  // telhado
  shingles(p, [[8, 4], [42, 4], [49, 25], [1, 25]], 0x6a4ac8, 4, 25);
  p.rect(1, 24, 48, 2, 0x3a2a78);
  p.rect(8, 4, 34, 1, 0xa88aff);
  // água-furtada
  p.ball(25, 13, 4.5, 4.5, 0x3a2a78, { shine: false });
  p.ball(25, 13, 3, 3, WARM, { shine: false });
  p.rect(25, 10, 1, 7, 0x3a2a78);
  // chaminé
  for (let y = 0; y < 11; y++) for (let x = 36; x < 42; x++) p.set(x, y, y % 3 === 2 || (x + (Math.floor(y / 3) % 2) * 2) % 4 === 0 ? 0x6a2a3a : 0x9a4a5a);
  p.rect(35, 0, 8, 2, 0x4a2030);
  if (NATAL) {
    snowCap(p, 26);
    // pingentes de gelo no beiral
    for (let x = 3; x < 48; x += 3) p.set(x, 26, 0xd8ecff).set(x, 27 + (x % 2), 0xeaf6ff);
  }
  p.outline(INK);
  return sprite(p, 25, 47);
}

export function libSprite(): Sprite {
  const p = new PixelCanvas(32, 56);
  // torre de pedra (cilindro)
  for (let y = 22; y < 55; y++)
    for (let x = 5; x < 27; x++) {
      const c = (x - 5) / 21;
      const row = Math.floor((y - 22) / 3);
      const mortar = (y - 22) % 3 === 2 || (x + (row % 2) * 3) % 6 === 0;
      const base = mix(0xb0a8cc, 0x5e5880, c * c);
      p.set(x, y, mortar ? darker(base, 0.2) : base);
    }
  // telhado cônico
  shingles(p, [[16, 4], [31, 24], [1, 24]], 0x3a5ad0, 4, 24);
  for (let y = 4; y < 24; y++) for (let x = 16; x < 31; x++) if (p.get(x, y) !== null && x > 16 + (y - 4) * 0.2) p.set(x, y, darker(p.get(x, y)!, 0.12));
  p.rect(1, 23, 30, 2, 0x24307a);
  p.star(16, 2, 2, 0xffe27a);
  p.set(16, 2, 0xffffff);
  // janela redonda iluminada (estantes de livros por dentro)
  p.ball(16, 33, 5, 5, 0x5a5078, { shine: false });
  p.ball(16, 33, 3.8, 3.8, WARM, { shine: false });
  for (const [y, c] of [[31, 0xc0503a], [34, 0x4a7ad0]] as [number, Color][]) for (let x = 13; x < 20; x++) if (x % 2) p.set(x, y, c);
  p.rect(12, 32, 9, 1, 0x8a5a3c).rect(12, 35, 9, 1, 0x8a5a3c);
  // porta
  p.rect(12, 43, 9, 12, INK);
  p.ball(16.5, 43, 4.5, 3.5, INK, { shine: false });
  p.rect(13, 43, 7, 12, 0x5a3a8a);
  p.ball(16.5, 43, 3.5, 2.5, 0x5a3a8a, { shine: false });
  p.rect(16, 41, 1, 14, 0x3a2470);
  p.set(18, 48, 0xffe27a);
  // estandarte com carta
  p.rect(5, 38, 5, 9, 0xc8304a);
  p.rect(6, 40, 3, 4, 0xfff6e6).set(7, 41, 0x6a4ac8).set(7, 42, 0x6a4ac8);
  p.set(5, 47, 0xc8304a).set(9, 47, 0xc8304a);
  // pilha de livros
  p.rect(22, 51, 6, 2, 0x4a7ad0).rect(23, 49, 5, 2, 0xffc23a).rect(22, 47, 6, 2, 0xc0503a);
  p.outline(INK);
  return sprite(p, 16, 55);
}

export function shopSprite(): Sprite {
  const p = new PixelCanvas(46, 40);
  const wood = 0x8a5a3c;
  // postes
  p.rect(5, 6, 2, 24, 0x6a4430).rect(39, 6, 2, 24, 0x6a4430);
  // carroça
  p.rect(3, 22, 40, 10, wood);
  for (let x = 3; x < 43; x++) {
    p.set(x, 22, 0xb07a50);
    if (x % 8 === 2) p.rect(x, 23, 1, 9, 0x6a4430);
  }
  p.rect(3, 26, 40, 1, 0xff8fb6);
  // mercadorias no balcão
  p.ball(11, 19, 4, 2.6, 0xe6dcff, { soft: true });
  p.ball(19, 19, 4, 2.6, 0xbfe0ff, { soft: true });
  p.ball(15, 16, 4, 2.6, 0xfff0b0, { soft: true });
  p.set(15, 16, 0xffffff);
  for (const [x, c] of [[25, 0xffe27a], [29, 0xc8b6ff], [33, 0xffe27a]] as [number, Color][]) {
    p.rect(x, 16, 3, 5, 0xc8d8ff).rect(x, 18, 3, 3, c).rect(x, 15, 3, 1, 0x9a6a48);
    p.set(x, 17, 0xffffff);
  }
  p.poly([[37, 21], [39, 17], [41, 21]], 0x4ad8ff);
  p.set(39, 18, 0xffffff);
  // toldo listrado com babado
  for (let y = 2; y < 11; y++)
    for (let x = 1; x < 45; x++) {
      const stripe = Math.floor((x - 1) / 4) % 2 === 0;
      let c = stripe ? 0xff8fb6 : 0xfff0e0;
      if (y === 2) c = lighter(c, 0.1);
      if (y > 7) c = darker(c, 0.08);
      p.set(x, y, c);
    }
  for (let x = 1; x < 45; x++) if ((x - 1) % 4 === 1 || (x - 1) % 4 === 2) p.set(x, 11, Math.floor((x - 1) / 4) % 2 === 0 ? 0xd86a90 : 0xe0d0c0);
  p.rect(1, 1, 44, 1, 0xc86a8a);
  // lanterninhas
  for (const x of [9, 37]) {
    p.set(x, 12, 0x3a3050).rect(x - 1, 13, 3, 3, WARM).set(x, 14, 0xffffff);
  }
  // rodas
  for (const cx of [11, 35]) {
    p.ball(cx, 33, 5.5, 5.5, 0x5a3624, { shine: false });
    p.ball(cx, 33, 3.8, 3.8, 0xb07a50, { shine: false });
    p.line(cx - 3, 33, cx + 3, 33, 0x5a3624).line(cx, 30, cx, 36, 0x5a3624);
    p.set(cx, 33, 0xffd25a);
  }
  p.outline(INK);
  return sprite(p, 23, 39);
}

export function boardSprite(alert: boolean): Sprite {
  const p = new PixelCanvas(28, 30);
  // postes
  p.rect(4, 6, 2, 24, 0x6a4430).rect(22, 6, 2, 24, 0x6a4430);
  // telhadinho
  p.rect(1, 2, 26, 4, 0x5a3a8a);
  p.rect(1, 2, 26, 1, 0x7a5aba);
  p.rect(1, 5, 26, 1, 0x3a2470);
  // quadro de cortiça
  p.rect(3, 7, 22, 15, 0x6a4430);
  p.rect(4, 8, 20, 13, 0xb88a5a);
  for (let y = 8; y < 21; y++) for (let x = 4; x < 24; x++) if (hash(x, y) > 0.8) p.set(x, y, 0x9a7048);
  // papéis
  p.rect(6, 9, 6, 7, 0xf6ecd6);
  for (const y of [11, 13]) p.rect(7, y, 4, 1, 0x9a8a7a);
  p.rect(14, 10, 7, 5, 0xfff0a0);
  p.rect(15, 12, 5, 1, 0xb0a060);
  p.rect(10, 16, 6, 4, 0xd8ecff);
  p.set(9, 9, 0xe8304a).set(17, 10, 0xe8304a).set(13, 16, 0x3a8ae8);
  if (alert) p.rect(19, 15, 4, 5, 0xffffff).set(20, 16, 0x38b870).set(21, 17, 0x38b870);
  p.outline(INK);
  return sprite(p, 14, 29);
}

export function wellSprite(): Sprite {
  const p = new PixelCanvas(22, 24);
  // postes e telhado
  p.rect(3, 5, 2, 13, 0x6a4430).rect(17, 5, 2, 13, 0x6a4430);
  p.poly([[11, 0], [21, 6], [1, 6]], 0x6a4ac8);
  p.rect(1, 6, 20, 1, 0x3a2a78);
  p.set(11, 1, 0xa88aff);
  p.line(11, 6, 11, 11, 0x9a8a7a);
  p.rect(10, 11, 3, 3, 0x8a5a3c);
  // borda de pedra
  p.ball(11, 18, 10, 5, 0x8a80a8, { shine: false });
  for (let x = 1; x < 22; x++) for (let y = 13; y < 24; y++) if (p.get(x, y) !== null && (x + (y % 2) * 2) % 5 === 0) p.set(x, y, 0x5a5078);
  p.ball(11, 16, 7.5, 2.6, 0x2a4a9a, { shine: false });
  p.rect(6, 16, 3, 1, 0x7ae0ff).set(14, 15, 0xc8f6ff);
  p.outline(INK);
  return sprite(p, 11, 23);
}

export function lampSprite(): Sprite {
  const p = new PixelCanvas(9, 23);
  p.rect(4, 7, 1, 14, 0x3a3050);
  p.rect(3, 20, 3, 2, 0x3a3050);
  p.rect(2, 2, 5, 5, 0x3a3050);
  p.rect(3, 3, 3, 3, 0xffe9a8);
  p.set(4, 4, 0xffffff);
  p.poly([[1, 2], [4, 0], [7, 2]], 0x3a3050);
  p.outline(INK);
  return sprite(p, 4, 22);
}

/** toco da árvore cortada (com anéis) */
export function stumpSprite(): Sprite {
  const p = new PixelCanvas(10, 7);
  p.rect(2, 2, 6, 5, 0x5a3a4a);
  p.rect(2, 2, 1, 5, 0x7a5266);
  p.ellipse(5, 2, 3.2, 1.6, 0xc8a27a);
  p.set(5, 2, 0x8a6a4a).set(4, 2, 0xa8825a);
  p.set(1, 6, 0x5a3a4a).set(8, 6, 0x5a3a4a);
  if (NATAL) p.rect(2, 1, 6, 1, 0xf4f8ff);
  p.outline(INK);
  return sprite(p, 5, 6);
}

export function treeSprite(seed: number): Sprite {
  const p = new PixelCanvas(26, 34);
  const r = rng(seed * 97);
  // tronco
  p.rect(11, 20, 4, 13, 0x5a3a4a);
  p.rect(11, 20, 1, 13, 0x7a5266);
  p.set(10, 32, 0x5a3a4a).set(15, 32, 0x5a3a4a);
  // copa em bolas, luz do luar pela esquerda
  const leaf = seed % 2 ? 0x2a5a78 : 0x2f6470;
  p.ball(13, 13, 11, 9.5, darker(leaf, 0.2), { shine: false });
  p.ball(7, 15, 6, 5, leaf, { shine: false });
  p.ball(19, 15, 6, 5, darker(leaf, 0.08), { shine: false });
  p.ball(12, 9, 8, 6.5, leaf, { shine: false });
  p.ball(10, 7, 4.5, 3.5, lighter(leaf, 0.2), { shine: false });
  for (let i = 0; i < 30; i++) {
    const x = Math.floor(r() * 26);
    const y = Math.floor(r() * 22);
    const c = p.get(x, y);
    if (c !== null) p.set(x, y, r() < 0.5 ? lighter(c, 0.14) : darker(c, 0.12));
  }
  // frutinhas-estrela
  for (let i = 0; i < 3; i++) {
    const x = 5 + Math.floor(r() * 16);
    const y = 6 + Math.floor(r() * 12);
    if (p.get(x, y) !== null) p.set(x, y, 0xffe27a).set(x, y - 1, 0xfff6c2);
  }
  if (NATAL) snowCap(p, 22);
  p.outline(INK);
  return sprite(p, 13, 33);
}

export function mailboxSprite(flagUp: boolean): Sprite {
  const p = new PixelCanvas(11, 16);
  p.rect(4, 7, 2, 9, 0x6a4430);
  p.rect(1, 3, 8, 5, 0x6a4ac8);
  p.rect(2, 2, 6, 1, 0x6a4ac8);
  p.rect(2, 3, 6, 1, 0x8a6ae8);
  p.rect(1, 7, 8, 1, 0x3a2a78);
  p.rect(2, 4, 1, 3, 0x2a1a58);
  if (flagUp) p.rect(9, 0, 1, 6, 0x9a8a7a).rect(9, 0, 2, 2, 0xe8304a);
  else p.rect(9, 5, 1, 2, 0x9a8a7a).rect(9, 5, 2, 1, 0xe8304a);
  p.outline(INK);
  return sprite(p, 5, 15);
}

export function signSprite(): Sprite {
  const p = new PixelCanvas(16, 16);
  p.rect(7, 6, 2, 10, 0x6a4430);
  p.rect(1, 2, 14, 6, 0x8a5a3c);
  p.rect(1, 2, 14, 1, 0xb07a50);
  // setas para os dois portais
  p.line(3, 5, 6, 5, 0xffe27a).set(4, 4, 0xffe27a).set(4, 6, 0xffe27a);
  p.line(9, 5, 12, 5, 0xffe27a).set(11, 4, 0xffe27a).set(11, 6, 0xffe27a);
  p.outline(INK);
  return sprite(p, 8, 15);
}

// ------------------------------------------------------------------
// portais das arenas
// ------------------------------------------------------------------

const P_W = 32;
const P_H = 42;
const inOpening = (x: number, y: number) => (y >= 17 && y <= 38 && x >= 9 && x <= 22) || Math.hypot(x - 15.5, y - 17) < 7;

/** cada arena tem um arco com o seu tema (a abertura é sempre a mesma, para o redemoinho encaixar) */
export function portalSprite(n: number, rune: Color, locked: boolean): Sprite {
  const p = new PixelCanvas(P_W, P_H);
  const isFrame = (x: number, y: number) => {
    const d = Math.hypot(x - 15.5, y - 17);
    return (y < 17 && d < 15 && d >= 7) || (y >= 17 && y < 39 && ((x >= 2 && x <= 8) || (x >= 23 && x <= 29)));
  };
  const BLOCKS = [0xf07a8a, 0xf4c85a, 0x7aa8f0, 0x8ad09a];
  const BOOKS = [0x9a3a4a, 0x3a6a9a, 0x4a8a5a, 0xb8862a, 0x6a4a9a, 0xc85a3a];
  const color = (x: number, y: number): Color => {
    const left = x < 16;
    switch (n) {
      case 2: {
        // Quarto de Infância: blocos de brinquedo; a metade do Pesadelo apodrece
        const rot = x + (y % 3 === 0 ? 1 : 0) > 16 + (y - 26) * 0.3;
        const pick = (c: Color) => (rot ? mix(c, 0x3a1030, 0.62) : c);
        // blocos grandes (6 px), cores alternadas sem repetir vizinho
        const S = 6;
        const bx = Math.floor((x + 1) / S);
        const by = Math.floor((y + 3) / S);
        const c = BLOCKS[(bx * 2 + by * 3) % BLOCKS.length];
        const ix = (x + 1) % S;
        const iy = (y + 3) % S;
        if (ix === S - 1 || iy === S - 1) return pick(darker(c, 0.32));
        if (ix === 0 || iy === 0) return pick(lighter(c, 0.22));
        return pick(c);
      }
      case 1: {
        // Cochilo: pedra lilás de sonho
        const night = false;
        const row = Math.floor(y / 3);
        const mortar = y % 3 === 2 || (x + (row % 2) * 2) % 5 === 0;
        const base = night ? (left ? 0x6a2a52 : 0x4a1a3e) : left ? 0xe0c0f0 : 0xc0a0e0;
        return mortar ? darker(base, 0.25) : base;
      }
      case 3: {
        // madeira velha de sótão: tábuas com veios
        const plank = y < 17 ? Math.floor(Math.atan2(y - 17, x - 15.5) * 4) : Math.floor(x / 3);
        const base = plank % 2 ? 0x8a5a3c : 0x7a4e34;
        if ((y < 17 ? false : x % 3 === 2) || hash(plank, Math.floor(y / 5)) > 0.85) return darker(base, 0.28);
        return (x * 7 + y * 3) % 11 === 0 ? lighter(base, 0.12) : base;
      }
      case 4: {
        // livros empilhados (lombadas coloridas com faixa dourada)
        const band = y < 17 ? Math.floor(Math.hypot(x - 15.5, y - 17)) : Math.floor(y / 3);
        const c = BOOKS[Math.floor(hash(band, left ? 1 : 2) * BOOKS.length)];
        const along = y < 17 ? Math.floor(((Math.atan2(y - 17, x - 15.5) + Math.PI) / Math.PI) * 9) : x;
        if (y >= 17 && y % 3 === 2) return darker(c, 0.35);
        if (along % 4 === 1 && hash(band, 3) > 0.4) return 0xffd04a;
        return left ? lighter(c, 0.06) : c;
      }
      default: {
        // mármore branco com veios e friso dourado
        const vein = vnoise(x / 3, y / 3) > 0.72;
        const base = left ? 0xf4f0ff : 0xd8d0f0;
        const d = Math.hypot(x - 15.5, y - 17);
        if ((y < 17 && (Math.round(d) === 8 || Math.round(d) === 14)) || (y >= 17 && (x === 3 || x === 28))) return 0xffd04a;
        return vein ? 0xb8b0d8 : base;
      }
    }
  };
  for (let y = 0; y < P_H; y++) for (let x = 0; x < P_W; x++) if (isFrame(x, y)) p.set(x, y, color(x, y));
  // degraus no tema
  const STEP: Record<number, [Color, Color, Color]> = {
    1: [0xe6d8ff, 0xb8a0e0, 0x8a70c0],
    2: [0xfff0c8, 0x8a5a8a, 0x4a2040],
    3: [0xa87a54, 0x7a5236, 0x5a3a26],
    4: [0x7ac8b0, 0x4a8a78, 0x2a5a50],
    5: [0xffffff, 0xe0d8f4, 0xffd04a],
  };
  const st = STEP[n] ?? STEP[1];
  for (let x = 0; x < P_W; x++) p.set(x, 39, st[0]).set(x, 40, st[1]).set(x, 41, st[2]);
  // pedra-chave
  if (n === 5) {
    // pináculo dourado
    p.poly([[13, 5], [16, -1], [19, 5]], 0xffd04a);
    p.rect(14, 2, 4, 3, rune).set(15, 3, 0xffffff);
  } else if (n === 3) {
    p.rect(12, 1, 8, 5, 0x5a3a26);
    p.rect(13, 2, 6, 3, rune).set(15, 3, 0xffffff);
    // teia no canto
    for (let i = 0; i < 6; i++) p.set(i, 6 - i, 0xe6e0f0);
    for (let i = 0; i < 4; i++) p.set(0, 2 + i, 0xe6e0f0).set(i + 1, 1, 0xe6e0f0);
    p.set(2, 4, 0xe6e0f0).set(3, 3, 0xe6e0f0);
  } else {
    p.rect(13, 1, 6, 5, n === 2 ? 0xffffff : n === 4 ? 0x6a4a9a : 0xf4ecff);
    p.rect(14, 2, 4, 3, rune);
    p.set(15, 3, 0xffffff);
  }
  // espinhos no lado do Pesadelo
  if (n === 2) for (const [x, y] of [[30, 12], [31, 20], [30, 28], [31, 34], [27, 4], [24, 1]] as [number, number][]) p.set(x, y, 0x3a0c2e).set(x + (x > 28 ? 1 : 0), y - 1, 0xff4a7a);
  // runas brilhando nos pilares
  for (const y of [22, 28, 34]) p.set(5, y, rune).set(26, y, rune);
  if (locked) {
    for (let i = 0; i < 14; i++) {
      p.set(9 + i, 24 + Math.round(i * 0.4), i % 2 ? 0x8a8a9a : 0xc8c8d8);
      p.set(9 + i, 32 - Math.round(i * 0.4), i % 2 ? 0x8a8a9a : 0xc8c8d8);
    }
    p.rect(13, 26, 6, 5, 0xffc93c).rect(15, 24, 2, 2, 0xb8b0c8).set(15, 28, INK).set(16, 28, INK);
  }
  p.outline(INK);
  return sprite(p, 16, 41);
}

/** enfeites dos lados de cada portal (esquerda/direita), no tema da arena */
export function portalDecor(n: number, right: boolean): Sprite {
  const p = new PixelCanvas(16, 20);
  switch (n) {
    case 1:
      if (!right) {
        // cristal do Sonho
        p.poly([[8, 1], [12, 8], [8, 19], [4, 8]], 0xc8b6ff);
        p.poly([[8, 1], [8, 19], [4, 8]], 0xe6dcff);
        p.set(6, 6, 0xffffff);
        p.ball(13, 16, 2.5, 3, 0x9a88f0, { shine: false });
      } else {
        // travesseiro de nuvem
        p.ball(8, 14, 7, 4.5, 0xf4ecff, { soft: true });
        p.ball(3, 11, 2.5, 2, 0xf4ecff, { soft: true, shine: false });
        p.ball(13, 11, 2.5, 2, 0xf4ecff, { soft: true, shine: false });
        p.rect(5, 14, 6, 1, 0xc8b6ff);
        p.star(12, 5, 2, 0xffe27a);
      }
      break;
    case 2:
      if (!right) {
        // dois blocos de letra empilhados
        p.bevel(2, 11, 8, 8, 0xf07a8a, 1).bevel(5, 4, 8, 8, 0x7aa8f0, 1);
        p.rect(5, 13, 1, 4, 0xffffff).rect(6, 13, 2, 1, 0xffffff).rect(6, 15, 2, 1, 0xffffff).rect(8, 13, 1, 4, 0xffffff);
        p.rect(8, 6, 1, 4, 0xffffff).rect(9, 6, 2, 1, 0xffffff).rect(9, 8, 2, 1, 0xffffff).rect(9, 10, 2, 1, 0xffffff).set(11, 7, 0xffffff).set(11, 9, 0xffffff);
      } else {
        // moita de espinhos com olhos (o lado Pesadelo do quarto)
        p.ball(8, 13, 7, 6, 0x2a0c24, { shine: false });
        for (const [x, y] of [[2, 9], [14, 10], [8, 6], [4, 6], [12, 6]] as [number, number][]) p.set(x, y, 0x3a0c2e).set(x, y - 1, 0x5a1a3e);
        p.rect(5, 12, 2, 1, 0xff3a4a).rect(9, 12, 2, 1, 0xff3a4a);
      }
      break;
    case 3:
      if (!right) {
        // baú velho
        p.bevel(1, 9, 14, 10, 0x8a5a3c, 1);
        p.ball(8, 9, 7, 3, 0x7a4e34, { shine: false });
        p.rect(1, 12, 14, 1, 0xc8a27a).rect(7, 11, 2, 3, 0xffd04a);
      } else {
        // caixas empilhadas com teia
        p.bevel(1, 11, 9, 8, 0xc8a27a, 1).bevel(6, 4, 9, 8, 0xb8926a, 1);
        p.line(2, 12, 8, 17, 0x9a7650).line(7, 5, 13, 10, 0x9a7650);
        for (let i = 0; i < 4; i++) p.set(15 - i, 4 + i, 0xe6e0f0);
      }
      break;
    case 4:
      if (!right) {
        // pilha de livros
        const C = [0x9a3a4a, 0x3a6a9a, 0x4a8a5a, 0xb8862a, 0x6a4a9a];
        C.forEach((c, i) => {
          const w = 10 - (i % 2) * 2;
          p.rect(3 + (i % 2), 17 - i * 3, w, 3, c);
          p.rect(3 + (i % 2), 17 - i * 3, w, 1, lighter(c, 0.2));
          p.set(5 + (i % 2), 18 - i * 3, 0xffd04a);
        });
      } else {
        // castiçal aceso
        p.rect(7, 8, 2, 10, 0xffd04a).rect(4, 17, 8, 2, 0xc8962a);
        p.rect(6, 4, 4, 5, 0xfff0c8);
        p.ball(8, 2, 1.5, 2, 0xffb84a, { shine: false });
        p.set(8, 1, 0xffffff);
      }
      break;
    default: {
      // nuvem com coluna dourada
      p.rect(6, 3, 4, 12, 0xf4f0ff).rect(6, 3, 1, 12, 0xffffff).rect(5, 2, 6, 2, 0xffd04a);
      p.ball(4, 16, 4, 3, 0xffffff, { soft: true, shine: false });
      p.ball(11, 16, 4.5, 3, 0xf4ecff, { soft: true, shine: false });
      p.ball(8, 17, 4, 2.5, 0xffffff, { soft: true, shine: false });
      if (right) p.set(8, 1, 0xffffff);
    }
  }
  if (NATAL && n !== 5) for (let x = 0; x < 16; x++) for (let y = 0; y < 20; y++) if (p.get(x, y) !== null && p.get(x, y - 1) === null && y > 0) { p.set(x, y, 0xf4f8ff); break; }
  p.outline(INK);
  return sprite(p, 8, 19);
}

/** onde ficam os enfeites (para desenhar e para não deixar andar por cima) */
export const PORTAL_DECOR: { n: number; right: boolean; x: number; y: number }[] = PLACES.filter((pl) => pl.id.startsWith('arena')).flatMap((pl) => {
  const n = Number(pl.id.split('-')[1]);
  return [
    { n, right: false, x: pl.ax - 24, y: pl.ay - 1 },
    { n, right: true, x: pl.ax + 24, y: pl.ay - 1 },
  ];
});

export function swirlFrames(palettes: Color[][], split: boolean, locked: boolean): HTMLCanvasElement[] {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 8; f++) {
    const p = new PixelCanvas(P_W, P_H);
    for (let y = 0; y < P_H; y++)
      for (let x = 0; x < P_W; x++) {
        if (!inOpening(x, y)) continue;
        const dx = x - 15.5;
        const dy = y - 26;
        const rr = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx);
        const pal = split && x + (y % 3 === 0 ? 1 : 0) > 16 + (y - 26) * 0.3 ? palettes[1] : palettes[0];
        let v = a / (Math.PI * 2) * 2 + rr * 0.11 - f / 8;
        v = v - Math.floor(v);
        let i = Math.floor((v + (bayer(x, y) - 0.5) * 0.25) * pal.length);
        i = ((i % pal.length) + pal.length) % pal.length;
        let c = pal[i];
        if (rr < 3.2) c = mix(c, 0xffffff, 0.7);
        else if (rr < 5.5) c = mix(c, 0xffffff, 0.3);
        if (locked) c = mix(c, 0x3a3650, 0.6);
        p.set(x, y, c);
      }
    if (split) for (let y = 10; y < 39; y++) {
      const bx = Math.round(16 + (y - 26) * 0.3 + [0, 1, 0, -1][y % 4]);
      if (inOpening(bx, y)) p.set(bx, y, 0xf4ecff);
    }
    frames.push(p.toCanvas());
  }
  return frames;
}

// ------------------------------------------------------------------
// arbustos e cerca do canteiro
// ------------------------------------------------------------------

export function bushSprite(seed: number): Sprite {
  const p = new PixelCanvas(14, 11);
  const leaf = seed % 2 ? 0x2a5a6a : 0x2f6a62;
  p.ball(7, 6.5, 6, 4.2, darker(leaf, 0.15), { shine: false });
  p.ball(5, 5, 3.5, 3, leaf, { shine: false });
  p.ball(9.5, 5.5, 3.2, 2.8, leaf, { shine: false });
  p.set(4, 3, lighter(leaf, 0.25)).set(5, 3, lighter(leaf, 0.2)).set(9, 4, lighter(leaf, 0.2));
  if (seed % 3 === 0) p.set(7, 4, 0xff9fd0).set(3, 6, 0xffe27a);
  p.outline(INK);
  return sprite(p, 7, 10);
}

export function fenceSprite(w: number, hh: number): Sprite {
  const p = new PixelCanvas(w + 2, hh + 6);
  const post = (x: number, y: number) => p.rect(x, y, 2, 5, 0xb07a50).set(x, y, 0xd8a070);
  for (let x = 0; x <= w; x += 6) {
    post(x, 0);
    post(x, hh);
  }
  for (let y = 0; y <= hh; y += 6) {
    post(0, y);
    post(w, y);
  }
  for (const y of [1, hh + 1]) p.rect(0, y + 1, w + 2, 1, 0x8a5a3c);
  for (const x of [0, w]) p.rect(x, 1, 1, hh + 2, 0x8a5a3c);
  p.outline(INK);
  return sprite(p, 0, 0);
}

// ------------------------------------------------------------------
// céu, nuvens, luz
// ------------------------------------------------------------------

export function skyCanvas(w: number, h: number): HTMLCanvasElement {
  const p = new PixelCanvas(w, h);
  p.vgrad(0, 0, w, h, [0x0b0820, 0x120e30, 0x1a1448, 0x241a5c, 0x2e2070]);
  const r = rng(99);
  for (let i = 0; i < (w * h) / 90; i++) p.set(Math.floor(r() * w), Math.floor(r() * h), r() < 0.75 ? 0x5a4ab0 : 0xc8b6ff);
  for (let i = 0; i < (w * h) / 1600; i++) p.star(Math.floor(r() * w), Math.floor(r() * h), 2, 0xe6dcff);
  // lua
  const mx = w - 22;
  const my = 20;
  p.glow(mx, my, 26, 0x6a5ad0, 0.5);
  p.ball(mx, my, 10, 10, 0xfff3c8, { shine: false });
  p.ball(mx + 5, my - 3, 8.5, 8.5, 0x120e30, { shine: false });
  p.set(mx - 6, my + 2, 0xe8d8a0).set(mx - 4, my + 5, 0xe8d8a0);
  // ilhotas distantes
  for (const [x, y, s] of [[18, h * 0.42, 1], [w - 30, h * 0.66, 0.8], [30, h * 0.9, 1.2]] as [number, number, number][]) {
    p.ball(x, y, 9 * s, 2.5 * s, 0x2a2060, { shine: false });
    p.poly([[x - 8 * s, y], [x + 8 * s, y], [x, y + 9 * s]], 0x1e1650);
  }
  return p.toCanvas();
}

export function cloudSprite(seed: number, color: Color): HTMLCanvasElement {
  const r = rng(seed);
  const p = new PixelCanvas(44, 16);
  for (let i = 0; i < 6; i++) p.ball(6 + i * 6 + r() * 3, 10 - Math.sin((i / 5) * Math.PI) * 4, 6 + r() * 2, 4.5, color, { soft: true, shine: false });
  for (let x = 0; x < 44; x++) for (let y = 0; y < 16; y++) {
    const c = p.get(x, y);
    if (c !== null && p.get(x, y - 2) === null) p.set(x, y, lighter(c, 0.12));
  }
  return p.toCanvas();
}

/** luz suave em anéis (somada por cima com 'lighter') */
export function lightSprite(rad: number, color: Color): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = rad * 2;
  c.height = rad * 2;
  const g = c.getContext('2d')!;
  const img = g.createImageData(rad * 2, rad * 2);
  for (let y = 0; y < rad * 2; y++)
    for (let x = 0; x < rad * 2; x++) {
      const d = Math.hypot(x + 0.5 - rad, y + 0.5 - rad) / rad;
      if (d >= 1) continue;
      const k = Math.ceil(Math.pow(1 - d, 1.4) * 4) / 4;
      const i = (y * rad * 2 + x) * 4;
      img.data[i] = (color >> 16) & 255;
      img.data[i + 1] = (color >> 8) & 255;
      img.data[i + 2] = color & 255;
      img.data[i + 3] = Math.round(k * 255);
    }
  g.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------------
// balão dos sonhos (Expedições) e fenda do Rei Pesadelo (Chefão)
// ------------------------------------------------------------------

export function balloonSprite(): Sprite {
  const p = new PixelCanvas(30, 46);
  // gomos listrados
  for (let y = 1; y < 27; y++)
    for (let x = 1; x < 29; x++) {
      const nx = (x + 0.5 - 15) / 13.5;
      const ny = (y + 0.5 - 13) / 12.5;
      if (nx * nx + ny * ny > 1 && !(y > 18 && Math.abs(x - 15) < 13 - (y - 18) * 1.1)) continue;
      const gore = Math.floor((x - 15) / (3.2 * Math.sqrt(Math.max(0.15, 1 - ny * ny))) + 10) % 2;
      let c = gore ? 0xc8a8ff : 0xff9fd0;
      if (nx < -0.4 && ny < 0) c = lighter(c, 0.18);
      if (nx > 0.45) c = darker(c, 0.18);
      p.set(x, y, c);
    }
  p.star(15, 11, 3, 0xffe27a);
  p.set(15, 11, 0xffffff);
  // cordas e cesta
  for (const [x0, x1] of [[6, 10], [24, 20], [12, 13], [18, 17]]) p.line(x0, 26, x1, 36, 0x8a6a48);
  p.rect(9, 36, 12, 8, 0xb07a50);
  for (let x = 9; x < 21; x++) for (let y = 36; y < 44; y++) if ((x + y) % 3 === 0) p.set(x, y, 0x8a5a3c);
  p.rect(9, 36, 12, 1, 0xd8a070);
  p.ball(8, 40, 1.8, 2.2, 0xc8b090, { shine: false });
  p.outline(INK);
  return sprite(p, 15, 45);
}

export function riftSprite(): Sprite {
  const p = new PixelCanvas(30, 26);
  // rachadura no chão com o abismo vermelho
  p.ball(15, 17, 13, 6.5, 0x1a0812, { shine: false });
  p.ball(15, 17, 10, 4.5, 0x3a0a1a, { shine: false });
  p.ball(15, 18, 6, 2.6, 0x8a1030, { shine: false });
  p.ball(15, 18, 3, 1.3, 0xff3a5a, { shine: false });
  for (const [x, y, dx, dy] of [[2, 16, -2, 2], [28, 17, 2, 1], [9, 11, -1, -3], [22, 12, 1, -3]]) p.line(x, y, x + dx * 2, y + dy, 0x1a0812);
  // olhos e a ponta da coroa espiando
  p.set(11, 15, 0xffd23a).set(12, 15, 0xffd23a).set(18, 15, 0xffd23a).set(19, 15, 0xffd23a);
  for (const x of [11, 15, 19]) p.poly([[x - 1, 12], [x + 1, 12], [x, 8]], 0xffc23a);
  p.rect(10, 12, 11, 2, 0xffc23a);
  p.set(15, 9, 0xff3a5a);
  p.outline(INK);
  return sprite(p, 15, 24);
}

/** neve acumulada no topo de cada coluna do desenho */
function snowCap(p: PixelCanvas, maxY: number): void {
  for (let x = 0; x < p.w; x++)
    for (let y = 0; y < maxY; y++) {
      if (p.get(x, y) === null) continue;
      p.set(x, y, 0xf4f8ff);
      if (p.get(x, y + 1) !== null && (x * 7) % 3 !== 0) p.set(x, y + 1, 0xdce8f8);
      break;
    }
}

/** pinheiro de Natal com estrela, bolas e presentes */
export function xmasTreeSprite(): Sprite {
  const p = new PixelCanvas(38, 54);
  const G = 0x1e6a46;
  for (const [y0, hw, hh] of [[34, 17, 14], [24, 14, 12], [14, 11, 11], [6, 7, 9]]) {
    p.poly([[19, y0 - hh], [19 - hw, y0], [19 + hw, y0]], G);
    p.poly([[19, y0 - hh], [19 - hw, y0], [19, y0]], lighter(G, 0.14));
    for (let x = 19 - hw; x <= 19 + hw; x += 3) p.set(x, y0, darker(G, 0.2));
  }
  p.rect(16, 34, 6, 8, 0x6a4430);
  snowCap(p, 30);
  const r = rng(12);
  const BALLS = [0xff4a5a, 0xffe27a, 0x7ae0ff, 0xff9fd0, 0xffffff];
  for (let i = 0; i < 16; i++) {
    const y = 6 + Math.floor(r() * 26);
    const x = 19 + Math.round((r() - 0.5) * (y - 2) * 1.0);
    if (p.get(x, y) !== null && p.get(x, y) !== 0xf4f8ff) p.set(x, y, BALLS[i % BALLS.length]);
  }
  p.star(19, 2, 3, 0xffe27a);
  // presentes na base
  for (const [x, w, c, rb] of [[6, 8, 0xd84a5a, 0xffe27a], [24, 9, 0x4a7aff, 0xffffff], [15, 6, 0x3aa06a, 0xff4a5a]] as [number, number, Color, Color][]) {
    p.rect(x, 44, w, 8, c);
    p.rect(x + Math.floor(w / 2), 44, 1, 8, rb).rect(x, 47, w, 1, rb);
  }
  p.outline(INK);
  return sprite(p, 19, 53);
}
