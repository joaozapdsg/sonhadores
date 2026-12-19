import { INK, PixelCanvas, bayer, darker, lighter, mix, rng, type Color } from './pixel';

// Kit de interface em pixel art: molduras 9-slice (border-image), texturas e o quarto do Guardião.
// Tudo é desenhado em resolução nativa e escalado 3× no CSS (image-rendering: pixelated).
// installUiKit() publica cada peça como variável CSS (--f-*, --t-*, --bg-*).

const url = (p: PixelCanvas) => `url(${p.toCanvas().toDataURL()})`;

/** retângulo de cantos arredondados em pixel: tira `cut` pixels de cada canto (distância manhattan) */
function rr(p: PixelCanvas, x0: number, y0: number, x1: number, y1: number, cut: number, c: Color | ((x: number, y: number) => Color)): void {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const dx = Math.min(x - x0, x1 - x);
      const dy = Math.min(y - y0, y1 - y);
      if (dx + dy < cut) continue;
      p.set(x, y, typeof c === 'number' ? c : c(x, y));
    }
}

// ------------------------------------------------------------------
// molduras
// ------------------------------------------------------------------

interface FrameOpts {
  base: Color;
  light?: Color;
  dark?: Color;
  stitch?: Color | null;
  /** linhas de sombra embaixo (relevo) */
  depth?: number;
  /** recesso: sombra em cima, luz embaixo (barras, poços) */
  sunken?: boolean;
}

/** painel 16×16, fatia 6: contorno, luz em cima, sombra embaixo e costura tracejada (retalho de colcha) */
function panel(o: FrameOpts): PixelCanvas {
  const W = 16;
  const H = 16;
  const p = new PixelCanvas(W, H);
  const light = o.light ?? lighter(o.base, 0.18);
  const dark = o.dark ?? darker(o.base, 0.28);
  const depth = o.depth ?? 2;
  rr(p, 0, 0, W - 1, H - 1, 2, INK);
  if (o.sunken) {
    rr(p, 1, 1, W - 2, H - 2, 1, o.base);
    for (let x = 2; x < W - 2; x++) p.set(x, 1, dark).set(x, 2, mix(dark, o.base, 0.5));
    for (let y = 2; y < H - 2; y++) p.set(1, y, mix(dark, o.base, 0.5));
    for (let x = 2; x < W - 2; x++) p.set(x, H - 2, light);
    return p;
  }
  rr(p, 1, 1, W - 2, H - 2, 1, dark);
  const bodyBottom = H - 2 - depth;
  rr(p, 1, 1, W - 2, bodyBottom, 1, o.base);
  for (let x = 2; x < W - 2; x++) p.set(x, 1, light);
  for (let y = 2; y < bodyBottom; y++) p.set(1, y, mix(light, o.base, 0.5)).set(W - 2, y, mix(dark, o.base, 0.55));
  if (o.stitch) {
    const s = 3;
    const by = bodyBottom - 2;
    for (let x = s; x <= W - 1 - s; x++) if (x % 4 >= 2) p.set(x, s, o.stitch).set(x, by, o.stitch);
    for (let y = s; y <= by; y++) if (y % 4 >= 2) p.set(s, y, o.stitch).set(W - 1 - s, y, o.stitch);
  }
  return p;
}

/** botão gordinho 12×14, fatias 4/4/6/4: brilho no canto e base grossa */
function button(base: Color): PixelCanvas {
  const W = 12;
  const H = 14;
  const p = new PixelCanvas(W, H);
  const light = lighter(base, 0.3);
  const dark = darker(base, 0.3);
  rr(p, 0, 0, W - 1, H - 1, 2, INK);
  rr(p, 1, 1, W - 2, H - 2, 1, dark);
  rr(p, 1, 1, W - 2, H - 5, 1, base);
  for (let x = 2; x < W - 2; x++) p.set(x, 1, light);
  for (let y = 2; y < H - 5; y++) p.set(1, y, mix(light, base, 0.5));
  for (let x = 2; x < W - 2; x++) p.set(x, H - 4, mix(dark, base, 0.4));
  p.set(2, 2, 0xffffff).set(3, 2, lighter(light, 0.3)).set(2, 3, lighter(light, 0.3));
  return p;
}

