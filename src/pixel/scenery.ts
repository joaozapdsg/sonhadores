import { BOARD_H, BOARD_W } from '../sim/constants';
import type { Layer } from '../sim/types';
import { INK, PixelCanvas, bayer, darker, lighter, mix, rng, type Color } from './pixel';

// Cenário ilustrado de cada rodada, em resolução nativa (escala 3× no celular).
// O campo (9×16 casas) é a colcha de uma cama flutuante; em volta, o quarto do sonho.

export const T = 10;
export const BW = BOARD_W * T; // 90
export const BH = BOARD_H * T; // 160
export const NW = BW + 40;
export const NH = 194;
export const BX = 20;
export const BY = 22;

// ------------------------------------------------------------------
// tecidos da colcha
// ------------------------------------------------------------------

type Fabric = (p: PixelCanvas, x: number, y: number, w: number, h: number, base: Color, ink: Color) => void;

const FABRICS: Fabric[] = [
  // bolinhas
  (p, x, y, w, h, base, ink) => {
    p.rect(x, y, w, h, base);
    for (let j = 2; j < h; j += 5) for (let i = (j / 5) % 2 === 0 ? 2 : 4; i < w; i += 5) p.rect(x + i, y + j, 2, 2, ink).set(x + i, y + j, lighter(ink, 0.1));
  },
  // listras diagonais
  (p, x, y, w, h, base, ink) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.set(x + i, y + j, (i + j) % 7 < 2 ? ink : base);
  },
  // xadrez vichy
  (p, x, y, w, h, base, ink) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = Math.floor(i / 4) % 2 === 0;
      const b = Math.floor(j / 4) % 2 === 0;
      p.set(x + i, y + j, a && b ? ink : a || b ? mix(base, ink, 0.45) : base);
    }
  },
  // estrelinhas bordadas
  (p, x, y, w, h, base, ink) => {
    p.rect(x, y, w, h, base);
    for (let j = 4; j < h - 2; j += 9) for (let i = (j / 9) % 2 === 0 ? 4 : 9; i < w - 2; i += 10) p.star(x + i, y + j, 2, ink);
  },
  // luas
  (p, x, y, w, h, base, ink) => {
    p.rect(x, y, w, h, base);
    for (let j = 4; j < h - 3; j += 10) for (let i = (j / 10) % 2 === 0 ? 4 : 10; i < w - 3; i += 12) {
      p.rect(x + i, y + j, 1, 4, ink).set(x + i + 1, y + j - 1, ink).set(x + i + 1, y + j + 4, ink).set(x + i + 2, y + j - 1, ink).set(x + i + 2, y + j + 4, ink);
    }
  },
  // corações
  (p, x, y, w, h, base, ink) => {
    p.rect(x, y, w, h, base);
    for (let j = 3; j < h - 3; j += 9) for (let i = (j / 9) % 2 === 0 ? 3 : 8; i < w - 4; i += 10) {
      p.set(x + i, y + j, ink).set(x + i + 2, y + j, ink).rect(x + i, y + j + 1, 3, 1, ink).set(x + i + 1, y + j + 2, ink);
    }
  },
  // listras finas verticais
  (p, x, y, w, h, base, ink) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.set(x + i, y + j, i % 5 === 0 ? ink : i % 5 === 1 ? mix(base, ink, 0.3) : base);
  },
  // liso com bordado de flor no centro
  (p, x, y, w, h, base, ink) => {
    p.rect(x, y, w, h, base);
    const cx = x + Math.floor(w / 2);
    const cy = y + Math.floor(h / 2);
    for (const [dx, dy] of [[0, -3], [3, 0], [0, 3], [-3, 0], [2, -2], [2, 2], [-2, 2], [-2, -2]]) p.ball(cx + dx, cy + dy, 1.6, 1.6, ink, { shine: false });
    p.ball(cx, cy, 1.8, 1.8, 0xffe27a, { shine: false });
  },
];

