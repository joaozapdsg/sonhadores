import { INK, PixelCanvas, bayer, darker, lighter, mix, rng, type Color } from './pixel';

// Personagens das cartas em pixel art (40×40) e cenários das camadas (60×48).

export const SPRITE = 40;
export const ART_W = 60;
export const ART_H = 48;

const WHITE = 0xffffff;
const SKIN = 0xffd2a8;
const BLUSH = 0xff8fa8;

function eyes2(p: PixelCanvas, x1: number, x2: number, y: number, h = 2): void {
  for (const x of [x1, x2]) {
    p.rect(x, y, 1, h, INK);
    p.set(x, y, 0x3a2a55);
  }
}

function starShape(p: PixelCanvas, cx: number, cy: number, r: number, c: Color): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (Math.PI / 5) * i;
    const rr = i % 2 === 0 ? r : r * 0.48;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  p.poly(pts, c);
  // luz no lado de cima/esquerda
  for (let y = Math.floor(cy - r); y <= cy; y++) {
    for (let x = Math.floor(cx - r); x <= cx; x++) {
      if (p.get(x, y) === c && (x + y) % 2 === 0) p.set(x, y, lighter(c, 0.12));
    }
  }
}

// ------------------------------------------------------------------
// criaturas
// ------------------------------------------------------------------

function carneirinho(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const W = 0xf6f0e4;
  const F = 0x3d3049;
  for (const [x, y] of [[12, 29], [16, 30], [24, 30], [28, 29]]) {
    p.rect(x, y, 3, 6, F);
    p.rect(x, y + 5, 3, 1, 0x241a2e);
  }
  p.ball(30, 23, 5, 5, W, { soft: true, shine: false });
  p.ball(22, 25, 11, 7, W, { soft: true, shine: false });
  p.ball(28, 17, 6, 6, W, { soft: true, shine: false });
  p.ball(20, 15, 7, 6, W, { soft: true, shine: false });
  p.ball(14, 21, 6, 6, W, { soft: true, shine: false });
  p.ball(34, 22, 2.5, 2.5, W, { soft: true, shine: false });
  // cachinhos da lã
  for (const [x, y] of [[18, 12], [24, 13], [29, 14], [26, 21], [20, 22], [31, 20], [24, 27], [17, 27]]) p.set(x, y, darker(W, 0.1));
  // cabeça
  p.ellipse(5, 19, 3, 1.6, F);
  p.ball(11, 22, 5.5, 6, F, { shine: false });
  p.ball(12, 15, 4, 3, W, { soft: true, shine: false });
  p.outline();
  p.rect(8, 21, 2, 2, WHITE);
  p.set(8, 22, INK);
  p.rect(12, 21, 2, 2, WHITE);
  p.set(12, 22, INK);
  p.set(8, 25, BLUSH);
  p.set(13, 25, BLUSH);
  p.set(10, 26, 0x241a2e);
  p.set(11, 26, 0x241a2e);
  return p;
}

