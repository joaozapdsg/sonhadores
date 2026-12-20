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

// ---------------- cartas novas ----------------

/** Caixa de Música: caixinha aberta, bailarina girando e notas no ar */
function caixa(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const WOOD = 0xc0704a;
  // tampa aberta com espelho
  p.poly([[9, 18], [31, 18], [29, 6], [11, 6]], darker(WOOD, 0.1));
  p.poly([[12, 16], [28, 16], [27, 8], [13, 8]], 0xbfe0ff);
  p.line(14, 9, 17, 15, 0xffffff).line(16, 9, 18, 13, 0xeaf6ff);
  // caixa
  p.bevel(8, 22, 24, 12, WOOD, 1);
  p.rect(8, 22, 24, 2, lighter(WOOD, 0.15));
  p.rect(8, 27, 24, 1, 0xffd25a);
  p.ball(20, 30, 2, 1.6, 0xffd25a, { shine: false });
  for (const x of [11, 29]) p.ball(x, 31, 1.4, 1.4, 0xffd25a, { shine: false });
  // manivela
  p.rect(32, 26, 3, 1, 0xb8b0c8).rect(34, 23, 1, 4, 0xb8b0c8).ball(34.5, 22, 1.4, 1.4, 0xff8fb6, { shine: false });
  // bailarina
  p.rect(19, 15, 2, 7, 0xffd2a8);
  p.poly([[15, 17], [25, 17], [22, 14], [18, 14]], 0xff9fc8);
  p.rect(17, 17, 6, 1, 0xffc8e0);
  p.ball(20, 11, 2, 2, 0xffd2a8, { shine: false });
  p.ball(20, 9, 1.6, 1.2, 0x7a4a30, { shine: false });
  p.line(21, 13, 25, 9, 0xffd2a8).line(19, 13, 16, 10, 0xffd2a8);
  p.outline();
  // notas musicais
  for (const [x, y, c] of [[6, 10, 0xffe27a], [33, 12, 0xc8b6ff], [5, 20, 0xc8b6ff], [35, 4, 0xffe27a]] as [number, number, number][]) {
    p.rect(x, y, 2, 2, c).rect(x + 1, y - 4, 1, 4, c).set(x + 2, y - 4, c).set(x + 3, y - 3, c);
  }
  return p;
}

/** Avião de Papel: dobrado, rasgando o céu com rastro de estrelas */
function aviao(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const PAPER = 0xf4f6ff;
  p.poly([[6, 26], [34, 12], [18, 30]], PAPER);
  p.poly([[34, 12], [18, 30], [20, 22]], 0xc8d0ec);
  p.poly([[34, 12], [14, 24], [20, 22]], 0xdfe4f8);
  p.line(6, 26, 34, 12, 0xffffff);
  p.line(20, 22, 18, 30, 0x9aa4c8);
  // linhas do caderno
  for (let i = 0; i < 3; i++) p.line(12 + i * 5, 25 - i * 2, 15 + i * 5, 24 - i * 2, 0x9ab8f0);
  p.set(24, 19, 0xff7a9a);
  p.outline();
  // rastro de estrelinhas
  for (const [x, y, sz] of [[4, 31, 2], [9, 34, 1], [2, 36, 1], [12, 31, 1]] as [number, number, 1 | 2][]) p.star(x, y, sz, 0xffe27a);
  for (let i = 0; i < 6; i++) p.set(5 + i * 2, 30 - i, 0xeaf2ff);
  return p;
}

/** Sombra Gulosa: vulto roxo de boca enorme, engolindo carneirinhos */
function sombra(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const S = 0x3a2460;
  p.ball(20, 20, 13, 14, S, { soft: true, shine: false });
  // cauda esfiapada
  for (let i = 0; i < 6; i++) p.poly([[9 + i * 4, 30], [13 + i * 4, 30], [11 + i * 4, 37 - (i % 2) * 3]], S);
  p.ball(16, 14, 6, 6, lighter(S, 0.12), { shine: false });
  // olhos e boca
  p.ball(14, 15, 2.6, 2.2, 0xffe27a, { shine: false });
  p.ball(25, 15, 2.6, 2.2, 0xffe27a, { shine: false });
  p.rect(14, 14, 1, 3, 0x140c22).rect(25, 14, 1, 3, 0x140c22);
  p.poly([[11, 21], [29, 21], [26, 29], [14, 29]], 0x140c22);
  for (let x = 12; x < 29; x += 3) p.poly([[x, 21], [x + 2, 21], [x + 1, 24]], 0xffffff);
  p.outline();
  // carneirinho sendo engolido
  p.ball(20, 27, 3, 2, 0xf6f0e4, { shine: false });
  p.ball(23, 27, 1.4, 1.6, 0x3a2e48, { shine: false });
  // "Zs" roubados voando
  for (const [x, y] of [[5, 8], [33, 6], [35, 22]]) {
    p.rect(x, y, 3, 1, 0xc8b6ff).set(x + 1, y + 1, 0xc8b6ff).rect(x, y + 2, 3, 1, 0xc8b6ff);
  }
  return p;
}