const NIGHT_FABRICS: Fabric[] = [
  // olhos estampados
  (p, x, y, w, h, base, ink) => {
    p.rect(x, y, w, h, base);
    for (let j = 4; j < h - 2; j += 9) for (let i = (j / 9) % 2 === 0 ? 3 : 9; i < w - 4; i += 11) {
      p.rect(x + i, y + j, 4, 2, ink).set(x + i + 1, y + j, 0xffe14d).set(x + i + 2, y + j + 1, 0x140c22);
    }
  },
  // teia
  (p, x, y, w, h, base, ink) => {
    p.rect(x, y, w, h, base);
    const cx = x + w / 2;
    const cy = y + h / 2;
    // raios da teia, recortados dentro do retalho
    for (let a = 0; a < 8; a++) {
      const dx = Math.cos((a * Math.PI) / 4);
      const dy = Math.sin((a * Math.PI) / 4);
      for (let s = 0; s < Math.max(w, h); s += 0.5) {
        const px = cx + dx * s;
        const py = cy + dy * s;
        if (px >= x && px < x + w && py >= y && py < y + h) p.set(px, py, ink);
      }
    }
    for (const r of [5, 10, 15]) for (let a = 0; a < Math.PI * 2; a += 0.08) {
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (px > x && px < x + w && py > y && py < y + h) p.set(px, py, ink);
    }
  },
  // listras tortas
  (p, x, y, w, h, base, ink) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.set(x + i, y + j, Math.floor((j + Math.sin(i / 3) * 2) / 3) % 3 === 0 ? ink : base);
  },
  // caveirinhas
  (p, x, y, w, h, base, ink) => {
    p.rect(x, y, w, h, base);
    for (let j = 3; j < h - 4; j += 10) for (let i = (j / 10) % 2 === 0 ? 3 : 9; i < w - 4; i += 11) {
      p.rect(x + i, y + j, 3, 2, ink).set(x + i, y + j + 2, ink).set(x + i + 2, y + j + 2, ink).set(x + i + 1, y + j + 1, base);
    }
  },
  // manchas de mofo
  (p, x, y, w, h, base, ink) => {
    p.rect(x, y, w, h, base);
    const r = rng(x * 31 + y);
    for (let k = 0; k < 4; k++) {
      const cx = x + 3 + r() * (w - 6);
      const cy = y + 3 + r() * (h - 6);
      const rr = 2 + r() * 4;
      for (let j = -rr; j <= rr; j++) for (let i = -rr; i <= rr; i++) if (i * i + j * j < rr * rr && bayer(Math.round(cx + i), Math.round(cy + j)) < 0.6) p.set(cx + i, cy + j, ink);
    }
  },
  // xadrez gasto
  (p, x, y, w, h, base, ink) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = Math.floor(i / 5) % 2 === Math.floor(j / 5) % 2;
      p.set(x + i, y + j, a && bayer(x + i, y + j) < 0.8 ? ink : base);
    }
  },
];

function quilt(p: PixelCanvas, nightmare: boolean): void {
  const r = rng(nightmare ? 77 : 41);
  const cols = 3;
  const rows = 4;
  const pw = BW / cols;
  const ph = BH / rows;
  // Chão calmo: tons vizinhos e estampas de baixo contraste, para não brigar com as tropas.
  const sonhoColors: [Color, Color][] = [
    [0xc6b4f2, 0xb4a0ec],
    [0xcebef5, 0xbcaaf0],
    [0xc0aeef, 0xae9ae8],
    [0xd6c8f6, 0xc4b4f2],
  ];
  const nightColors: [Color, Color][] = [
    [0x2a1d3a, 0x33244a],
    [0x2f2040, 0x382850],
    [0x261a34, 0x2e2140],
  ];
  const plain: Fabric = (pp, x, y, w, h, base) => pp.rect(x, y, w, h, base);
  // sonho: liso, bolinhas, estrelas, xadrez · pesadelo: liso, olhos, listras tortas, xadrez gasto
  const fabrics = nightmare ? [plain, NIGHT_FABRICS[0], plain, NIGHT_FABRICS[2], plain, NIGHT_FABRICS[5]] : [plain, FABRICS[0], plain, FABRICS[3], plain, FABRICS[2]];
  const colors = nightmare ? nightColors : sonhoColors;
  let k = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const [base, ink] = colors[(col + row * 2) % colors.length];
      const fab = fabrics[(k * 5 + row) % fabrics.length];
      void r;
      const x = BX + col * pw;
      const y = BY + row * ph;
      fab(p, x, y, pw, ph, base, ink);
      // sombreado leve nas bordas (tecido estufado)
      for (let i = 0; i < pw; i++) {
        p.set(x + i, y, lighter(p.get(x + i, y) ?? base, 0.06));
        p.set(x + i, y + ph - 1, darker(p.get(x + i, y + ph - 1) ?? base, 0.1));
      }
      for (let j = 0; j < ph; j++) {
        p.set(x, y + j, lighter(p.get(x, y + j) ?? base, 0.05));
        p.set(x + pw - 1, y + j, darker(p.get(x + pw - 1, y + j) ?? base, 0.08));
      }
      k++;
    }
  }
  // costuras tracejadas entre os retalhos (discretas)
  const stitch = nightmare ? 0x55485e : 0xe6dcfb;
  for (let c = 1; c < cols; c++) {
    const x = BX + c * pw;
    for (let y = BY + 1; y < BY + BH; y += 3) if (!nightmare || r() > 0.25) p.set(x, y, stitch);
  }
  for (let rr = 1; rr < rows; rr++) {
    const y = BY + rr * ph;
    for (let x = BX + 1; x < BX + BW; x += 3) if (!nightmare || r() > 0.25) p.set(x, y, stitch);
  }
}