/** moldura dourada de quadro 22×22, fatia 8, com estrelinhas nos cantos */
function goldFrame(): PixelCanvas {
  const W = 22;
  const H = 22;
  const p = new PixelCanvas(W, H);
  const g = 0xe2a93a;
  rr(p, 0, 0, W - 1, H - 1, 1, INK);
  // perfil da moldura: luz, ouro, sulco, ouro, sombra
  const ring = [0xfff0a8, 0xffd25a, g, 0xa8681c, 0xffc94a, 0xd89a2c, 0x7a4414];
  ring.forEach((c, i) => {
    for (let x = 1 + i; x < W - 1 - i; x++) {
      p.set(x, 1 + i, i === 0 ? c : c);
      p.set(x, H - 2 - i, mix(c, 0x3a2008, 0.3));
    }
    for (let y = 1 + i; y < H - 1 - i; y++) {
      p.set(1 + i, y, c);
      p.set(W - 2 - i, y, mix(c, 0x3a2008, 0.2));
    }
  });
  // borda interna escura (onde encosta a pintura)
  p.frameRect(8, 8, W - 16, H - 16, INK);
  // enfeites nos cantos
  for (const [cx, cy] of [[4, 4], [W - 5, 4], [4, H - 5], [W - 5, H - 5]]) {
    p.rect(cx - 1, cy - 1, 3, 3, 0xffe27a);
    p.set(cx, cy - 2, 0xfff6c2).set(cx, cy + 2, 0xa8681c).set(cx - 2, cy, 0xfff6c2).set(cx + 2, cy, 0xa8681c);
    p.set(cx, cy, 0xffffff);
  }
  // pontinhos (contas) no meio de cada lado
  for (let i = 8; i < W - 8; i += 2) {
    p.set(i, 4, 0xfff0a8);
    p.set(i, H - 5, 0xffd25a);
  }
  for (let j = 8; j < H - 8; j += 2) {
    p.set(4, j, 0xfff0a8);
    p.set(W - 5, j, 0xffd25a);
  }
  return p;
}

/** fita com rabo em forquilha: 30×16 (lados de 10 px, meio estica) */
function ribbon(base: Color): PixelCanvas {
  const W = 30;
  const H = 16;
  const p = new PixelCanvas(W, H);
  const light = lighter(base, 0.28);
  const dark = darker(base, 0.32);
  const back = darker(base, 0.42);
  // rabos de trás, mais baixos que a faixa, com corte em V
  for (const flip of [false, true]) {
    const X = (x: number) => (flip ? W - 1 - x : x);
    for (let y = 4; y < H; y++) {
      const notch = Math.max(0, 3 - Math.abs(y - 10));
      p.set(X(notch), y, INK);
      for (let x = notch + 1; x < 9; x++) p.set(X(x), y, y === H - 1 || y === 4 ? INK : x === notch + 1 ? mix(back, base, 0.3) : back);
    }
    // sombra da dobra, ligando o rabo à faixa
    p.set(X(6), H - 2, INK).set(X(7), H - 2, INK).set(X(7), H - 3, darker(back, 0.3)).set(X(8), H - 3, INK);
  }
  // faixa da frente
  p.rect(5, 0, W - 10, H - 3, INK);
  p.rect(6, 1, W - 12, H - 5, base);
  for (let x = 6; x < W - 6; x++) p.set(x, 1, light).set(x, H - 5, dark);
  for (let x = 6; x < W - 6; x++) if (x % 2 === 0) p.set(x, 3, mix(light, base, 0.55)).set(x, H - 7, mix(dark, base, 0.6));
  return p;
}

/** placa de latão 16×12 (fatia 5) */
function plaque(rivets = true): PixelCanvas {
  const W = 16;
  const H = 12;
  const p = new PixelCanvas(W, H);
  rr(p, 0, 0, W - 1, H - 1, 2, INK);
  rr(p, 1, 1, W - 2, H - 2, 1, 0x8a5418);
  rr(p, 1, 1, W - 2, H - 4, 1, 0xd8a040);
  for (let x = 2; x < W - 2; x++) p.set(x, 1, 0xfff0a8);
  if (rivets) p.set(3, 3, 0x5a3410).set(W - 4, 3, 0x5a3410).set(3, H - 5, 0x5a3410).set(W - 4, H - 5, 0x5a3410);
  return p;
}