/** Boneca de Porcelana: rosto rachado, vestido rendado, olhos que seguem */
function boneca(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const PORC = 0xf8ece8;
  // vestido
  p.poly([[14, 20], [26, 20], [31, 35], [9, 35]], 0x8a3a5a);
  p.rect(9, 33, 22, 2, 0xf4e4e0);
  for (let x = 9; x < 31; x += 2) p.set(x, 35, 0xf4e4e0);
  p.rect(16, 20, 8, 3, 0xf4e4e0);
  p.rect(13, 21, 2, 7, PORC).rect(25, 21, 2, 7, PORC);
  // cabeça
  p.ball(20, 13, 7, 7, PORC, { shine: false });
  // cabelo cacheado
  for (const [x, y] of [[13, 9], [27, 9], [12, 14], [28, 14], [14, 6], [26, 6], [20, 5]]) p.ball(x, y, 2.6, 2.6, 0x5a3424, { shine: false });
  p.rect(14, 5, 12, 2, 0x5a3424);
  p.rect(17, 4, 6, 2, 0xc8304a);
  // rosto
  p.ball(17, 13, 1.6, 1.8, 0x3a2a6a, { shine: false });
  p.ball(23, 13, 1.6, 1.8, 0x3a2a6a, { shine: false });
  p.set(17, 12, 0xffffff).set(23, 12, 0xffffff);
  p.set(15, 16, 0xffb0c0).set(25, 16, 0xffb0c0);
  p.rect(19, 17, 2, 1, 0xc8304a);
  p.outline();
  // rachadura
  p.line(22, 7, 24, 10, 0x6a5a5a).line(24, 10, 22, 13, 0x6a5a5a).line(22, 13, 24, 16, 0x6a5a5a);
  // caquinhos caídos
  for (const [x, y] of [[6, 36], [33, 37], [35, 33]]) p.poly([[x, y], [x + 3, y - 1], [x + 1, y + 2]], PORC);
  return p;
}

// ---------------- cartas novas (arenas 3-5 e Natal) ----------------

function ursinho(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const F = 0xb07a4a;
  p.ball(20, 27, 10, 9, F, { shine: false });
  p.ball(20, 28, 6, 5, 0xe8c090, { shine: false });
  for (const x of [9, 31]) p.ball(x, 25, 3.5, 5, F, { shine: false });
  for (const x of [13, 27]) p.ball(x, 36, 4, 3, darker(F, 0.08), { shine: false });
  p.ball(20, 14, 9, 8, F, { shine: false });
  for (const x of [12, 28]) {
    p.ball(x, 7, 4, 4, F, { shine: false });
    p.ball(x, 7, 2, 2, 0xe8c090, { shine: false });
  }
  p.ball(20, 17, 4, 3, 0xe8c090, { shine: false });
  p.rect(18, 15, 4, 2, INK);
  p.rect(15, 12, 2, 2, INK).rect(23, 12, 2, 2, INK);
  p.poly([[14, 22], [20, 24], [14, 26]], 0x4a7aff).poly([[26, 22], [20, 24], [26, 26]], 0x4a7aff);
  for (const y of [27, 30, 33]) p.set(20, y, darker(F, 0.3));
  p.outline();
  return p;
}

function estrela(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  for (let i = 0; i < 18; i++) p.line(6 + i, 4 + i, 7 + i, 4 + i, mix(0x5a4ab0, 0xfff0a0, i / 18));
  const pts: [number, number][] = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI / 5) * i;
    const r = i % 2 === 0 ? 11 : 5;
    return [27 + Math.cos(a) * r, 27 + Math.sin(a) * r];
  });
  p.poly(pts, 0xffe27a);
  p.ball(25, 25, 4, 4, 0xfff6c2, { shine: false });
  p.set(24, 26, INK).set(28, 26, INK).set(26, 29, 0xc8904a);
  p.outline();
  for (const [x, y] of [[8, 30], [14, 36], [34, 8]]) p.star(x, y, 1, 0xffffff);
  return p;
}

function pipa(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  p.poly([[22, 3], [36, 16], [22, 29], [8, 16]], 0xff8fb6);
  p.poly([[22, 3], [36, 16], [22, 16]], 0xffe27a);
  p.poly([[22, 29], [8, 16], [22, 16]], 0x8ac8ff);
  p.line(22, 3, 22, 29, 0x8a5a3c).line(8, 16, 36, 16, 0x8a5a3c);
  p.rect(17, 12, 2, 2, INK).rect(26, 12, 2, 2, INK);
  p.line(19, 20, 25, 20, 0xc8304a);
  p.outline();
  for (let i = 0; i < 6; i++) {
    const x = 22 - i * 2 + Math.round(Math.sin(i) * 2);
    p.set(x, 30 + i, 0xe8e0d0);
    if (i % 2) p.rect(x - 1, 30 + i, 3, 1, 0x4a7aff);
  }
  return p;
}