function pillow(p: PixelCanvas, cx: number, cy: number, nightmare: boolean): void {
  const base = nightmare ? 0x3e3350 : 0xfdf7ff;
  p.ball(cx, cy, 16, 9, base, { soft: true, shine: false });
  for (const [dx, dy] of [[-15, -8], [15, -8], [-15, 8], [15, 8]]) p.ball(cx + dx, cy + dy, 2.5, 2.5, base, { shine: false, soft: true });
  // costura de renda / rasgos
  for (let a = 0; a < Math.PI * 2; a += 0.12) {
    const x = cx + Math.cos(a) * 13;
    const y = cy + Math.sin(a) * 6.5;
    if (!nightmare || Math.sin(a * 5) > -0.3) p.set(x, y, nightmare ? 0x3a3044 : 0xe2d6f6);
  }
  if (nightmare) {
    p.line(cx - 6, cy - 2, cx - 1, cy + 3, 0x2a2030);
    for (let i = 0; i < 6; i++) p.set(cx + 4 + i, cy - 3 + (i % 2), 0x6a4a3a);
  }
}

// ------------------------------------------------------------------
// cama
// ------------------------------------------------------------------

function bedFrame(p: PixelCanvas, nightmare: boolean): void {
  const wood = nightmare ? 0x3a2630 : 0xa06e4c;
  const woodDk = darker(wood, 0.12);
  // laterais da cama por baixo da colcha
  p.bevel(BX - 4, BY - 2, BW + 8, BH + 10, wood, 1);
  for (let y = BY; y < BY + BH + 8; y += 4) {
    p.set(BX - 3, y, woodDk);
    p.set(BX + BW + 2, y + 2, woodDk);
  }
  // colcha caindo pelas laterais (barrado)
  const trim = nightmare ? 0x2a1c34 : 0xb9a4ee;
  for (let y = BY + 4; y < BY + BH + 4; y++) {
    p.set(BX - 2, y, trim).set(BX - 1, y, trim).set(BX + BW, y, trim).set(BX + BW + 1, y, trim);
  }
  for (let y = BY + 6; y < BY + BH + 4; y += 6) {
    const c = nightmare ? 0x14101c : 0xffffff;
    p.set(BX - 2, y, c).set(BX + BW + 1, y, c);
  }

  // cabeceira em arco
  const top = 3;
  const hb = nightmare ? 0x2e1e28 : 0x8f5f40;
  for (let x = BX - 6; x < BX + BW + 6; x++) {
    const t = (x - (BX + BW / 2)) / (BW / 2 + 6);
    const yTop = Math.round(top + t * t * 8);
    for (let y = yTop; y < BY + 4; y++) p.set(x, y, hb);
    p.set(x, yTop, lighter(hb, 0.15));
    p.set(x, yTop + 1, lighter(hb, 0.08));
  }
  // painel interno entalhado
  for (let x = BX + 10; x < BX + BW - 10; x++) {
    const t = (x - (BX + BW / 2)) / (BW / 2 - 10);
    const yTop = Math.round(top + 5 + t * t * 6);
    for (let y = yTop; y < BY - 2; y++) p.set(x, y, darker(hb, 0.08));
    p.set(x, yTop, darker(hb, 0.2));
  }
  const cx = BX + BW / 2;
  if (!nightmare) {
    // lua e estrelas entalhadas
    p.ball(cx, 12, 4, 4, 0xffe9a8, { shine: false });
    p.ball(cx + 2, 11, 3.5, 3.5, darker(hb, 0.08), { shine: false });
    for (const [dx, dy] of [[-16, 11], [14, 13], [-26, 15], [26, 15]]) p.star(cx + dx, dy, 2, 0xffe9a8);
  } else {
    // olho entalhado e marcas de garra
    p.ellipse(cx, 12, 6, 3, 0x140810);
    p.ellipse(cx, 12, 2, 2.5, 0xffd23a);
    p.set(cx, 12, INK);
    for (const ox of [-28, 18]) for (let k = 0; k < 3; k++) p.line(cx + ox + k * 3, 8, cx + ox + k * 3 + 4, 16, 0x120a10);
    p.line(cx - 8, 6, cx - 3, 18, 0x120a10);
  }

  // colunas da cama
  for (const x of [BX - 9, BX + BW + 4]) {
    p.bevel(x, 1, 5, BY + 6, wood, 1);
    if (!nightmare) {
      p.ball(x + 2.5, 2, 3.5, 3.5, lighter(wood, 0.08));
    } else {
      p.poly([[x, 3], [x + 2.5, -4], [x + 5, 3]], 0x2a1a22);
    }
    p.bevel(x, BY + BH - 4, 5, 14, wood, 1);
    if (!nightmare) p.ball(x + 2.5, BY + BH - 5, 3, 3, lighter(wood, 0.08));
    else p.poly([[x, BY + BH - 3], [x + 2.5, BY + BH - 9], [x + 5, BY + BH - 3]], 0x2a1a22);
  }
  // pé da cama
  p.bevel(BX - 5, BY + BH + 4, BW + 10, 6, wood, 1);
  for (let x = BX; x < BX + BW; x += 8) p.set(x, BY + BH + 6, woodDk);
}