function cavaleiro(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const PJ = 0x7fb2ff;
  const CAP = 0x4a6fd8;
  const STEEL = 0xcfd7ea;
  const GOLD = 0xffc93c;
  // pernas e pantufas
  p.rect(16, 31, 3, 4, PJ);
  p.rect(21, 31, 3, 4, PJ);
  p.ball(16.5, 35.5, 3, 1.6, 0xff9cc0, { shine: false });
  p.ball(23.5, 35.5, 3, 1.6, 0xff9cc0, { shine: false });
  // espada (atrás do braço)
  p.line(30, 29, 35, 13, 0xeef2ff);
  p.line(31, 29, 36, 13, 0xaeb8d4);
  p.set(36, 12, WHITE);
  // corpo
  p.ball(20, 26, 7.5, 7, PJ);
  for (const y of [22, 25, 28, 31]) {
    for (let x = 12; x <= 28; x++) {
      const c = p.get(x, y);
      if (c !== null && c !== WHITE) p.set(x, y, mix(c, WHITE, 0.55));
    }
  }
  p.set(20, 24, WHITE);
  p.set(20, 27, WHITE);
  // braços
  p.ball(27.5, 25, 2.5, 4, PJ, { shine: false });
  p.ball(28, 29, 2, 2, SKIN, { shine: false });
  p.rect(26, 27, 6, 1, GOLD);
  // cabeça
  p.ball(20, 15, 6.5, 6, SKIN);
  // touca de dormir
  p.poly([[13, 12], [27, 12], [26, 7], [21, 4], [31, 1], [33, 3], [24, 6]], CAP);
  p.rect(13, 11, 15, 2, 0xf1f4ff);
  p.ball(32.5, 2.5, 2, 2, WHITE, { shine: false });
  // escudo com lua
  p.ball(10.5, 26, 4.5, 5.5, STEEL);
  p.frameRect(8, 22, 1, 8, darker(STEEL, 0.1));
  p.outline();
  for (const [x, y] of [[10, 23], [9, 24], [9, 25], [9, 26], [10, 27], [11, 26]]) p.set(x, y, GOLD);
  eyes2(p, 17, 22, 15);
  p.set(16, 18, BLUSH);
  p.set(24, 18, BLUSH);
  p.set(20, 18, 0xb45a5a);
  p.set(19, 18, 0xb45a5a);
  return p;
}

function fada(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const WING = 0xc8ecff;
  const DRESS = 0xff8fd0;
  const HAIR = 0xffd56b;
  // asas
  p.ellipse(11, 15, 7, 8, WING).ellipse(29, 15, 7, 8, WING);
  p.ellipse(12, 26, 5, 5, WING).ellipse(28, 26, 5, 5, WING);
  for (const [x0, y0, x1, y1] of [[18, 18, 7, 9], [22, 18, 33, 9], [18, 22, 10, 28], [22, 22, 30, 28]]) p.line(x0, y0, x1, y1, lighter(WING, 0.08));
  // pernas
  p.line(18, 31, 18, 35, SKIN);
  p.line(22, 31, 22, 35, SKIN);
  // vestido
  p.poly([[20, 17], [12, 32], [28, 32]], DRESS);
  for (let y = 17; y <= 32; y++) for (let x = 21; x <= 28; x++) if (p.get(x, y) === DRESS && x > 20 + (y - 17) * 0.25) p.set(x, y, darker(DRESS, 0.1));
  p.rect(13, 31, 15, 1, lighter(DRESS, 0.12));
  // varinha e dente na mão
  p.line(25, 24, 32, 14, WHITE);
  p.rect(9, 23, 4, 3, 0xfffbea);
  p.set(9, 26, 0xfffbea);
  p.set(12, 26, 0xfffbea);
  // cabeça e cabelo
  p.ball(20, 13, 5.5, 5, SKIN);
  p.ball(20, 9.5, 6.5, 3.5, HAIR);
  p.ball(14.5, 13, 2, 3.5, HAIR, { shine: false });
  p.ball(25.5, 13, 2, 3.5, HAIR, { shine: false });
  p.ball(20, 5, 2.5, 2.5, HAIR);
  p.outline();
  starShape(p, 33, 12, 4, 0xfff07a);
  eyes2(p, 18, 22, 13);
  p.set(17, 15, BLUSH);
  p.set(23, 15, BLUSH);
  for (const [x, y] of [[6, 6], [35, 22], [4, 30], [36, 5]]) p.star(x, y, 2, 0xfff6c2);
  return p;
}

function chuva(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const CLOUD = 0xe9e0ff;
  // rastros das estrelas
  const trails: [number, number, number, number][] = [
    [4, 6, 13, 24],
    [16, 2, 26, 30],
    [27, 4, 34, 20],
  ];
  for (const [x0, y0, x1, y1] of trails) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      if (t < bayer(x, y) * 0.9) continue;
      const c = mix(0x8a6bff, 0xfff6c2, t);
      p.set(x, y, c);
      if (t > 0.5) p.set(x - 1, y, mix(c, 0x8a6bff, 0.4));
    }
  }
  // nuvem
  for (const [x, y, rx, ry] of [[10, 6, 6, 4], [20, 4, 7, 4], [31, 6, 6, 4], [16, 8, 6, 3], [26, 8, 6, 3]]) p.ball(x, y, rx, ry, CLOUD, { soft: true, shine: false });
  p.outline();
  starShape(p, 13, 26, 5, 0xffd84a);
  starShape(p, 26, 32, 6, 0xffd84a);
  starShape(p, 34, 21, 4, 0xffe27a);
  for (const [x, y] of [[6, 30], [36, 30], [20, 20], [3, 18]]) p.star(x, y, 2, 0xfff6c2);
  return p;
}

