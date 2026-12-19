import type { Layer, Side } from '../sim/types';
import { INK, PixelCanvas, bayer, darker, mix, type Color } from './pixel';

export const TEAM: Record<Side, { line: Color; light: Color }> = {
  player: { line: 0x1f56d8, light: 0x6fb2ff },
  enemy: { line: 0xc0213f, light: 0xff7a8e },
};

// ------------------------------------------------------------------
// Lamparinas
// ------------------------------------------------------------------

export function lampSprite(layer: Layer, side: Side, dead: boolean): HTMLCanvasElement {
  const p = new PixelCanvas(22, 30);
  const team = TEAM[side];
  if (layer === 'sonho') {
    // abajur: base torneada, haste, cúpula plissada com franja
    p.ball(11, 27, 7, 2.5, 0xb88a64, { shine: false });
    p.rect(5, 26, 13, 1, team.line);
    p.ball(11, 24, 3, 2, 0xd8b48a, { shine: false });
    p.rect(10, 13, 3, 11, 0xe8d2b0);
    p.rect(12, 13, 1, 11, 0xc8aa84);
    p.rect(9, 18, 5, 1, 0xc8aa84);
    const shade = dead ? 0x8f8a9a : 0xfff0d2;
    p.poly([[3, 13], [19, 13], [16, 3], [6, 3]], shade);
    for (let x = 4; x < 19; x += 3) p.line(x, 13, x + (11 - x) * 0.25, 4, darker(shade, 0.06));
    p.rect(3, 12, 17, 2, team.line);
    p.rect(6, 3, 11, 1, team.light);
    for (let x = 4; x < 19; x += 2) p.set(x, 14, team.light);
    if (!dead) {
      for (let x = 5; x < 18; x++) for (let y = 4; y < 12; y++) if (p.get(x, y) !== null && bayer(x, y) < 0.28) p.set(x, y, 0xffe9a8);
      p.ball(11, 13, 2, 1, 0xffffe0, { shine: false });
    }
  } else {
    // lanterna: argola, telhado rebitado, vidro rachado, chama verde
    p.ellipse(11, 2, 2, 2, 0x2a2033);
    p.set(11, 2, null);
    p.poly([[2, 9], [20, 9], [11, 3]], 0x3a2e44);
    for (const x of [5, 11, 17]) p.set(x, 8, 0x8a7a90);
    p.rect(3, 9, 17, 2, 0x2a2033);
    for (const x of [4, 18]) p.rect(x, 11, 1, 13, team.line);
    p.rect(11, 11, 1, 13, darker(team.line, 0.1));
    p.rect(5, 11, 6, 13, dead ? 0x3a3446 : 0x1f3a2a);
    p.rect(12, 11, 6, 13, dead ? 0x34303e : 0x1a3224);
    if (!dead) {
      p.ball(11, 18, 3, 4.5, 0xb6ff8a, { shine: false });
      p.ball(11, 19, 1.5, 2.5, 0xefffd6, { shine: false });
      for (let y = 11; y < 24; y++) for (let x = 5; x < 18; x++) {
        const c = p.get(x, y);
        if (c !== null && c !== team.line && bayer(x, y) < 0.15) p.set(x, y, mix(c, 0xb6ff8a, 0.5));
      }
    }
    // rachadura no vidro
    p.line(6, 13, 9, 17, 0xc8d8c8).line(9, 17, 8, 21, 0xc8d8c8);
    p.rect(2, 24, 19, 3, 0x2a2033);
    p.rect(3, 24, 17, 1, team.light);
    p.rect(4, 27, 2, 2, 0x2a2033).rect(17, 27, 2, 2, 0x2a2033);
  }
  p.outline(INK);
  if (dead) for (let i = 0; i < p.px.length; i++) if (p.px[i] !== null && p.px[i] !== INK) p.px[i] = mix(p.px[i]!, 0x555566, 0.65);
  return p.toCanvas();
}

// ------------------------------------------------------------------
// tropas (sprites pequenos; contorno na cor do time)
// ------------------------------------------------------------------

type Mini = (p: PixelCanvas) => void;
const SK = 0xffd2a8;