// ------------------------------------------------------------------
// enfeites em volta
// ------------------------------------------------------------------

function books(p: PixelCanvas, x: number, y: number): void {
  const cs = [0xff7aa8, 0x7ac7ff, 0xffd36b];
  cs.forEach((c, i) => {
    const bx = x + (i === 1 ? 1 : 0);
    const by = y - i * 4;
    p.bevel(bx, by, 13, 4, c, 1);
    p.rect(bx + 1, by + 1, 11, 2, 0xfffaf0);
    p.rect(bx, by + 1, 2, 2, c);
  });
}

function teddy(dest: PixelCanvas, ox: number, oy: number, broken: boolean): void {
  // desenhado à parte para o contorno não vazar no cenário
  const p = new PixelCanvas(18, 23);
  const x = 1;
  const y = 1;
  const fur = broken ? 0x6e5446 : 0xc58b5b;
  const light = broken ? 0x8a7262 : 0xf1d1a8;
  p.ball(x + 7, y + 13, 6, 6, fur, { soft: true });
  p.ball(x + 7, y + 14, 3.5, 3.5, light, { shine: false, soft: true });
  p.ball(x + 2.5, y + 4, 2.2, 2.2, fur, { shine: false });
  p.ball(x + 11.5, y + 4, 2.2, 2.2, fur, { shine: false });
  p.ball(x + 7, y + 6, 5, 4.5, fur, { soft: true });
  p.ball(x + 7, y + 8, 2, 1.5, light, { shine: false });
  p.ball(x + 2, y + 17, 2.5, 2, fur, { shine: false });
  p.ball(x + 12, y + 17, 2.5, 2, fur, { shine: false });
  p.ball(x + 1, y + 11, 2, 2.5, fur, { shine: false });
  p.ball(x + 13, y + 11, 2, 2.5, fur, { shine: false });
  p.outline(INK);
  p.set(x + 5, y + 5, INK);
  if (broken) {
    // olho de botão e costura
    p.rect(x + 8, y + 4, 2, 2, 0x9ad0ff).set(x + 8, y + 4, 0xffffff);
    for (let k = 0; k < 4; k++) p.set(x + 4 + k * 2, y + 11, 0x2a1a14).set(x + 4 + k * 2, y + 10 + (k % 2) * 2, 0x2a1a14);
  } else {
    p.set(x + 9, y + 5, INK);
    p.set(x + 7, y + 7, 0x2a1a12);
    p.rect(x + 3, y + 10, 8, 1, 0xff7aa8);
  }
  dest.blit(p, ox - 1, oy - 1);
}

function blocks(p: PixelCanvas, x: number, y: number): void {
  p.bevel(x, y, 6, 6, 0xff9ec7, 1);
  p.rect(x + 2, y + 2, 2, 2, 0xffffff);
  p.bevel(x + 6, y + 1, 6, 6, 0x9ed8ff, 1);
  p.rect(x + 8, y + 3, 2, 2, 0xffffff);
  p.bevel(x + 3, y - 5, 6, 6, 0xffe17a, 1);
  p.rect(x + 5, y - 3, 2, 2, 0xffffff);
}

function nightstand(p: PixelCanvas, x: number, y: number, nightmare: boolean): void {
  const wood = nightmare ? 0x2e1e28 : 0xb07c58;
  p.bevel(x, y, 14, 16, wood, 1);
  p.frameRect(x + 2, y + 3, 10, 5, darker(wood, 0.15));
  p.set(x + 7, y + 5, nightmare ? 0x6a5a4a : 0xffd36b);
  p.frameRect(x + 2, y + 9, 10, 5, darker(wood, 0.15));
  p.set(x + 7, y + 11, nightmare ? 0x6a5a4a : 0xffd36b);
  // despertador
  const cx = x + 5;
  const cy = y - 5;
  p.ball(cx - 3, cy - 4, 1.6, 1.6, nightmare ? 0x5a5060 : 0xffd36b, { shine: false });
  p.ball(cx + 3, cy - 4, 1.6, 1.6, nightmare ? 0x5a5060 : 0xffd36b, { shine: false });
  p.ball(cx, cy, 4.5, 4.5, nightmare ? 0x4a2830 : 0xff7a8e);
  p.ball(cx, cy, 3, 3, nightmare ? 0xb8b0a0 : 0xffffff, { shine: false });
  p.set(cx, cy - 1, INK).set(cx, cy - 2, INK).set(cx + 1, cy, INK);
  if (nightmare) p.line(cx - 2, cy - 2, cx + 2, cy + 2, 0x2a1a20);
  // copo de leite / vela
  if (!nightmare) {
    p.rect(x + 10, y - 7, 3, 7, 0xe6f2ff);
    p.rect(x + 10, y - 4, 3, 4, 0xffffff);
  }
}