function rena(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const F = 0xa86a40;
  for (const x of [9, 13, 24, 28]) p.rect(x, 26, 3, 11, darker(F, 0.2));
  p.ball(19, 23, 13, 7, F, { shine: false });
  p.ball(17, 26, 8, 3, 0xe8c8a0, { shine: false });
  p.ball(31, 14, 6, 5.5, F, { shine: false });
  p.ball(36, 16, 2.5, 2.2, 0xff3a3a, { shine: false });
  p.set(35, 15, 0xffc0c0);
  p.rect(30, 12, 2, 2, INK);
  for (const dx of [-3, 2]) {
    p.line(30 + dx, 9, 28 + dx, 2, 0xe8d8b0).line(29 + dx, 5, 25 + dx, 3, 0xe8d8b0).line(30 + dx, 6, 33 + dx, 2, 0xe8d8b0);
  }
  p.rect(25, 18, 8, 3, 0xd84a5a).rect(25, 21, 3, 5, 0xb83a4a);
  p.set(26, 19, 0xffc93c);
  p.outline();
  for (const [x, y] of [[4, 8], [12, 4], [6, 16]]) p.star(x, y, 1, 0xffffff);
  return p;
}

function bonecoNeve(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  p.ball(20, 30, 10, 8, 0xf4f8ff, { shine: false });
  p.ball(20, 18, 7.5, 6.5, 0xf4f8ff, { shine: false });
  p.ball(20, 9, 5.5, 5, 0xf4f8ff, { shine: false });
  p.rect(17, 8, 2, 2, INK).rect(22, 8, 2, 2, INK);
  p.poly([[20, 10], [27, 11], [20, 12]], 0xff8a3a);
  for (const y of [17, 21, 27, 31]) p.rect(19, y, 2, 2, 0x2a2438);
  p.rect(12, 13, 16, 3, 0xd84a5a).rect(24, 15, 3, 7, 0xb83a4a);
  p.rect(13, 3, 14, 2, INK).rect(15, -2, 10, 5, 0x2a2438);
  p.line(12, 18, 4, 12, 0x8a5a3c).line(28, 18, 36, 12, 0x8a5a3c);
  p.outline();
  return p;
}

function morcego(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const B = 0x4a2a6a;
  for (const [cx, cy, sc] of [[20, 20, 1], [9, 10, 0.6], [31, 30, 0.6]] as [number, number, number][]) {
    p.poly([[cx - 2, cy - 1], [cx - 14 * sc, cy - 7 * sc], [cx - 11 * sc, cy + 2], [cx - 7 * sc, cy + 1], [cx - 4 * sc, cy + 4 * sc]], darker(B, 0.1));
    p.poly([[cx + 2, cy - 1], [cx + 14 * sc, cy - 7 * sc], [cx + 11 * sc, cy + 2], [cx + 7 * sc, cy + 1], [cx + 4 * sc, cy + 4 * sc]], darker(B, 0.1));
    p.ball(cx, cy, 5 * sc, 5 * sc, B, { shine: false });
    p.set(cx - 2 * sc, cy - 1, 0xff3a4a).set(cx + 2 * sc, cy - 1, 0xff3a4a);
  }
  p.outline();
  return p;
}

function palhaco(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  for (let y = 26; y < 38; y++) for (let x = 8; x < 32; x++) p.set(x, y, Math.floor(x / 4) % 2 ? 0xe8403a : 0xffe27a);
  p.rect(8, 26, 24, 2, 0xfff6c2);
  for (let k = 0; k < 4; k++) p.rect(16 + (k % 2) * 2, 23 - k * 2, 6, 1, 0xb8b0c8);
  p.ball(20, 11, 8, 7.5, 0xf8ece8, { shine: false });
  for (const x of [10, 30]) p.ball(x, 8, 4, 4, 0x4a7aff, { shine: false });
  p.poly([[15, 5], [25, 5], [20, -2]], 0x6a4ac8);
  p.rect(16, 9, 2, 2, INK).rect(23, 9, 2, 2, INK);
  p.ball(20, 13, 2.2, 2, 0xff3a3a, { shine: false });
  p.line(15, 16, 25, 16, 0xc8304a).set(14, 15, 0xc8304a).set(26, 15, 0xc8304a);
  p.outline();
  return p;
}