/** cabeceira de cama 32×24: topo de madeira com pilares e bolinhas, colcha no meio (fatias 12/8/6/8) */
function headboard(): PixelCanvas {
  const W = 32;
  const H = 24;
  const p = new PixelCanvas(W, H);
  const wood = 0x8a5a3c;
  const woodL = 0xb07a50;
  const woodD = 0x5a3624;
  // pilares
  for (const x0 of [0, W - 8]) {
    p.rect(x0 + 1, 4, 6, H - 4, INK);
    p.rect(x0 + 2, 5, 4, H - 6, wood);
    p.rect(x0 + 2, 5, 1, H - 6, woodL);
    p.rect(x0 + 5, 5, 1, H - 6, woodD);
    // bolinha no topo
    p.ball(x0 + 3.5, 3, 3, 3, 0xffd25a);
    p.set(x0 + 2, 1, 0xffffff);
  }
  // travessa de cima
  p.rect(7, 6, W - 14, 6, INK);
  p.rect(7, 7, W - 14, 4, wood);
  p.rect(7, 7, W - 14, 1, woodL);
  p.rect(7, 10, W - 14, 1, woodD);
  // colcha (fundo)
  p.rect(7, 12, W - 14, H - 18, 0x4a3a90);
  // pé da cama (borda de baixo)
  p.rect(7, H - 6, W - 14, 6, INK);
  p.rect(7, H - 5, W - 14, 4, wood);
  p.rect(7, H - 5, W - 14, 1, woodL);
  // babado da colcha caindo sobre a madeira
  for (let x = 7; x < W - 7; x++) {
    const d = x % 4 < 2 ? 1 : 0;
    p.set(x, H - 6, 0x6a58c0);
    if (d) p.set(x, H - 5, 0x6a58c0);
  }
  p.outline(INK);
  return p;
}

// ------------------------------------------------------------------
// texturas (repetidas)
// ------------------------------------------------------------------

function woodTile(): PixelCanvas {
  const W = 48;
  const H = 16;
  const p = new PixelCanvas(W, H);
  const r = rng(11);
  const base = 0x5a3a2c;
  p.rect(0, 0, W, H, base);
  // tábuas horizontais com veios
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = Math.sin(x * 0.35 + Math.sin(y * 0.9) * 2 + y * 0.6);
      if (v > 0.82) p.set(x, y, 0x6e4836);
      else if (v < -0.9) p.set(x, y, 0x4a2e22);
    }
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(r() * W);
    const y = Math.floor(r() * H);
    p.set(x, y, 0x3a2218).set(x + 1, y, 0x4a2e22);
  }
  // emendas
  p.rect(0, 7, W, 1, 0x3a2218);
  p.rect(Math.floor(W * 0.3), 0, 1, 7, 0x3a2218);
  p.rect(Math.floor(W * 0.75), 8, 1, 8, 0x3a2218);
  p.rect(0, 8, W, 1, 0x6e4836);
  return p;
}

/** trama de tecido sutil para os painéis */
function weaveTile(base: Color): PixelCanvas {
  const p = new PixelCanvas(4, 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) p.set(x, y, (x + y) % 4 === 0 ? lighter(base, 0.05) : (x - y + 4) % 4 === 2 ? darker(base, 0.04) : base);
  return p;
}

/** colcha da cama: losangos acolchoados com estrelinhas */
function quiltTile(): PixelCanvas {
  const S = 16;
  const p = new PixelCanvas(S, S);
  const a = 0x40307e;
  const b = 0x4a3a90;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = (Math.abs(x - 8) + Math.abs(y - 8)) / 8;
      p.set(x, y, d < 1 ? (d > 0.8 ? lighter(b, 0.06) : b) : a);
    }
  // costuras diagonais
  for (let i = 0; i < S; i++) {
    if (i % 2 === 0) {
      p.set(i, (8 - i + S) % S, 0x7a68d0);
      p.set(i, (i + 8) % S, 0x2c2060);
    }
  }
  p.star(8, 8, 2, 0x9a88e8);
  p.set(8, 8, 0xd8ccff);
  return p;
}

// ------------------------------------------------------------------
// o quarto (fundo das telas)
// ------------------------------------------------------------------