function wardrobe(p: PixelCanvas, x: number, y: number): void {
  const wood = 0x2e1e28;
  p.bevel(x, y, 16, 34, wood, 1);
  p.rect(x + 1, y, 14, 2, darker(wood, 0.1));
  p.rect(x + 8, y + 3, 6, 30, 0x07030a);
  p.bevel(x + 2, y + 3, 6, 30, lighter(wood, 0.04), 1);
  p.set(x + 6, y + 18, 0x8a7a50);
}

function candle(p: PixelCanvas, x: number, y: number, h: number): void {
  p.rect(x, y - h, 3, h, 0xd8cfc0);
  p.rect(x + 2, y - h, 1, h, 0xb8ae9e);
  p.set(x - 1, y - h + 2, 0xd8cfc0).set(x - 1, y - h + 3, 0xd8cfc0);
  p.rect(x - 1, y, 5, 1, 0x8a8070);
}

function cobweb(p: PixelCanvas, x: number, y: number, dx: number, dy: number): void {
  const c = 0xb8b0c8;
  for (let a = 0; a < 4; a++) p.line(x, y, x + dx * (12 - a * 2) * (a % 2 ? 0.6 : 1), y + dy * (3 + a * 3), c);
  for (const r of [4, 8]) for (let t = 0; t <= 1; t += 0.08) p.set(x + dx * r * (1 - t) * 1.1, y + dy * r * t * 1.1, c);
}

// ------------------------------------------------------------------
// fundo completo
// ------------------------------------------------------------------

