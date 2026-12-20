import { cloudSprite } from './island';
import { INK, PixelCanvas, darker, mix, rng, type Color } from './pixel';
import { unitFrame } from './units';

// Identidade visual de Sonhadores.
// A ideia: o próprio nome se parte em dois — SONHA | DORES. A metade do Sonho é creme e lilás
// com a lua no lugar do "O"; a metade do Pesadelo é magenta podre, escorrendo, com um olho no "O".
// O rasgo diagonal entre os dois mundos é o elemento que se repete nas telas.

const GLYPHS: Record<string, string[]> = {
  S: ['.#####.', '##...##', '##.....', '##.....', '.#####.', '.....##', '.....##', '##...##', '.#####.'],
  O: ['.#####.', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  N: ['##...##', '###..##', '####.##', '##.####', '##..###', '##...##', '##...##', '##...##', '##...##'],
  H: ['##...##', '##...##', '##...##', '##...##', '#######', '##...##', '##...##', '##...##', '##...##'],
  A: ['..###..', '.##.##.', '##...##', '##...##', '#######', '##...##', '##...##', '##...##', '##...##'],
  D: ['######.', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '######.'],
  R: ['######.', '##...##', '##...##', '##...##', '######.', '##.##..', '##..##.', '##...##', '##...##'],
  E: ['#######', '##.....', '##.....', '##.....', '######.', '##.....', '##.....', '##.....', '#######'],
  P: ['######.', '##...##', '##...##', '##...##', '######.', '##.....', '##.....', '##.....', '##.....'],
  L: ['##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '#######'],
};
const GW = 7;
const GH = 9;

/** cores das duas metades do logo (de cima para baixo) */
const DREAM: Color[] = [0xfff6e0, 0xffe9b8, 0xe6d4ff, 0xc8b6ff];
const NIGHT: Color[] = [0xff7ab0, 0xe8407f, 0xa82a78, 0x6e1d6a];

/**
 * Escreve uma palavra na letra do logo. Letras a partir de `nightFrom` são do Pesadelo
 * (magenta escorrendo); `moon`/`eye` trocam aquele "O" pela lua ou pelo olho.
 */
function renderWord(word: string, nightFrom: number, seam: number, moon: number, eye: number, seed = 7): HTMLCanvasElement {
  const gap = 1;
  const W = word.length * (GW + gap) - gap + seam + 4;
  const H = GH + 9;
  const p = new PixelCanvas(W, H);
  const r = rng(seed);
  const ox = 2;
  const oy = 2;
  const xs: number[] = [];
  let x = ox;
  for (let i = 0; i < word.length; i++) {
    if (i === nightFrom && i > 0) x += seam;
    xs.push(x);
    x += GW + gap;
  }
  // 1) extrusão (sombra sólida 2 px para baixo)
  for (let i = 0; i < word.length; i++) {
    const night = i >= nightFrom;
    const g = GLYPHS[word[i]];
    for (let gy = 0; gy < GH; gy++)
      for (let gx = 0; gx < GW; gx++)
        if (g[gy][gx] === '#') for (let d = 1; d <= 2; d++) p.set(xs[i] + gx, oy + gy + d, night ? 0x3a0c3a : 0x5a4ab8);
  }
  // 2) face das letras com degradê
  for (let i = 0; i < word.length; i++) {
    const night = i >= nightFrom;
    const pal = night ? NIGHT : DREAM;
    const g = GLYPHS[word[i]];
    for (let gy = 0; gy < GH; gy++)
      for (let gx = 0; gx < GW; gx++) {
        if (g[gy][gx] !== '#') continue;
        const t = (gy / (GH - 1)) * (pal.length - 1);
        const k = Math.min(pal.length - 2, Math.floor(t));
        p.set(xs[i] + gx, oy + gy, mix(pal[k], pal[k + 1], t - k));
      }
    if (!night) p.set(xs[i] + 1, oy + 1, 0xffffff);
  }
  // 3) lua crescente e olho
  if (moon >= 0) {
    const mx = xs[moon];
    for (let gy = 1; gy < GH - 1; gy++) for (let gx = 2; gx < GW - 2; gx++) p.set(mx + gx, oy + gy, null);
    p.ellipse(mx + 3.5, oy + 4.5, 3.6, 4.6, 0xffd54a);
    p.ellipse(mx + 5, oy + 3.8, 3, 3.9, null as unknown as Color);
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) if (GLYPHS.O[gy][gx] === '#' && p.get(mx + gx, oy + gy) === null) p.set(mx + gx, oy + gy, 0xffe9b8);
    p.set(mx + 1, oy + 3, 0xffffff);
  }
  if (eye >= 0) {
    const ex = xs[eye];
    for (let gy = 2; gy < GH - 2; gy++) for (let gx = 2; gx < GW - 2; gx++) p.set(ex + gx, oy + gy, 0xfff2d0);
    p.rect(ex + 3, oy + 3, 1, 3, 0xff2a3a).set(ex + 2, oy + 4, 0xff2a3a).set(ex + 4, oy + 4, 0xff2a3a);
    p.set(ex + 3, oy + 4, INK);
  }
  // 4) Pesadelo escorrendo por baixo
  for (let i = Math.max(0, nightFrom); i < word.length; i++) {
    const g = GLYPHS[word[i]];
    for (let gx = 0; gx < GW; gx++) {
      if (g[GH - 1][gx] !== '#' || r() > 0.32) continue;
      const len = 1 + Math.floor(r() * 4);
      for (let d = 1; d <= len + 2; d++) p.set(xs[i] + gx, oy + GH - 1 + d, d > len ? 0x3a0c3a : 0x8a2470);
    }
  }
  p.outline(INK);
  return p.toCanvas();
}

let logoCache: HTMLCanvasElement | null = null;
/** o logo SONHA|DORES em pixel art (canvas nativo; escale com image-rendering: pixelated) */
export function logoCanvas(): HTMLCanvasElement {
  return (logoCache ??= renderWord('SONHADORES', 5, 0, 1, 6));
}

const words = new Map<string, HTMLCanvasElement>();
/** "SONHO" e "PESADELO" na letra do logo */
export function sideWord(team: 'sonho' | 'pesadelo'): HTMLCanvasElement {
  let c = words.get(team);
  if (!c) {
    c = team === 'sonho' ? renderWord('SONHO', 99, 0, 1, -1) : renderWord('PESADELO', 0, 0, -1, 7, 3);
    words.set(team, c);
  }
  return c;
}

// ---------------- os dois mundos ----------------

function web(p: PixelCanvas, cx: number, cy: number, R: number, c: Color, a0 = 0, a1 = Math.PI * 2): void {
  const spokes = 9;
  for (let k = 0; k <= spokes; k++) {
    const a = a0 + ((a1 - a0) * k) / spokes;
    p.line(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, c);
  }
  for (let ring = 1; ring <= 4; ring++) {
    const rr = (R * ring) / 4.3;
    for (let k = 0; k < spokes; k++) {
      const aA = a0 + ((a1 - a0) * k) / spokes;
      const aB = a0 + ((a1 - a0) * (k + 1)) / spokes;
      // fio caído no meio (curva para dentro)
      const am = (aA + aB) / 2;
      const mx = cx + Math.cos(am) * rr * 0.86;
      const my = cy + Math.sin(am) * rr * 0.86;
      p.line(cx + Math.cos(aA) * rr, cy + Math.sin(aA) * rr, mx, my, c);
      p.line(mx, my, cx + Math.cos(aB) * rr, cy + Math.sin(aB) * rr, c);
    }
  }
}

function eyes(p: PixelCanvas, x: number, y: number, c: Color): void {
  p.glow(x + 2, y, 5, darker(c, 0.3), 0.5);
  p.rect(x, y, 2, 1, c).rect(x + 4, y, 2, 1, c);
  p.set(x, y - 1, darker(c, 0.4)).set(x + 5, y - 1, darker(c, 0.4));
}

function stamp(g: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, scale = 1, flip = false): void {
  g.save();
  g.imageSmoothingEnabled = false;
  if (flip) {
    g.translate(Math.round(x + img.width * scale), Math.round(y));
    g.scale(-scale, scale);
    g.drawImage(img, 0, 0);
  } else g.drawImage(img, Math.round(x), Math.round(y), img.width * scale, img.height * scale);
  g.restore();
}

/** criatura do Pesadelo como sombra: tudo escuro, só os pontos acesos (olhos, boca) continuam brilhando */
function silhouette(img: HTMLCanvasElement, dark = 0x1a0820, rim = 0x4a1a52): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const a = d.data;
  const W = c.width;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < c.height && a[(y * W + x) * 4 + 3] > 0;
  const out = new Uint8ClampedArray(a);
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (a[i + 3] === 0) continue;
      const mx = Math.max(a[i], a[i + 1], a[i + 2]);
      const mn = Math.min(a[i], a[i + 1], a[i + 2]);
      const sat = mx ? (mx - mn) / mx : 0;
      // só olhos/bocas acesos (vermelho, amarelo, verde) continuam brilhando; roxos e azuis viram sombra
      if (sat > 0.55 && mx > 190 && a[i + 2] < Math.max(a[i], a[i + 1]) * 0.7) continue;
      const col = !solid(x, y - 1) || !solid(x + 1, y) ? rim : dark;
      out[i] = (col >> 16) & 255;
      out[i + 1] = (col >> 8) & 255;
      out[i + 2] = col & 255;
    }
  g.putImageData(new ImageData(out, W, c.height), 0, 0);
  return c;
}