const MINIS: Record<string, [number, number, Mini]> = {
  carneirinho: [
    12, 10,
    (p) => {
      for (const x of [3, 5, 7, 9]) p.rect(x, 7, 1, 2, 0x3d3049);
      p.ball(7, 5, 4.5, 3.5, 0xf6f0e4, { soft: true, shine: false });
      p.ball(5, 3, 3, 2.5, 0xf6f0e4, { soft: true, shine: false });
      p.ball(2.5, 5, 2.2, 2.2, 0x3d3049, { shine: false });
      p.set(2, 4, 0xffffff);
    },
  ],
  cavaleiro: [
    12, 15,
    (p) => {
      p.rect(4, 12, 2, 2, 0x7fb2ff).rect(7, 12, 2, 2, 0x7fb2ff);
      p.ball(6.5, 9.5, 3.5, 3.5, 0x7fb2ff, { shine: false });
      p.rect(3, 9, 7, 1, 0xe6efff);
      p.ball(6.5, 5, 3, 3, SK, { shine: false });
      p.poly([[3, 4], [10, 4], [9, 1], [12, 0]], 0x4a6fd8);
      p.ball(2, 9, 2, 2.5, 0xcfd7ea, { shine: false });
      p.line(10, 11, 11, 6, 0xeef2ff);
      p.set(5, 5, INK).set(8, 5, INK);
    },
  ],
  fada: [
    13, 13,
    (p) => {
      p.ellipse(3, 5, 3, 4, 0xc8ecff).ellipse(10, 5, 3, 4, 0xc8ecff);
      p.poly([[6.5, 5], [3, 11], [10, 11]], 0xff8fd0);
      p.ball(6.5, 4, 2.5, 2.5, SK, { shine: false });
      p.ball(6.5, 2, 3, 1.6, 0xffd56b, { shine: false });
      p.set(11, 2, 0xfff07a).set(12, 1, 0xfff07a);
      p.set(5, 4, INK).set(8, 4, INK);
    },
  ],
  dentes: [
    7, 8,
    (p) => {
      p.rect(1, 1, 5, 4, 0xfffbea);
      p.set(1, 1, null).set(5, 1, null);
      p.rect(1, 5, 2, 2, 0xf0ead6).rect(4, 5, 2, 2, 0xf0ead6);
      p.set(2, 3, INK).set(4, 3, INK);
    },
  ],
  monstro: [
    15, 15,
    (p) => {
      p.poly([[3, 5], [4, 0], [6, 4]], 0xf1e3c6);
      p.poly([[9, 4], [11, 0], [12, 5]], 0xf1e3c6);
      p.ball(7.5, 8.5, 6, 6, 0x7b56b0);
      p.rect(4, 6, 2, 2, 0xffe14d).rect(9, 6, 2, 2, 0xffe14d);
      p.set(5, 7, INK).set(10, 7, INK);
      p.rect(5, 10, 6, 2, 0x1a0a22);
      p.set(6, 10, 0xffffff).set(9, 10, 0xffffff);
    },
  ],
  gato: [
    13, 12,
    (p) => {
      p.ball(8, 8.5, 4, 3, 0x5fc8bb, { shine: false });
      p.poly([[2, 3], [3, 0], [5, 2]], 0x5fc8bb);
      p.poly([[7, 2], [9, 0], [10, 3]], 0x5fc8bb);
      p.ball(6, 4.5, 4, 3.5, 0x5fc8bb, { shine: false });
      p.set(4, 4, 0xfff36b).set(8, 4, 0xfff36b);
      p.rect(3, 6, 6, 1, 0xffffff);
      p.line(11, 8, 12, 5, 0x3f9f94);
    },
  ],
  aranha: [
    15, 11,
    (p) => {
      for (const [x0, y0, x1, y1] of [[4, 5, 0, 2], [4, 6, 0, 9], [5, 7, 2, 10], [10, 5, 14, 2], [10, 6, 14, 9], [9, 7, 12, 10]]) p.line(x0, y0, x1, y1, 0x2a2030);
      p.ball(7.5, 6, 4, 3.5, 0x5a4a6e);
      p.ball(7.5, 3, 2.5, 2, 0x5a4a6e, { shine: false });
      p.set(6, 3, 0xff4a5a).set(9, 3, 0xff4a5a).set(7, 2, 0xff4a5a).set(8, 2, 0xff4a5a);
      p.rect(6, 7, 3, 1, 0xd8a0ff);
    },
  ],
  poste: [
    11, 19,
    (p) => {
      p.rect(4, 6, 3, 12, 0x3a3044);
      p.rect(2, 17, 7, 2, 0x2a2033);
      p.poly([[1, 6], [10, 6], [5.5, 1]], 0x2a2033);
      p.rect(3, 4, 5, 3, 0x1f3a2a);
      p.ball(5.5, 5, 1.5, 1.5, 0xb6ff8a, { shine: false });
      p.rect(3, 11, 5, 1, 0x5a4e66);
    },
  ],
  sonambulo: [
    13, 17,
    (p) => {
      p.rect(4, 13, 2, 3, 0xd8c8a8).rect(7, 13, 2, 3, 0xd8c8a8);
      p.ball(6.5, 10, 4, 4.5, 0xe8dcc0, { shine: false });
      p.rect(2, 8, 11, 2, 0xe8dcc0);
      p.ball(12, 9, 1.5, 1.5, SK, { shine: false });
      p.ball(1, 9, 1.5, 1.5, SK, { shine: false });
      p.ball(6.5, 4.5, 3, 3, SK, { shine: false });
      p.poly([[3, 3], [10, 3], [8, 0], [12, 1]], 0x9a8ad0);
      p.rect(5, 4, 1, 1, INK).rect(8, 4, 1, 1, INK);
      p.rect(4, 11, 5, 1, 0xc8b890);
    },
  ],
};

const miniCache = new Map<string, HTMLCanvasElement>();

/** sprite da tropa com contorno do time; flip vira para a esquerda */
export function unitSprite(cardId: string, side: Side, flip: boolean): HTMLCanvasElement {
  const key = `${cardId}-${side}-${flip}`;
  let c = miniCache.get(key);
  if (!c) {
    const [w, h, draw] = MINIS[cardId] ?? MINIS.carneirinho;
    const inner = new PixelCanvas(w, h);
    draw(inner);
    const p = new PixelCanvas(w + 2, h + 2);
    p.blit(inner, 1, 1, flip);
    p.outline(TEAM[side].line);
    c = p.toCanvas();
    miniCache.set(key, c);
  }
  return c;
}