export function renderScene(layer: Layer): HTMLCanvasElement {
  const p = new PixelCanvas(NW, NH);
  const night = layer === 'pesadelo';
  const r = rng(night ? 9 : 3);

  // céu
  p.vgrad(0, 0, NW, NH, night ? [0x07030c, 0x14061c, 0x2a0a26, 0x3d0f2a, 0x24081c] : [0x141036, 0x1f1850, 0x2e2370, 0x45338f, 0x5a44a8]);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(r() * NW);
    const y = Math.floor(r() * NH);
    p.set(x, y, night ? (r() < 0.5 ? 0x6a3048 : 0xa86080) : r() < 0.6 ? 0xb9aef0 : 0xffffff);
  }
  // lua
  if (!night) {
    p.glow(NW - 14, 10, 18, 0xfff1c4, 0.35);
    p.ball(NW - 14, 10, 9, 9, 0xfff1c4, { soft: true, shine: false });
    p.ball(NW - 10, 7, 8, 8, 0x1d1650, { shine: false, soft: true });
    p.set(NW - 19, 12, 0xe8d8a0).set(NW - 17, 15, 0xe8d8a0);
  } else {
    p.glow(14, 10, 18, 0xff4a4a, 0.3);
    p.ball(14, 10, 9, 9, 0xd84a4a, { soft: true, shine: false });
    p.line(9, 4, 15, 11, 0x5a0a14).line(15, 11, 12, 18, 0x5a0a14).line(15, 11, 21, 9, 0x5a0a14);
  }
  // nuvens (Sonho) ou névoa e mãos (Pesadelo) lá embaixo
  if (!night) {
    for (let i = 0; i < 12; i++) p.ball(i * 12 - 4 + r() * 4, NH - 6 + r() * 4, 9 + r() * 4, 7, 0x6a58b8, { soft: true, shine: false });
    for (let i = 0; i < 10; i++) p.ball(i * 14 + r() * 4, NH + 1, 9, 6, 0x9a88e0, { soft: true, shine: false });
    for (let i = 0; i < 4; i++) p.ball(r() * NW, 60 + r() * 80, 7 + r() * 5, 2.5, 0x3a2e80, { soft: true, shine: false });
  } else {
    for (let y = NH - 22; y < NH; y++) for (let x = 0; x < NW; x++) {
      const t = (y - (NH - 22)) / 22;
      if (t > bayer(x, y)) p.set(x, y, mix(p.get(x, y) ?? 0, 0x4a1438, 0.6));
    }
    // mãos saindo de baixo da cama
    for (const hx of [8, NW - 14]) {
      p.rect(hx, NH - 18, 3, 18, 0x14060e);
      for (let f = 0; f < 3; f++) p.rect(hx - 2 + f * 3, NH - 22 - (f % 2), 1, 4, 0x14060e);
    }
  }

  bedFrame(p, night);
  quilt(p, night);

  // meio do campo: fita de cetim (Sonho) ou zíper enferrujado (Pesadelo)
  const my = BY + BH / 2;
  if (!night) {
    p.rect(BX, my - 1, BW, 3, 0xff9ec7);
    p.rect(BX, my - 1, BW, 1, 0xffc8de);
    p.rect(BX, my + 1, BW, 1, 0xd8789e);
    const cx = BX + BW / 2;
    p.poly([[cx, my], [cx - 7, my - 4], [cx - 7, my + 4]], 0xff9ec7);
    p.poly([[cx, my], [cx + 7, my - 4], [cx + 7, my + 4]], 0xff9ec7);
    p.ball(cx, my, 2, 2, 0xffc8de, { shine: false });
    p.line(cx - 1, my + 1, cx - 4, my + 7, 0xd8789e).line(cx + 1, my + 1, cx + 4, my + 7, 0xd8789e);
  } else {
    p.rect(BX, my - 1, BW, 3, 0x2a2026);
    for (let x = BX; x < BX + BW; x += 2) {
      p.set(x, my - 1, 0x9a9aa8);
      p.set(x + 1, my + 1, 0x7a7a88);
    }
    const cx = BX + BW / 2 + 9;
    p.bevel(cx - 2, my - 3, 5, 7, 0x8a7a60, 1);
    p.rect(cx - 1, my + 4, 3, 4, 0x6a5a48);
  }

  // travesseiros sob as Lamparinas
  pillow(p, BX + BW / 2, BY + 2 * T, night);
  pillow(p, BX + BW / 2, BY + (BOARD_H - 2) * T, night);

  if (night) {
    // buracos rasgados na colcha
    for (const [hx, hy] of [[BX + 16, BY + 52], [BX + 70, BY + 112]]) {
      p.ellipse(hx, hy, 5, 3.5, 0x050208);
      for (let a = 0; a < Math.PI * 2; a += 0.4) p.set(hx + Math.cos(a) * 6, hy + Math.sin(a) * 4.5, 0x6a5a4a);
    }
    // linhas soltas
    for (let i = 0; i < 3; i++) {
      const x = BX + Math.floor(r() * BW);
      const y = BY + Math.floor(r() * BH);
      p.line(x, y, x + 2, y + 4, 0x8a7a6a);
    }
    // enfeites em volta
    teddy(p, 1, 96, true);
    candle(p, 3, 150, 9);
    candle(p, 9, 152, 6);
    wardrobe(p, NW - 17, 74);
    nightstand(p, NW - 16, 138, true);
    cobweb(p, BX - 9, 1, 1, 1);
    cobweb(p, BX + BW + 8, 1, -1, 1);
    cobweb(p, 0, 40, 1, 1);
  } else {
    books(p, 3, 72);
    teddy(p, 1, 100, false);
    blocks(p, 4, 150);
    nightstand(p, NW - 16, 120, false);
    // lápis de cor
    for (const [i, c] of [[0, 0xff7aa8], [1, 0x7ac7ff], [2, 0x9ee0b4]] as [number, number][]) {
      const x = NW - 15 + i * 4;
      p.rect(x, 160, 3, 12, c).rect(x, 163, 3, 5, 0xffffff);
      p.set(x + 1, 158, c).rect(x, 159, 3, 1, 0xf1d1a8);
    }
  }
  return p.toCanvas();
}

// ------------------------------------------------------------------
// ambiente animado (desenhado a cada quadro, por cima do fundo)
// ------------------------------------------------------------------

const px = (g: CanvasRenderingContext2D, x: number, y: number, c: string, w = 1, h = 1) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};