function dente(p: PixelCanvas, cx: number, cy: number): void {
  const T = 0xfffbea;
  p.poly([[cx - 5, cy + 3], [cx - 1, cy + 3], [cx - 3, cy + 8]], darker(T, 0.06));
  p.poly([[cx + 1, cy + 3], [cx + 5, cy + 3], [cx + 3, cy + 8]], darker(T, 0.06));
  p.rect(cx - 5, cy - 1, 10, 5, T);
  p.ball(cx - 2.5, cy - 1, 3, 3, T, { shine: false });
  p.ball(cx + 2.5, cy - 1, 3, 3, T, { shine: false });
  for (let y = cy - 3; y < cy + 4; y++) if (p.get(cx + 4, y) === T) p.set(cx + 4, y, darker(T, 0.08));
}

function dentes(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const spots: [number, number][] = [
    [12, 9],
    [28, 15],
    [15, 27],
  ];
  for (const [x, y] of spots) dente(p, x, y);
  p.outline();
  for (const [x, y] of spots) {
    p.set(x - 2, y, INK);
    p.set(x + 2, y, INK);
    p.set(x - 2, y - 1, WHITE);
    p.set(x + 2, y - 1, WHITE);
    p.rect(x - 1, y + 2, 3, 1, 0xc05a6a);
    p.set(x - 3, y + 1, BLUSH);
    p.set(x + 3, y + 1, BLUSH);
    // linhas de queda
    for (const dx of [-3, 0, 3]) p.line(x + dx, y - 9, x + dx, y - 6, 0x8a74c8);
  }
  return p;
}

function grito(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const G = 0xa77bff;
  // corpo de fantasma com barra ondulada
  for (let x = 9; x <= 31; x++) {
    const bottom = 31 + Math.round(Math.sin(x * 0.9) * 2);
    for (let y = 18; y <= bottom; y++) p.set(x, y, x > 24 ? darker(G, 0.1) : G);
  }
  p.ball(20, 17, 11, 11, G);
  p.ball(7.5, 21, 3, 3.5, G, { shine: false });
  p.ball(32.5, 21, 3, 3.5, G, { shine: false });
  p.outline();
  // boca e olhos
  p.ellipse(20, 23, 3.5, 5.5, 0x1a0a26);
  p.rect(19, 26, 3, 2, 0xff6b8a);
  p.ellipse(15, 13, 2, 3, INK).ellipse(25, 13, 2, 3, INK);
  p.set(14, 12, WHITE);
  p.set(24, 12, WHITE);
  // ondas de som
  const wave = 0xe6d2ff;
  for (const r of [15, 18]) {
    for (let a = -0.7; a <= 0.7; a += 0.05) {
      p.set(Math.round(20 - Math.cos(a) * r), Math.round(20 + Math.sin(a) * r), wave);
      p.set(Math.round(20 + Math.cos(a) * r), Math.round(20 + Math.sin(a) * r), wave);
    }
  }
  return p;
}