function fantasma(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  p.ball(20, 15, 11, 11, 0xf0f4ff, { shine: false });
  p.rect(9, 15, 23, 14, 0xf0f4ff);
  for (let x = 9; x < 32; x++) p.set(x, 29 + (x % 4 < 2 ? 1 : 0), 0xf0f4ff);
  p.rect(9, 15, 3, 14, 0xd8e0f4);
  p.ball(15, 14, 2.4, 3.4, INK, { shine: false });
  p.ball(25, 14, 2.4, 3.4, INK, { shine: false });
  p.ball(20, 22, 2.6, 3.2, INK, { shine: false });
  p.outline();
  return p;
}

function lobo(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  const G = 0x6a6a8a;
  p.line(6, 22, 1, 14, G).line(7, 22, 2, 15, G).line(8, 22, 3, 16, lighter(G, 0.15));
  for (const x of [10, 14, 24, 28]) p.rect(x, 26, 3, 10, darker(G, 0.2));
  p.ball(19, 23, 12, 6.5, G, { shine: false });
  p.ball(18, 26, 7, 3, 0xb8b8d0, { shine: false });
  p.ball(31, 15, 6, 5.5, G, { shine: false });
  p.poly([[33, 15], [39, 17], [33, 20]], lighter(G, 0.1));
  p.poly([[27, 12], [28, 4], [31, 10]], G).poly([[31, 10], [33, 4], [35, 11]], G);
  p.rect(31, 13, 2, 2, 0xffd23a);
  p.set(35, 20, 0xffffff).set(37, 20, 0xffffff);
  p.rect(26, 19, 6, 2, 0xd84a5a);
  p.outline();
  return p;
}

function presente(): PixelCanvas {
  const p = new PixelCanvas(SPRITE, SPRITE);
  p.bevel(8, 18, 24, 18, 0x2a7a4a, 1);
  p.rect(18, 18, 4, 18, 0xd84a5a);
  p.bevel(6, 12, 28, 6, 0x3a9a5a, 1);
  p.rect(18, 12, 4, 6, 0xd84a5a);
  p.poly([[20, 12], [11, 4], [14, 12]], 0xff6a7a).poly([[20, 12], [29, 4], [26, 12]], 0xff6a7a);
  p.rect(8, 18, 24, 1, 0x0e2a18);
  p.set(13, 17, 0xffd23a).set(15, 17, 0xffd23a).set(25, 17, 0xffd23a).set(27, 17, 0xffd23a);
  p.outline();
  for (const [x, y] of [[4, 6], [36, 8]]) p.poly([[x, y], [x - 3, y - 2], [x - 1, y + 1], [x + 1, y + 1], [x + 3, y - 2]], 0x4a2a6a);
  return p;
}

const CREATURES: Record<string, () => PixelCanvas> = {
  carneirinho, cavaleiro, fada, chuva, dentes, grito, monstro, gato, aranha, poste, sonambulo, areia, caixa, aviao, sombra, boneca,
  ursinho, estrela, pipa, rena, bonecoNeve, morcego, palhaco, fantasma, lobo, presente,
};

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

// ------------------------------------------------------------------
// cenário próprio de cada carta (60×48): cada personagem no seu ambiente
// ------------------------------------------------------------------

function sky(p: PixelCanvas, stops: Color[], stars: number, seed: number): void {
  p.vgrad(0, 0, ART_W, ART_H, stops);
  const r = rng(seed);
  for (let i = 0; i < stars; i++) p.set(Math.floor(r() * ART_W), Math.floor(r() * 28), r() < 0.6 ? 0xffffff : 0xfff1b0);
}
function moon(p: PixelCanvas, x: number, y: number, rad: number, c: Color, bite: Color | null): void {
  p.glow(x, y, rad * 2.4, c, 0.4);
  p.ball(x, y, rad, rad, c, { soft: true, shine: false });
  if (bite !== null) p.ball(x + rad * 0.5, y - rad * 0.3, rad * 0.85, rad * 0.85, bite, { shine: false });
}
function hills(p: PixelCanvas, y: number, c: Color, amp: number, seed: number): void {
  const r = rng(seed);
  const ph = r() * 6;
  for (let x = 0; x < ART_W; x++) {
    const top = Math.round(y + Math.sin(x * 0.11 + ph) * amp + Math.sin(x * 0.23 + ph * 2) * amp * 0.4);
    for (let yy = top; yy < ART_H; yy++) p.set(x, yy, yy === top ? lighter(c, 0.12) : c);
  }
}
function tiles(p: PixelCanvas, y0: number, y1: number, a: Color, b: Color, size: number): void {
  for (let y = y0; y < y1; y++) for (let x = 0; x < ART_W; x++) p.set(x, y, x % size === 0 || (y - y0) % size === 0 ? b : a);
}
function web(p: PixelCanvas, x: number, y: number, dx: number, dy: number, len: number, c: Color): void {
  for (let k = 0; k < 4; k++) p.line(x, y, x + dx * len, y + dy * k * (len / 3), c).line(x, y, x + dx * k * (len / 3), y + dy * len, c);
  for (const t of [0.4, 0.75]) p.line(x + dx * len * t, y, x, y + dy * len * t, c);
}