function room(): PixelCanvas {
  const W = 130;
  const H = 290;
  const p = new PixelCanvas(W, H);
  const r = rng(77);
  // papel de parede: listras e motivos bordados
  const wallA = 0x1c1550;
  const wallB = 0x221a5e;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, Math.floor((x + 3) / 9) % 2 ? wallA : wallB);
  for (let y = 6; y < H; y += 18)
    for (let x = 0; x < W; x += 18) {
      const col = (x / 18) % 2 === 0;
      const yy = y + (col ? 0 : 9);
      if (col) p.star(x + 7, yy, 2, 0x2e2474).set(x + 7, yy, 0x3a2e88);
      else p.set(x + 7, yy - 1, 0x2e2474).set(x + 6, yy, 0x2e2474).set(x + 6, yy + 1, 0x2e2474).set(x + 7, yy + 2, 0x2e2474);
    }
  // feixe de luar entrando na diagonal
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x - y * 0.55;
      const inBeam = u > 18 && u < 70;
      if (!inBeam) continue;
      const edge = Math.min(u - 18, 70 - u) / 10;
      const t = Math.min(1, edge) * (1 - y / H) * 0.55;
      if (t > bayer(x, y)) p.set(x, y, mix(p.get(x, y)!, 0x6a5ad0, 0.32));
    }
  // rodapé: lambri de madeira
  const wy = 222;
  p.rect(0, wy, W, 3, 0x3a2218);
  p.rect(0, wy + 1, W, 1, 0x8a5a3c);
  for (let y = wy + 3; y < H; y++)
    for (let x = 0; x < W; x++) {
      const panelX = x % 26;
      const c = panelX < 2 ? 0x2a1a14 : panelX === 2 ? 0x5a3a2c : 0x3e2a20;
      p.set(x, y, (y - wy) % 30 === 4 ? 0x2a1a14 : c);
    }
  // cortinas nas laterais
  for (const flip of [false, true]) {
    const X = (x: number) => (flip ? W - 1 - x : x);
    const cw = 15;
    for (let y = 0; y < wy + 2; y++) {
      // a cortina afina onde é amarrada (y ~ 150) e abre embaixo
      const tie = 150;
      const k = y < tie ? 1 - (y / tie) * 0.45 : 0.55 + ((y - tie) / (wy - tie)) * 0.4;
      const w = Math.round(cw * k);
      for (let x = 0; x < w; x++) {
        const fold = Math.sin((x / Math.max(1, w)) * Math.PI * 3);
        const c = fold > 0.55 ? 0x8a4ab8 : fold < -0.4 ? 0x4a2470 : 0x6a3496;
        p.set(X(x), y, c);
      }
      p.set(X(w), y, INK);
    }
    // amarração dourada
    p.rect(flip ? W - 9 : 0, 149, 9, 2, 0xffd25a);
    p.ball(X(8), 150, 2.5, 2.5, 0xffe27a);
    p.line(X(8), 152, X(6), 158, 0xffd25a).line(X(8), 152, X(10), 157, 0xd89a2c);
    // varão
    p.rect(flip ? W - 20 : 0, 0, 20, 3, 0x8a5a3c);
    p.rect(flip ? W - 20 : 0, 0, 20, 1, 0xb07a50);
  }
  // estrelinhas de papel penduradas (móbile) entre as cortinas
  for (let i = 0; i < 4; i++) {
    const x = 26 + i * 26 + Math.floor(r() * 6);
    const len = 8 + Math.floor(r() * 10);
    for (let y = 0; y < len; y++) if (y % 2 === 0) p.set(x, y, 0x5a4ab0);
    p.star(x, len + 2, 3, i % 2 ? 0xffe27a : 0xc8b6ff);
  }
  // vinheta pontilhada nas bordas
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x - W / 2) / (W / 2);
      const dy = Math.abs(y - H * 0.45) / (H * 0.55);
      const v = Math.max(0, Math.hypot(dx * 0.9, dy) - 0.75) * 1.6;
      if (v > bayer(x, y)) p.set(x, y, mix(p.get(x, y)!, 0x08051a, 0.45));
    }
  return p;
}

// ------------------------------------------------------------------

let installed = false;
export function installUiKit(): void {
  if (installed) return;
  installed = true;
  const vars: Record<string, string> = {
    '--f-quilt': url(panel({ base: 0x2e2366, stitch: 0x5a4ab8 })),
    '--f-gold': url(panel({ base: 0x5a3a12, light: 0xa87a2a, dark: 0x3a2408, stitch: 0xffc94a })),
    '--f-gold-plain': url(panel({ base: 0x6a4614, light: 0xffc94a, dark: 0x3a2408 })),
    '--f-night': url(panel({ base: 0x3a1430, stitch: 0x8a3a6a })),
    '--f-sky': url(panel({ base: 0x2a4a8a, stitch: 0x6a9ae8 })),
    '--f-well': url(panel({ base: 0x120c2c, light: 0x3a2e70, dark: 0x05030f, sunken: true })),
    '--f-paper': url(panel({ base: 0xefe2c4, light: 0xfff8e6, dark: 0xb89a70, stitch: 0xc8a87a })),
    '--b-gold': url(button(0xffbe30)),
    '--b-blue': url(button(0x4a78f0)),
    '--b-green': url(button(0x38b870)),
    '--b-red': url(button(0xd8385a)),
    '--b-purple': url(button(0x6a4ac8)),
    '--b-gray': url(button(0x4a4460)),
    '--f-frame': url(goldFrame()),
    '--f-ribbon': url(ribbon(0xffc93c)),
    '--f-ribbon-purple': url(ribbon(0x7a50d8)),
    '--f-ribbon-red': url(ribbon(0xe8506e)),
    '--f-plaque': url(plaque()),
    '--f-tag': url(plaque(false)),
    '--f-bed': url(headboard()),
    '--t-wood': url(woodTile()),
    '--t-weave': url(weaveTile(0x2e2366)),
    '--t-quilt': url(quiltTile()),
    '--bg-room': url(room()),
  };
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(vars)) root.setProperty(k, v);
}