function monstro(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const WOOD = 0x7a5238;
  const M = 0x7b56b0;
  // guarda-roupa
  p.bevel(3, 3, 34, 34, WOOD, 1);
  p.rect(3, 3, 34, 2, darker(WOOD, 0.08));
  p.bevel(5, 6, 14, 30, lighter(WOOD, 0.05), 1);
  p.rect(20, 6, 15, 30, 0x0f0816);
  p.poly([[35, 6], [39, 4], [39, 38], [35, 36]], darker(WOOD, 0.05));
  p.ball(16, 21, 1.2, 1.2, 0xffc93c, { shine: false });
  // monstro saindo do escuro
  p.ball(27.5, 23, 9, 10, M);
  for (let y = 6; y < 36; y++) for (let x = 20; x < 35; x++) {
    const c = p.get(x, y);
    if (c !== null && c !== 0x0f0816 && y < 15 && bayer(x, y) > (y - 8) / 7) p.set(x, y, 0x0f0816);
  }
  p.poly([[21, 14], [23, 7], [25, 13]], 0xf1e3c6);
  p.poly([[30, 13], [33, 7], [34, 14]], 0xf1e3c6);
  // garras na porta
  for (const y of [14, 18, 22]) {
    p.ball(20.5, y, 2, 1.6, M, { shine: false });
    p.set(18, y, WHITE);
  }
  p.outline();
  p.ball(24.5, 19, 2.6, 2.6, 0xffe14d, { shine: false });
  p.ball(31, 19, 2.6, 2.6, 0xffe14d, { shine: false });
  p.rect(24, 18, 1, 3, INK);
  p.rect(31, 18, 1, 3, INK);
  p.ellipse(27.5, 26, 5, 2.5, 0x1a0a22);
  for (const x of [24, 26, 29, 31]) p.set(x, 25, WHITE);
  p.set(25, 27, WHITE);
  p.set(30, 27, WHITE);
  return p;
}

function gato(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const C = 0x5fc8bb;
  const S = darker(C, 0.2);
  // cauda em espiral
  for (let t = 0; t < 1; t += 0.04) {
    const a = t * Math.PI * 1.6;
    p.ball(31 + Math.cos(a) * (6 - t * 3), 22 - Math.sin(a) * (6 - t * 3) - t * 4, 1.8, 1.8, t > 0.5 ? S : C, { shine: false });
  }
  p.ball(23, 28, 9, 6, C);
  for (const x of [20, 24, 28]) p.line(x, 23, x - 1, 27, S);
  p.ball(28.5, 33.5, 2, 1.5, C, { shine: false });
  p.ball(17.5, 33.5, 2, 1.5, C, { shine: false });
  // cabeça
  p.poly([[9, 13], [11, 4], [16, 10]], C);
  p.poly([[19, 10], [24, 4], [26, 13]], C);
  p.set(11, 7, 0xff9fb5).set(12, 8, 0xff9fb5).set(24, 7, 0xff9fb5).set(23, 8, 0xff9fb5);
  p.ball(17.5, 17, 9, 7.5, C);
  p.line(15, 10, 16, 12, S);
  p.line(18, 10, 18, 12, S);
  p.line(21, 10, 20, 12, S);
  p.outline();
  // olhos com pupila de fenda
  p.ellipse(13.5, 15, 2.2, 2.6, 0xfff36b).ellipse(21.5, 15, 2.2, 2.6, 0xfff36b);
  p.rect(13, 13, 1, 5, INK);
  p.rect(21, 13, 1, 5, INK);
  // sorriso enorme
  for (let x = 10; x <= 25; x++) {
    const k = (x - 17.5) / 7.5;
    const yTop = Math.round(19 + k * k * -2.5 + 1);
    const yBot = Math.round(21 + (1 - k * k) * 2);
    for (let y = yTop; y <= yBot; y++) p.set(x, y, WHITE);
    p.set(x, yBot + 1, INK);
    if (x % 2 === 0) p.set(x, yTop + 1, 0xd8f4f0);
  }
  p.line(10, 20, 25, 20, 0xc9ece6);
  // o corpo some aos poucos (o gato está desaparecendo)
  for (let y = 0; y < SPRITE; y++) for (let x = 27; x < SPRITE; x++) if (p.get(x, y) !== null && bayer(x, y) < (x - 27) / 12) p.set(x, y, null);
  return p;
}