export function drawAmbient(g: CanvasRenderingContext2D, layer: Layer, t: number): void {
  if (layer === 'sonho') {
    // móbiles pendurados balançando
    for (const [ax, len, ph] of [[7, 34, 0], [NW - 7, 28, 1.7]]) {
      const sw = Math.sin(t * 1.2 + ph) * 3;
      for (let y = 0; y < len; y++) px(g, ax + (sw * y) / len, y, '#cfc4f0');
      const ex = ax + sw;
      const ey = len;
      px(g, ex - 1, ey, '#ffe27a', 3, 3);
      px(g, ex, ey - 1, '#ffe27a', 1, 5);
      px(g, ex - 2, ey + 1, '#ffe27a', 5, 1);
      px(g, ex, ey + 1, '#ffffff');
      const sx = ax + sw * 0.6 + (ph ? -5 : 5);
      for (let y = 0; y < len - 12; y++) px(g, ax + (sw * y) / len + (ph ? -5 : 5) * (y / (len - 12)), y, '#cfc4f0');
      px(g, sx - 1, len - 12, '#9ed8ff', 3, 3);
    }
    // vaga-lumes
    for (let i = 0; i < 7; i++) {
      const x = (i * 37 + t * (6 + i)) % 130;
      const y = 30 + ((i * 53) % 130) + Math.sin(t * 2 + i) * 4;
      const on = Math.sin(t * 3 + i * 2) > -0.2;
      if (on) px(g, x, y, i % 2 ? '#fff6b0' : '#ffe27a');
    }
    // "zzz" subindo do ursinho
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.35 + i / 3) % 1;
      const x = 12 + Math.sin(k * 6) * 2 + k * 4;
      const y = 98 - k * 30;
      if (k < 0.85) {
        g.globalAlpha = 1 - k;
        px(g, x, y, '#e6dcff', 3, 1);
        px(g, x + 1, y + 1, '#e6dcff');
        px(g, x, y + 2, '#e6dcff', 3, 1);
        g.globalAlpha = 1;
      }
    }
    // estrelas piscando
    for (let i = 0; i < 6; i++) {
      if (Math.sin(t * 2.5 + i * 1.3) > 0.7) {
        const x = (i * 61 + 13) % 130;
        const y = (i * 29 + 5) % 60;
        px(g, x - 1, y, '#ffffff', 3, 1);
        px(g, x, y - 1, '#ffffff', 1, 3);
      }
    }
  } else {
    // aranhas descendo
    for (const [ax, base, ph] of [[16, 18, 0], [NW - 16, 24, 2.1]]) {
      const len = base + Math.sin(t * 0.9 + ph) * 8;
      for (let y = 0; y < len; y++) if (y % 2 === 0) px(g, ax, y, '#8a8098');
      px(g, ax - 2, len, '#1a1020', 5, 3);
      px(g, ax - 3, len + 1, '#1a1020', 7, 1);
      px(g, ax - 1, len + 1, '#ff4a5a');
      px(g, ax + 1, len + 1, '#ff4a5a');
    }
    // chamas das velas
    for (const [x, y] of [[4, 141], [10, 146]]) {
      const f = Math.sin(t * 11 + x) > 0 ? 1 : 0;
      px(g, x, y - 1 - f, '#b6ff8a', 1, 2 + f);
      px(g, x, y - 3 - f, '#efffd6');
      g.fillStyle = 'rgba(160,255,120,0.12)';
      g.beginPath();
      g.arc(x + 0.5, y - 2, 5, 0, Math.PI * 2);
      g.fill();
    }
    // olhos piscando nos buracos e no armário
    const eyes: [number, number][] = [
      [BX + 14, BY + 51],
      [BX + 68, BY + 111],
      [NW - 7, 88],
    ];
    eyes.forEach(([x, y], i) => {
      const blink = (t + i * 1.7) % 4.5 < 0.18;
      if (!blink) {
        px(g, x, y, '#ffe14d');
        px(g, x + 3, y, '#ffe14d');
      }
    });
    // névoa passando
    for (let i = 0; i < 5; i++) {
      const x = ((t * (4 + i) + i * 40) % 170) - 20;
      const y = NH - 14 - i * 4;
      g.fillStyle = 'rgba(140,60,120,0.16)';
      g.fillRect(Math.round(x), y, 26, 3);
      g.fillRect(Math.round(x) + 4, y - 1, 16, 1);
    }
    // pulso vermelho de vez em quando
    const pulse = Math.max(0, Math.sin(t * 0.7) - 0.85) * 2;
    if (pulse > 0) {
      g.fillStyle = `rgba(180,20,40,${pulse * 0.25})`;
      g.fillRect(0, 0, NW, NH);
    }
  }
}

// ------------------------------------------------------------------
// laterais: o quarto continua além da cama, para encher telas mais largas que o campo
// ------------------------------------------------------------------