/** metade do Sonho: céu de algodão, lua, nuvens, carneirinhos flutuando, pipa e estrelas */
export function dreamWorld(w: number, h: number): HTMLCanvasElement {
  const p = new PixelCanvas(w, h);
  const r = rng(11);
  p.vgrad(0, 0, w, h, [0x1c1a5e, 0x3a3a9c, 0x6a62d0, 0xa88ae6, 0xe8a8d8, 0xffd0c0]);
  for (let i = 0; i < 70; i++) p.set(Math.floor(r() * w), Math.floor(r() * h * 0.55), r() < 0.7 ? 0xc8c0ff : 0xffffff);
  for (let i = 0; i < 7; i++) p.star(Math.floor(r() * w), Math.floor(r() * h * 0.5), 2, 0xfff6e0);
  // lua grande
  p.glow(w * 0.24, h * 0.13, 22, 0xfff0c0, 0.55);
  p.ellipse(w * 0.24, h * 0.13, 11, 11, 0xffe9a8);
  p.ellipse(w * 0.24 + 5, h * 0.13 - 3, 9, 9, mix(0x1c1a5e, 0x3a3a9c, 0.4));
  p.set(Math.round(w * 0.24 - 7), Math.round(h * 0.13 - 2), 0xffffff);
  // colinas de nuvem embaixo
  for (let i = 0; i < 9; i++) p.ball(i * (w / 7) - 6 + r() * 6, h - 10 + r() * 4, 16 + r() * 5, 11, 0xffe4f0, { soft: true, shine: false });
  for (let i = 0; i < 9; i++) p.ball(i * (w / 7) + r() * 6, h + 2, 14, 9, 0xfff6fa, { soft: true, shine: false });
  const c = p.toCanvas();
  const g = c.getContext('2d')!;
  stamp(g, cloudSprite(3, 0xf4ecff), w * 0.52, h * 0.2);
  stamp(g, cloudSprite(8, 0xe6dcff), -10, h * 0.36);
  stamp(g, cloudSprite(5, 0xffe9f4), w * 0.6, h * 0.5);
  stamp(g, unitFrame('carneirinho', 'player', 'walk', 1, false), w * 0.18, h * 0.3, 1);
  stamp(g, unitFrame('carneirinho', 'player', 'walk', 3, true), w * 0.66, h * 0.43, 1);
  stamp(g, unitFrame('pipa', 'player', 'walk', 0, false), w * 0.74, h * 0.12, 1);
  stamp(g, unitFrame('fada', 'player', 'idle', 0, false), w * 0.08, h * 0.55, 1);
  stamp(g, unitFrame('ursinho', 'player', 'idle', 0, true), w * 0.42, h * 0.62, 1);
  return c;
}