function aranha(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const B = 0x4a3a5e;
  const LEG = 0x2a2036;
  // fio da teia vindo do teto
  for (let y = 0; y < 12; y++) p.set(20, y, 0xd8d0e8);
  // pernas articuladas
  const legs: [number, number, number, number, number, number][] = [
    [15, 20, 7, 12, 2, 22],
    [15, 23, 5, 20, 1, 30],
    [16, 26, 8, 28, 4, 36],
    [17, 28, 12, 33, 10, 38],
  ];
  for (const [x0, y0, x1, y1, x2, y2] of legs) {
    for (const s of [1, -1]) {
      const m = (x: number) => (s === 1 ? x : 40 - x);
      p.line(m(x0), y0, m(x1), y1, LEG).line(m(x1), y1, m(x2), y2, LEG);
      p.line(m(x0), y0 + 1, m(x1), y1 + 1, darker(LEG, 0.05));
      p.set(m(x1), y1, lighter(LEG, 0.15));
    }
  }
  // abdômen listrado e cabeça
  p.ball(20, 27, 8, 7, B);
  for (const y of [24, 28, 31]) for (let x = 13; x <= 27; x++) if (p.get(x, y) !== null && p.get(x, y) !== LEG) p.set(x, y, mix(p.get(x, y)!, 0xb080ff, 0.35));
  p.ball(20, 17, 5.5, 4.5, lighter(B, 0.04));
  // presas
  p.poly([[17, 20], [19, 20], [18, 23]], 0xf1e3c6);
  p.poly([[21, 20], [23, 20], [22, 23]], 0xf1e3c6);
  p.outline();
  // oito olhos
  for (const [x, y, big] of [[17, 15, 1], [22, 15, 1], [16, 17, 0], [23, 17, 0], [18, 13, 0], [21, 13, 0], [19, 17, 0], [20, 17, 0]] as [number, number, number][]) {
    p.set(x, y, 0xff4a5a);
    if (big) p.set(x + 1, y, 0xff4a5a).set(x, y - 1, 0xffb0b8);
  }
  // teia pendurada na perna
  for (let k = 0; k < 6; k++) p.set(31 + k, 31 - (k % 2), 0xe8e8f0);
  return p;
}

function poste(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const IRON = 0x3a3044;
  // base e haste torta
  p.bevel(13, 34, 14, 4, IRON, 1);
  p.rect(15, 32, 10, 2, lighter(IRON, 0.05));
  for (let y = 12; y < 32; y++) {
    const off = Math.round(Math.sin(y * 0.18) * 1.2);
    p.rect(18 + off, y, 4, 1, IRON);
    p.set(18 + off, y, lighter(IRON, 0.12));
    p.set(21 + off, y, darker(IRON, 0.1));
  }
  // anéis ornamentais
  p.rect(16, 24, 8, 2, lighter(IRON, 0.08));
  p.rect(17, 18, 6, 1, lighter(IRON, 0.08));
  // braço curvo e lanterna
  for (let t = 0; t <= 1; t += 0.05) p.set(21 + t * 9, 12 - Math.sin(t * Math.PI) * 4, IRON);
  p.poly([[25, 14], [35, 14], [30, 10]], 0x2a2033);
  p.rect(26, 14, 8, 8, 0x1f3a2a);
  p.frameRect(26, 14, 8, 8, IRON);
  p.rect(25, 22, 10, 2, IRON);
  p.outline();
  // luz verde fraca piscando
  p.ball(30, 18, 2.5, 3, 0xb6ff8a, { shine: false });
  p.set(30, 17, 0xefffd6);
  for (let i = 0; i < 4; i++) p.set(27 + i * 2, 25 + (i % 2) * 2, 0x9dff7a);
  // corvo no topo
  p.ball(19, 9, 3, 2.5, 0x140c1c, { shine: false });
  p.ball(17, 7, 2, 2, 0x140c1c, { shine: false });
  p.set(15, 7, 0x6a5a40).set(17, 6, 0xff4a5a);
  return p;
}