/** asa lateral do cenário (largura nativa múltipla de 4, para o pontilhado casar com o centro) */
export function renderWing(layer: Layer, side: 'left' | 'right', w: number): HTMLCanvasElement {
  const p = new PixelCanvas(w, NH);
  const night = layer === 'pesadelo';
  const r = rng((night ? 40 : 20) + (side === 'left' ? 1 : 2) + w);
  // x global (para o degradê e as estrelas continuarem o centro)
  const gx = side === 'left' ? -w : NW;
  p.ox = -gx;
  p.vgrad(gx, 0, w, NH, night ? [0x07030c, 0x14061c, 0x2a0a26, 0x3d0f2a, 0x24081c] : [0x141036, 0x1f1850, 0x2e2370, 0x45338f, 0x5a44a8]);
  p.ox = 0;
  for (let i = 0; i < (w * NH) / 240; i++) {
    const x = Math.floor(r() * w);
    const y = Math.floor(r() * NH);
    p.set(x, y, night ? (r() < 0.5 ? 0x6a3048 : 0xa86080) : r() < 0.6 ? 0xb9aef0 : 0xffffff);
  }
  // borda de fora fica mais escura (vinheta)
  const outer = (x: number) => (side === 'left' ? x : w - 1 - x);
  for (let y = 0; y < NH; y++)
    for (let x = 0; x < w; x++) {
      const t = 1 - outer(x) / Math.max(1, w);
      if (t * 0.55 > bayer(x, y) + 0.2) p.set(x, y, mix(p.get(x, y)!, night ? 0x050208 : 0x0e0a26, 0.45));
    }
  const X = (x: number) => (side === 'left' ? w - 1 - x : x); // x medido a partir da cama
  if (!night) {
    // nuvens embaixo, continuando as do centro
    for (let i = 0; i < w / 10 + 1; i++) p.ball(X(i * 12), NH - 6 + r() * 4, 9 + r() * 4, 7, 0x6a58b8, { soft: true, shine: false });
    for (let i = 0; i < w / 12 + 1; i++) p.ball(X(i * 14 + 6), NH + 1, 9, 6, 0x9a88e0, { soft: true, shine: false });
    // nuvenzinhas flutuando
    for (let i = 0; i < 3; i++) p.ball(X(6 + r() * (w - 10)), 40 + r() * 100, 5 + r() * 4, 2, 0x3a2e80, { soft: true, shine: false });
    if (w >= 12) {
      // estrelas de papel penduradas
      for (let i = 0; i < Math.min(3, Math.floor(w / 10)); i++) {
        const x = X(5 + i * 9 + Math.floor(r() * 3));
        const len = 14 + Math.floor(r() * 30);
        for (let y = 0; y < len; y++) if (y % 2 === 0) p.set(x, y, 0x8a7ad0);
        p.star(x, len + 2, 3, i % 2 ? 0xffe27a : 0xc8b6ff);
      }
      // brinquedos flutuando no sonho
      const toyX = X(Math.min(w - 8, 8));
      if (side === 'left') {
        // foguete de brinquedo
        p.rect(toyX - 2, 112, 5, 9, 0xeaeaf4).rect(toyX - 1, 110, 3, 2, 0xff6a8a).set(toyX, 109, 0xff6a8a);
        p.set(toyX, 114, 0x6ab8ff).rect(toyX - 3, 119, 1, 3, 0xff6a8a).rect(toyX + 3, 119, 1, 3, 0xff6a8a);
        p.set(toyX, 122, 0xffd25a).set(toyX, 123, 0xff8a3a);
      } else {
        // balão
        p.ball(toyX, 100, 4, 5, 0xff8fb6);
        for (let y = 105; y < 120; y++) p.set(toyX + (y % 4 < 2 ? 0 : 1), y, 0xcfc4f0);
      }
    }
  } else {
    for (let y = NH - 22; y < NH; y++)
      for (let x = 0; x < w; x++) {
        const t = (y - (NH - 22)) / 22;
        if (t > bayer(x, y)) p.set(x, y, mix(p.get(x, y) ?? 0, 0x4a1438, 0.6));
      }
    // olhos no escuro, piscando de leve no desenho estático
    for (let i = 0; i < Math.max(1, Math.floor(w / 12)); i++) {
      const x = X(4 + Math.floor(r() * Math.max(1, w - 8)));
      const y = 30 + Math.floor(r() * 120);
      p.set(x, y, 0xff3a4a).set(x + 3, y, 0xff3a4a).set(x, y - 1, 0x5a0a14).set(x + 3, y - 1, 0x5a0a14);
    }
    if (w >= 12) {
      cobweb(p, side === 'left' ? 0 : w - 1, 0, side === 'left' ? 1 : -1, 1);
      // cortina rasgada
      for (let y = 0; y < 120; y++) {
        const cw = Math.round(5 + Math.sin(y * 0.15) * 2 + (y > 90 ? (y - 90) * -0.15 : 0));
        for (let x = 0; x < cw; x++) p.set(side === 'left' ? x : w - 1 - x, y, x % 3 === 0 ? 0x2a0a1e : 0x3a1028);
      }
    }
  }
  return p.toCanvas();
}

// ------------------------------------------------------------------
// tema da arena: tinge o cenário inteiro (Sótão, Biblioteca, Castelo)
// ------------------------------------------------------------------

const THEME_TINT: Record<string, { c: number; k: number; light: number }> = {
  sotao: { c: 0xc89060, k: 0.28, light: -0.04 },
  biblioteca: { c: 0x3aa08a, k: 0.26, light: 0 },
  castelo: { c: 0xffd8a0, k: 0.24, light: 0.06 },
};

export function themed(src: HTMLCanvasElement, theme?: string): HTMLCanvasElement {
  const t = theme ? THEME_TINT[theme] : undefined;
  if (!t) return src;
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const tr = (t.c >> 16) & 255;
  const tg = (t.c >> 8) & 255;
  const tb = t.c & 255;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const lum = (d[i] + d[i + 1] + d[i + 2]) / 765;
    const k = t.k * (0.4 + lum * 0.6);
    for (let j = 0; j < 3; j++) {
      const v = d[i + j] * (1 - k) + [tr, tg, tb][j] * k * (0.35 + lum) + 255 * t.light;
      d[i + j] = Math.max(0, Math.min(255, v));
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}