/** metade do Pesadelo: escuridão, teias, olhos, gosma escorrendo e monstros */
export function nightmareWorld(w: number, h: number): HTMLCanvasElement {
  const p = new PixelCanvas(w, h);
  const r = rng(23);
  p.vgrad(0, 0, w, h, [0x2a0c30, 0x1c0822, 0x120618, 0x0a0410, 0x06020a]);
  // névoa magenta
  p.glow(w * 0.7, h * 0.55, 40, 0x5a1050, 0.45);
  p.glow(w * 0.2, h * 0.85, 34, 0x3a0c40, 0.5);
  // teias nos cantos
  web(p, w - 1, h * 0.4, 34, 0x6a5a7a, Math.PI * 0.5, Math.PI * 1.5);
  web(p, 0, h - 1, 30, 0x5a4a6a, -Math.PI * 0.5, 0);
  web(p, w * 0.15, h * 0.42, 14, 0x4a3a5a);
  // fio com a aranha descendo
  p.line(w * 0.55, h * 0.38, w * 0.55, h * 0.56, 0x8a7a9a);
  // olhos na escuridão
  for (const [ex, ey, col] of [[0.12, 0.62, 0xffd23a], [0.8, 0.72, 0xff3a4a], [0.3, 0.9, 0xff3a4a], [0.86, 0.9, 0xffd23a], [0.62, 0.84, 0x9cff6a]] as [number, number, Color][])
    eyes(p, Math.round(w * ex), Math.round(h * ey), col);
  // espinhos no chão
  for (let x = 0; x < w; x += 5) {
    const hh = 4 + Math.floor(r() * 7);
    p.poly([[x, h], [x + 2.5, h - hh], [x + 5, h]], 0x1a0a1e);
  }
  const c = p.toCanvas();
  const g = c.getContext('2d')!;
  const sil = (id: string, state: 'idle' | 'walk', f: number, flip: boolean) => silhouette(unitFrame(id, 'enemy', state, f, flip));
  stamp(g, sil('aranha', 'idle', 0, false), w * 0.55 - 8, h * 0.55);
  stamp(g, sil('monstro', 'idle', 0, true), w * 0.04, h * 0.74);
  stamp(g, sil('dentes', 'walk', 2, false), w * 0.42, h * 0.82);
  stamp(g, sil('sombra', 'idle', 1, true), w * 0.74, h * 0.68);
  g.globalAlpha = 0.4;
  stamp(g, unitFrame('fantasma', 'enemy', 'walk', 1, false), w * 0.74, h * 0.47);
  g.globalAlpha = 1;
  // gosma escorrendo da borda (do rasgo)
  g.fillStyle = '#5a1050';
  for (let x = 0; x < w; x += 3) {
    const len = Math.floor(r() * 9);
    if (len < 3) continue;
    g.fillRect(x, 0, 2, len);
    g.fillRect(x, len, 2, 1);
  }
  return c;
}

/**
 * Pontos (%) de um rasgo diagonal, da esquerda (yl%) até a direita (yr%), com dentes de papel.
 * Use em clip-path: o Sonho fica em cima, o Pesadelo embaixo.
 */
export function tearPoints(yl: number, yr: number, n = 44, seed = 5): [number, number][] {
  const r = rng(seed);
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * 100;
    const base = yl + ((yr - yl) * i) / n;
    pts.push([x, base + (i % 2 === 0 ? -1 : 1) * (0.25 + r() * 0.55)]);
  }
  return pts;
}