function sonambulo(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const PJ = 0xe8dcc0;
  const NIGHT = 0x9a8ad0;
  // pernas descalças
  p.rect(15, 30, 3, 6, PJ).rect(22, 30, 3, 6, PJ);
  p.ball(16.5, 36, 2.5, 1.3, SKIN, { shine: false }).ball(23.5, 36, 2.5, 1.3, SKIN, { shine: false });
  // camisolão
  p.poly([[13, 16], [27, 16], [29, 31], [11, 31]], PJ);
  for (let y = 16; y < 31; y++) for (let x = 20; x < 30; x++) if (p.get(x, y) === PJ && x > 21) p.set(x, y, darker(PJ, 0.08));
  for (const y of [20, 24, 28]) p.set(20, y, 0xc8b890);
  // braços esticados para frente
  p.rect(6, 17, 8, 3, PJ).rect(26, 17, 8, 3, PJ);
  p.ball(5, 18.5, 2, 2, SKIN, { shine: false }).ball(35, 18.5, 2, 2, SKIN, { shine: false });
  // cabeça com touca comprida
  p.ball(20, 11, 5.5, 5.5, SKIN);
  p.poly([[14, 9], [26, 9], [24, 4], [17, 3], [8, 12], [9, 14]], NIGHT);
  p.rect(14, 8, 12, 2, lighter(NIGHT, 0.12));
  p.ball(8, 13, 2, 2, 0xffffff, { shine: false });
  // ursinho arrastado pela mão
  p.ball(36, 25, 2.5, 3, 0xc58b5b, { shine: false });
  p.ball(36, 21, 2, 2, 0xc58b5b, { shine: false });
  p.line(35, 20, 35, 23, 0xc58b5b);
  p.outline();
  // olhos abertos e vidrados
  p.rect(17, 11, 2, 2, 0xffffff).rect(22, 11, 2, 2, 0xffffff);
  p.set(18, 12, 0x9a8ad0).set(23, 12, 0x9a8ad0);
  p.rect(19, 15, 2, 1, 0xb45a5a);
  // "zzz"
  for (const [x, y] of [[27, 4], [31, 1]]) p.rect(x, y, 3, 1, 0xe6dcff).set(x + 1, y + 1, 0xe6dcff).rect(x, y + 2, 3, 1, 0xe6dcff);
  return p;
}

function areia(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const GLASS = 0xcfe8f0;
  const SAND = 0xf0d58a;
  // ampulheta
  p.bevel(10, 4, 20, 3, 0x9a6a48, 1);
  p.bevel(10, 33, 20, 3, 0x9a6a48, 1);
  p.rect(11, 7, 2, 26, 0x7a5238).rect(27, 7, 2, 26, 0x7a5238);
  p.poly([[14, 7], [26, 7], [21, 19], [19, 19]], GLASS);
  p.poly([[19, 21], [21, 21], [26, 33], [14, 33]], GLASS);
  p.rect(19, 19, 2, 2, GLASS);
  // areia caindo e acumulada
  p.poly([[16, 11], [24, 11], [21, 18], [19, 18]], SAND);
  p.poly([[20, 25], [25, 32], [15, 32]], SAND);
  p.line(20, 19, 20, 25, SAND);
  // brilho do vidro
  p.line(15, 8, 18, 15, 0xffffff).line(16, 31, 18, 26, 0xffffff);
  p.outline();
  // grãos mágicos espalhados
  const r = rng(5);
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const d = 13 + r() * 6;
    const x = 20 + Math.cos(a) * d;
    const y = 20 + Math.sin(a) * d * 0.9;
    if (r() < 0.3) p.star(Math.round(x), Math.round(y), 2, 0xfff0b0);
    else p.set(x, y, r() < 0.5 ? SAND : 0xffffff);
  }
  return p;
}

const CREATURES: Record<string, () => PixelCanvas> = { carneirinho, cavaleiro, fada, chuva, dentes, grito, monstro, gato, aranha, poste, sonambulo, areia };

const spriteCache = new Map<string, PixelCanvas>();
export function creatureSprite(id: string): PixelCanvas {
  let s = spriteCache.get(id);
  if (!s) {
    s = (CREATURES[id] ?? carneirinho)();
    spriteCache.set(id, s);
  }
  return s;
}