/** noite de Natal: céu azul-escuro, neve caindo e pinheirinhos com luzes */
function natalNight(p: PixelCanvas, seed: number): void {
  sky(p, [0x0e1a3a, 0x1a2a5a, 0x2a3a7a, 0x3a4a8a], 14, seed);
  const r = rng(seed);
  for (let i = 0; i < 40; i++) p.set(Math.floor(r() * ART_W), Math.floor(r() * ART_H), 0xffffff);
  hills(p, 36, 0xe8f0ff, 2, seed);
  for (const x of [6, 50]) {
    p.poly([[x, 14], [x - 6, 36], [x + 6, 36]], 0x1e5a3a);
    p.poly([[x, 14], [x - 3, 24], [x + 3, 24]], 0x2a7a4a);
    for (const [dx, dy, c] of [[-2, 22, 0xff4a5a], [2, 27, 0xffe27a], [-3, 31, 0x7ae0ff], [3, 33, 0xff4a5a]] as [number, number, Color][]) p.set(x + dx, dy, c);
    p.star(x, 13, 1, 0xffe27a);
  }
}

const BACKDROPS: Record<string, (p: PixelCanvas) => void> = {
  rena: (p) => natalNight(p, 41),
  bonecoNeve: (p) => natalNight(p, 42),
  presente: (p) => {
    natalNight(p, 43);
    p.rect(0, 40, ART_W, 8, 0x2a1a30);
  },
  ursinho: (p) => {
    for (let y = 0; y < ART_H; y++) for (let x = 0; x < ART_W; x++) p.set(x, y, Math.floor(y / 6) % 2 ? 0x5a3a6a : 0x6a4478);
    p.rect(0, 38, ART_W, 10, 0xc87a6a);
    for (let x = 0; x < ART_W; x += 4) p.set(x, 39, 0xe8a090);
    p.rect(40, 6, 14, 12, 0x3a2a58);
    p.rect(41, 7, 12, 10, 0x8ab8f0);
    p.ball(47, 11, 2.5, 2.5, 0xfff1c4, { shine: false });
  },
  estrela: (p) => {
    sky(p, [0x0a0828, 0x161040, 0x241a5a, 0x3a2a7a], 40, 44);
    hills(p, 40, 0x1a1440, 2, 4);
  },
  pipa: (p) => {
    sky(p, [0x3a2a7a, 0x8a4a9a, 0xe0788a, 0xffb888], 4, 45);
    for (const [x, y, r] of [[10, 20, 6], [46, 12, 7], [30, 30, 5]] as [number, number, number][]) p.ball(x, y, r, r * 0.55, 0xffd8e8, { soft: true, shine: false });
    hills(p, 40, 0x6a3a6a, 2, 6);
  },
  morcego: (p) => {
    sky(p, [0x0a0610, 0x160c22, 0x24123a], 10, 46);
    p.ball(44, 12, 7, 7, 0xd8d8e8, { shine: false });
    p.rect(0, 34, ART_W, 14, 0x1a1020);
    for (let x = 0; x < ART_W; x += 6) p.poly([[x, 34], [x + 3, 28], [x + 6, 34]], 0x1a1020);
  },
  palhaco: (p) => {
    for (let y = 0; y < ART_H; y++) for (let x = 0; x < ART_W; x++) p.set(x, y, Math.floor((x + y * 0.4) / 6) % 2 ? 0x3a0a1a : 0x2a0a2a);
    p.rect(0, 40, ART_W, 8, 0x1a0812);
    for (const x of [8, 30, 52]) p.ball(x, 6, 2.5, 2.5, 0xffe27a, { shine: false });
  },
  fantasma: (p) => {
    p.vgrad(0, 0, ART_W, ART_H, [0x0a1028, 0x121a3a, 0x1a2448]);
    for (const x of [6, 26, 46]) {
      p.rect(x, 8, 10, 30, 0x0a0a1a);
      p.rect(x + 7, 22, 1, 2, 0xb8a060);
    }
    p.rect(0, 38, ART_W, 10, 0x2a1a30);
    for (let x = 0; x < ART_W; x += 3) p.set(x, 41, 0x4a2a48);
  },
  lobo: (p) => {
    sky(p, [0x0a1420, 0x12243a, 0x1a3448], 14, 47);
    p.ball(46, 10, 6, 6, 0xfff1c4, { soft: true, shine: false });
    for (const [x, h] of [[4, 30], [14, 24], [52, 28]]) p.poly([[x, 48 - h], [x - 6, 48], [x + 6, 48]], 0x0e2a24);
    hills(p, 40, 0x1a3a2a, 1, 7);
  },
  // campo noturno com cerca para os carneirinhos pularem
  carneirinho: (p) => {
    sky(p, [0x1a2a5a, 0x2a3f7a, 0x4a5aa0, 0x7a86c8], 20, 11);
    moon(p, 46, 9, 5, 0xfff1c4, null);
    hills(p, 30, 0x2f5a5a, 3, 3);
    hills(p, 36, 0x3a7066, 2, 7);
    for (let x = 2; x < ART_W; x += 7) p.rect(x, 30, 2, 9, 0xc8a070).set(x, 30, 0xe8c090);
    p.rect(0, 32, ART_W, 1, 0xb08860).rect(0, 36, ART_W, 1, 0xb08860);
    for (const [x, y, c] of [[8, 42, 0xff9fd0], [20, 44, 0xffe27a], [38, 43, 0xffffff], [52, 45, 0xc8b6ff]] as [number, number, Color][]) p.set(x, y, c).set(x, y + 1, 0x7ab08f);
  },
  // forte de travesseiros com bandeirinha
  cavaleiro: (p) => {
    sky(p, [0x2a1e5a, 0x3a2a7a, 0x5a44a0, 0x8a70c8], 14, 12);
    for (const [x, y, w, h, c] of [[6, 18, 14, 24, 0xe6dcff], [40, 18, 14, 24, 0xe6dcff], [16, 24, 28, 18, 0xbfe0ff]] as [number, number, number, number, Color][]) {
      p.bevel(x, y, w, h, c, 1);
      for (let i = x + 2; i < x + w - 1; i += 3) p.set(i, y + 2, darker(c, 0.1));
    }
    for (const x of [6, 10, 14, 40, 44, 48]) p.rect(x, 15, 3, 3, 0xe6dcff);
    p.rect(30, 6, 1, 18, 0x8a5a3c);
    p.poly([[31, 6], [38, 8], [31, 11]], 0x6fb2ff);
    p.rect(0, 42, ART_W, 6, 0x8a4a5a);
    for (let x = 0; x < ART_W; x += 4) p.set(x, 43, 0xc87a8a);
  },
  // lua em forma de dente, céu rosado e moedinhas brilhando
  fada: (p) => {
    sky(p, [0x3a1e5a, 0x6a3a8a, 0xb06aa8, 0xf0a8c8], 16, 13);
    p.glow(46, 11, 14, 0xffffff, 0.35);
    p.ball(46, 10, 5, 5, 0xfbf8f0, { shine: false });
    p.rect(42, 13, 3, 4, 0xfbf8f0).rect(47, 13, 3, 4, 0xfbf8f0);
    for (const [x, y] of [[10, 12], [18, 6], [26, 16], [52, 26]]) p.star(x, y, 2, 0xfff1b0);
    hills(p, 38, 0xf4ecff, 2, 5);
    for (const x of [12, 30, 48]) p.ball(x, 41, 2.2, 1.6, 0xffd25a, { shine: false });
  },
  // telhados da cidade com estrelas cadentes
  chuva: (p) => {
    sky(p, [0x0e0a2a, 0x1a1648, 0x2a2468, 0x3a3088], 28, 14);
    for (const [x, y] of [[8, 4], [22, 2], [40, 8], [50, 3]]) {
      p.line(x, y, x - 6, y - 3, 0xfff1b0);
      p.star(x, y, 2, 0xffffff);
    }
    const roofs: [number, number, number][] = [[0, 30, 14], [14, 26, 12], [26, 32, 14], [40, 24, 10], [50, 28, 12]];
    for (const [x, y, w] of roofs) {
      p.rect(x, y, w, ART_H - y, 0x1e1640);
      p.poly([[x - 1, y], [x + w / 2, y - 5], [x + w + 1, y]], 0x2a1e58);
      p.rect(x + 3, y + 5, 2, 3, 0xffd27a);
      if (w > 11) p.rect(x + w - 5, y + 9, 2, 3, 0xffd27a);
    }
  },
  // penteadeira: papel listrado, espelho e toalhinha de renda
  caixa: (p) => {
    for (let y = 0; y < ART_H; y++) for (let x = 0; x < ART_W; x++) p.set(x, y, Math.floor(x / 4) % 2 ? 0x5a3a6a : 0x6a4478);
    p.ball(30, 16, 13, 12, 0xd8a040, { shine: false });
    p.ball(30, 16, 11, 10, 0x9ad0f0, { shine: false });
    p.line(23, 10, 28, 20, 0xeaf6ff).line(26, 9, 30, 16, 0xeaf6ff);
    p.rect(0, 34, ART_W, 14, 0x8a5038);
    p.rect(0, 34, ART_W, 1, 0xb07050);
    for (let x = 8; x < 52; x++) if (x % 3 !== 0) p.set(x, 36 + (x % 2), 0xf4ecff);
  },
  // céu azul de nuvens e a janela de onde o avião saiu
  aviao: (p) => {
    sky(p, [0x2a4a9a, 0x3a64b8, 0x5a88d0, 0x8ab0e8], 6, 15);
    for (const [x, y, r] of [[10, 12, 6], [18, 10, 5], [44, 20, 7], [52, 18, 5], [30, 34, 8], [40, 36, 6]] as [number, number, number][]) p.ball(x, y, r, r * 0.6, 0xeaf2ff, { soft: true, shine: false });
    p.rect(0, 40, 16, 8, 0x3a2a58);
    p.rect(3, 42, 6, 6, 0xffd27a).rect(5, 42, 1, 6, 0x3a2a58);
  },
  // banheiro: azulejo, pia e copo de escovas
  dentes: (p) => {
    tiles(p, 0, 32, 0x2a4a5a, 0x1e3a48, 6);
    p.rect(36, 4, 18, 20, 0x1a2a38);
    p.rect(37, 5, 16, 18, 0x4a7a8a);
    p.line(39, 7, 43, 15, 0x8ac0c8);
    p.rect(0, 32, ART_W, 16, 0xd8e0e8);
    p.rect(0, 32, ART_W, 2, 0xf4f8ff);
    p.rect(8, 22, 6, 10, 0x8ad8c8).rect(9, 16, 1, 7, 0xff7a9a).rect(12, 17, 1, 6, 0x6aa8ff);
    p.ball(30, 40, 12, 4, 0xb8c4d0, { shine: false });
  },
  // corredor escuro com uma porta entreaberta
  grito: (p) => {
    p.vgrad(0, 0, ART_W, ART_H, [0x0a0612, 0x160c22, 0x24123a]);
    p.rect(22, 6, 18, 36, 0x0e0818);
    p.rect(24, 8, 4, 34, 0xffd27a);
    p.poly([[28, 8], [38, 10], [38, 42], [28, 42]], 0x2a1838);
    for (let y = 42; y < ART_H; y++) p.line(24 - (y - 42) * 2, y, 27 + (y - 42), y, mix(0xffd27a, 0x24123a, (y - 42) / 7));
    for (const r of [6, 10, 14]) for (let a = -0.8; a < 0.8; a += 0.08) p.set(31 + Math.cos(a) * r, 24 + Math.sin(a) * r, 0x6a4a9a);
  },
  // dentro do armário: roupas penduradas e olhos no escuro
  monstro: (p) => {
    p.vgrad(0, 0, ART_W, ART_H, [0x120818, 0x1e0e2a, 0x2a1438]);
    p.rect(0, 5, ART_W, 1, 0x8a8a9a);
    for (const [x, c] of [[6, 0x4a2a5a], [16, 0x2a3a5a], [44, 0x5a2a3a], [52, 0x3a4a3a]] as [number, Color][]) {
      p.line(x + 3, 5, x + 3, 8, 0x8a8a9a);
      p.poly([[x, 9], [x + 7, 9], [x + 8, 30], [x - 1, 30]], c);
    }
    for (const [x, y] of [[26, 12], [36, 16], [20, 34]]) p.set(x, y, 0xffd23a).set(x + 3, y, 0xffd23a);
    p.rect(0, 0, 3, ART_H, 0x5a3a2a).rect(ART_W - 3, 0, 3, ART_H, 0x5a3a2a);
  },
  // sótão: vigas, janela redonda e teias nos cantos
  aranha: (p) => {
    p.vgrad(0, 0, ART_W, ART_H, [0x1a1020, 0x2a1a30, 0x3a2438]);
    p.poly([[0, 0], [30, 0], [0, 20]], 0x2a1a20);
    p.poly([[ART_W, 0], [30, 0], [ART_W, 20]], 0x2a1a20);
    for (let k = 0; k < 5; k++) p.line(0, 4 + k * 4, 30, 0, 0x4a3028);
    p.ball(30, 18, 7, 7, 0x3a2a2a, { shine: false });
    p.ball(30, 18, 5.5, 5.5, 0x6a3a5a, { shine: false });
    p.ball(30, 18, 3, 3, 0xd84a6a, { shine: false });
    p.rect(30, 12, 1, 12, 0x3a2a2a).rect(24, 18, 13, 1, 0x3a2a2a);
    web(p, 0, 0, 1, 1, 14, 0xc8c0d8);
    web(p, ART_W - 1, 0, -1, 1, 12, 0xc8c0d8);
    p.rect(0, 40, ART_W, 8, 0x4a3028);
    for (let x = 0; x < ART_W; x += 9) p.rect(x, 40, 1, 8, 0x2a1a18);
  },
  // embaixo da cama: estrado em cima, pantufa perdida
  sombra: (p) => {
    p.vgrad(0, 0, ART_W, ART_H, [0x08040e, 0x120a1e, 0x1a1028]);
    p.rect(0, 0, ART_W, 6, 0x3a2418);
    for (let x = 0; x < ART_W; x += 8) p.rect(x, 0, 5, 5, 0x5a3a28);
    for (let y = 34; y < ART_H; y++) for (let x = 0; x < 10; x++) if ((x + y) % 3 === 0) p.set(ART_W - 1 - x, y, 0x3a2a48);
    p.ball(10, 42, 5, 2.5, 0xff9fb0, { shine: false });
    p.ball(7, 41, 1.5, 1.5, 0xffc2d8, { shine: false });
    p.rect(44, 40, 8, 3, 0x6a9ae8).rect(50, 37, 3, 4, 0x6a9ae8);
    for (const [x, y] of [[22, 20], [40, 14]]) p.set(x, y, 0xffe27a).set(x + 3, y, 0xffe27a);
  },
  // prateleira de brinquedos antigos com papel damasco
  boneca: (p) => {
    for (let y = 0; y < ART_H; y++) for (let x = 0; x < ART_W; x++) p.set(x, y, (x + y * 2) % 8 === 0 ? 0x5a2a3a : 0x3e1a2a);
    for (const y of [16, 34]) {
      p.rect(0, y, ART_W, 3, 0x7a4a30);
      p.rect(0, y, ART_W, 1, 0xa06a48);
    }
    p.rect(6, 8, 6, 8, 0xc84a4a).rect(14, 10, 5, 6, 0x4a8ac8).ball(48, 12, 4, 4, 0xffd25a, { shine: false });
    p.rect(40, 26, 10, 8, 0x8a6aa8).rect(8, 28, 4, 6, 0xf4e4e0).ball(10, 26, 2, 2, 0xf4e4e0, { shine: false });
    p.rect(0, 44, ART_W, 4, 0x2a1018);
  },
  // floresta torta do País das Maravilhas e a lua sorrindo
  gato: (p) => {
    sky(p, [0x0a2a3a, 0x124a5a, 0x1a6a6a, 0x2a8a7a], 12, 17);
    p.ball(46, 10, 5, 5, 0xfff06a, { soft: true, shine: false });
    p.rect(43, 11, 7, 1, 0x124a5a);
    for (const [x, h] of [[6, 30], [16, 24], [50, 28]]) {
      for (let y = 48 - h; y < ART_H; y++) p.rect(x + Math.round(Math.sin(y * 0.3) * 2), y, 3, 1, 0x1a3030);
      for (let a = 0; a < Math.PI * 3; a += 0.25) p.set(x + 1 + Math.cos(a) * a * 1.5, 48 - h + Math.sin(a) * a * 1.2, 0x3aa08a);
    }
    for (const [x, c] of [[28, 0xff7a9a], [36, 0xffe27a]] as [number, Color][]) {
      p.rect(x, 40, 2, 4, 0xf4ecff);
      p.ball(x + 1, 39, 3.5, 2, c, { shine: false });
    }
    hills(p, 44, 0x1a4a40, 1, 2);
  },
  // escada iluminada pela janela no fim do corredor
  sonambulo: (p) => {
    p.vgrad(0, 0, ART_W, ART_H, [0x1a1438, 0x2a2050, 0x3a2c60]);
    p.rect(40, 4, 12, 16, 0x14102a);
    p.rect(41, 5, 10, 14, 0x9ab8f0);
    p.rect(45, 5, 1, 14, 0x14102a).rect(41, 11, 10, 1, 0x14102a);
    for (let y = 20; y < ART_H; y++) for (let x = 36 - (y - 20); x < 56 + (y - 20) * 0.4; x++) if (bayer(x, y) < 0.3) p.set(x, y, 0x5a5098);
    for (let k = 0; k < 6; k++) p.rect(0, 28 + k * 3, 26 - k * 4, 3, k % 2 ? 0x6a4430 : 0x7a5038);
    p.rect(10, 8, 8, 10, 0xb08a50).rect(11, 9, 6, 8, 0x4a6a8a);
  },
  // dunas do João Pestana sob uma lua enorme
  areia: (p) => {
    sky(p, [0x1a1448, 0x3a2470, 0x7a4a8a, 0xd08a7a], 18, 18);
    moon(p, 30, 14, 9, 0xfff1c4, null);
    hills(p, 32, 0xc8945a, 3, 4);
    hills(p, 38, 0xe0b070, 2, 9);
    for (const [x, y] of [[10, 22], [50, 18], [20, 8]]) p.star(x, y, 1, 0xfff0b0);
  },
};

/** fundo da ilustração: cenário próprio da carta (ou o da camada, se não tiver) */
export function cardBackdrop(id: string, layer: 'sonho' | 'pesadelo' | 'lucida', seed = 1): PixelCanvas {
  const fn = BACKDROPS[id];
  if (!fn) return layerBackdrop(layer, seed);
  const p = new PixelCanvas(ART_W, ART_H);
  fn(p);
  return p;
}