// ------------------------------------------------------------------
// cenários das camadas
// ------------------------------------------------------------------

export function layerBackdrop(layer: 'sonho' | 'pesadelo' | 'lucida', seed = 1): PixelCanvas {
  const p = new PixelCanvas(ART_W, ART_H);
  const r = rng(seed * 7919 + layer.length);

  if (layer === 'sonho') {
    p.vgrad(0, 0, ART_W, ART_H, [0x1e1b55, 0x352c85, 0x5f4bb8, 0x9a7ddf, 0xcbb0f2]);
    for (let i = 0; i < 22; i++) p.star(Math.floor(r() * ART_W), Math.floor(r() * 26), r() < 0.2 ? 2 : 1, r() < 0.5 ? 0xffffff : 0xfff1b0);
    p.glow(47, 10, 13, 0xfff1c4, 0.45);
    p.ball(47, 10, 5.5, 5.5, 0xfff1c4, { soft: true, shine: false });
    p.set(45, 9, darker(0xfff1c4, 0.08)).set(49, 12, darker(0xfff1c4, 0.08)).set(48, 8, darker(0xfff1c4, 0.06));
    // "zZz" flutuando
    for (const [x, y] of [[8, 8], [13, 4]]) {
      p.rect(x, y, 3, 1, 0xe6dcff).set(x + 1, y + 1, 0xe6dcff).rect(x, y + 2, 3, 1, 0xe6dcff);
    }
    // castelo de nuvens ao longe
    const cast = 0x8a72d0;
    p.rect(20, 24, 4, 12, cast).rect(27, 20, 5, 16, cast).rect(35, 26, 4, 10, cast).rect(18, 32, 24, 6, cast);
    p.poly([[19, 24], [25, 24], [22, 19]], cast).poly([[26, 20], [33, 20], [29.5, 14]], cast).poly([[34, 26], [40, 26], [37, 21]], cast);
    p.set(29, 24, 0xffe9a8).set(22, 28, 0xffe9a8).set(37, 29, 0xffe9a8);
    // cortinas laterais com dobras e prendedor dourado
    const CUR = 0x6a3fa8;
    for (const side of [0, 1]) {
      for (let y = 0; y < ART_H; y++) {
        const wTop = 7 - Math.min(4, Math.max(0, (y - 18) * 0.5)) + Math.max(0, (y - 30) * 0.35);
        for (let x = 0; x < wTop; x++) {
          const fold = Math.floor(x + Math.sin(y * 0.3) * 0.5) % 3;
          const col = fold === 0 ? lighter(CUR, 0.08) : fold === 1 ? CUR : darker(CUR, 0.1);
          p.set(side ? ART_W - 1 - x : x, y, col);
        }
      }
      p.rect(side ? ART_W - 6 : 1, 22, 5, 2, 0xffc93c);
    }
    p.rect(0, 0, ART_W, 2, darker(CUR, 0.15));
    for (let x = 2; x < ART_W; x += 4) p.set(x, 2, 0xffc93c);
    // estrelas penduradas em fios
    for (const [x, len] of [[14, 9], [44, 6], [52, 12]]) {
      for (let y = 2; y < len; y++) p.set(x, y, 0xcfc4f0);
      p.star(x, len + 1, 2, 0xffe27a);
    }
    // colinas de nuvem
    for (let i = 0; i < 9; i++) p.ball(i * 8 - 2 + r() * 3, 44 + r() * 2, 7 + r() * 3, 5, 0xe8dcff, { soft: true, shine: false });
    for (let i = 0; i < 8; i++) p.ball(i * 9 + 2, 48, 6 + r() * 2, 4, 0xf7f1ff, { soft: true, shine: false });
  } else if (layer === 'pesadelo') {
    p.vgrad(0, 0, ART_W, ART_H, [0x07040c, 0x140a22, 0x2a1240, 0x42184c, 0x5a2050]);
    // papel de parede damasco descascando
    for (let y = 2; y < 30; y += 6) for (let x = (y / 6) % 2 === 0 ? 2 : 5; x < ART_W; x += 6) {
      const c = 0x2e1638;
      p.set(x, y, c).set(x - 1, y + 1, c).set(x + 1, y + 1, c).set(x, y + 2, c);
    }
    // janela rachada com a lua vermelha
    p.rect(38, 5, 16, 18, 0x1a0c14);
    p.vgrad(39, 6, 14, 16, [0x2a0a1a, 0x4a1020]);
    p.ball(47, 12, 4, 4, 0xd84a4a, { shine: false, soft: true });
    p.rect(45, 6, 1, 16, 0x1a0c14).rect(39, 13, 14, 1, 0x1a0c14);
    p.line(40, 7, 44, 12, 0xc8b8c8).line(44, 12, 42, 18, 0xc8b8c8).line(44, 12, 50, 15, 0xc8b8c8);
    p.rect(37, 22, 18, 2, 0x2e1e28);
    // gotas escorrendo do topo
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(r() * ART_W);
      const len = 3 + Math.floor(r() * 10);
      p.rect(x, 0, 2, len, 0x050208);
      p.ball(x + 1, len, 1.6, 1.8, 0x050208, { shine: false });
    }
    // olhos no escuro
    for (let i = 0; i < 4; i++) {
      const x = 4 + Math.floor(r() * (ART_W - 10));
      const y = 6 + Math.floor(r() * 16);
      const c = r() < 0.5 ? 0xffe14d : 0xff5a6e;
      p.rect(x, y, 2, 1, c).rect(x + 4, y, 2, 1, c);
    }
    // árvores secas no horizonte
    for (const x of [6, 51]) {
      p.rect(x, 26, 2, 22, 0x0a0510);
      p.line(x + 1, 32, x - 4, 27, 0x0a0510).line(x + 1, 30, x + 6, 24, 0x0a0510).line(x, 36, x - 3, 33, 0x0a0510);
    }
    // névoa
    for (let y = 34; y < ART_H; y++) for (let x = 0; x < ART_W; x++) {
      const t = (y - 34) / 14;
      if (t * 0.7 > bayer(x + 2, y)) p.set(x, y, mix(p.get(x, y) ?? 0, 0x8a4fc0, 0.35));
    }
    p.glow(30, 46, 18, 0x9d5cff, 0.35);
  } else {
    p.vgrad(0, 0, ART_W, ART_H, [0x0a1a2c, 0x123a52, 0x1d6a78, 0x36a39a, 0x8fe0d2]);
    // redemoinho
    for (let t = 0; t < 1; t += 0.004) {
      for (let arm = 0; arm < 3; arm++) {
        const a = arm * ((Math.PI * 2) / 3) + t * Math.PI * 4;
        const rr = t * 26;
        const x = 30 + Math.cos(a) * rr;
        const y = 22 + Math.sin(a) * rr * 0.75;
        if (t > bayer(Math.round(x), Math.round(y)) * 0.6) p.set(x, y, mix(0xb9fff5, 0x36a39a, t));
      }
    }
    p.glow(30, 22, 10, 0xe8fffb, 0.6);
    for (let i = 0; i < 16; i++) p.star(Math.floor(r() * ART_W), Math.floor(r() * ART_H), 1, 0xd9fff9);
    // portas e relógios flutuando no redemoinho
    const door = (x: number, y: number) => {
      p.bevel(x, y, 7, 11, 0x2f8d82, 1);
      p.rect(x + 2, y + 2, 3, 7, 0x0b2a33);
      p.set(x + 5, y + 6, 0xffd36b);
    };
    door(5, 8);
    door(48, 28);
    for (const [cx, cy] of [[50, 8], [9, 34]]) {
      p.ball(cx, cy, 4, 4, 0xe8fffb, { shine: false });
      p.frameRect(cx - 4, cy - 1, 1, 2, 0x2f8d82);
      p.set(cx, cy - 2, 0x0b2a33).set(cx, cy - 1, 0x0b2a33).set(cx + 1, cy, 0x0b2a33).set(cx + 2, cy, 0x0b2a33);
    }
  }
  return p;
}
