import type { PillowKind } from '../game/save';
import { INK, PixelCanvas, darker, lighter, mix, type Color } from './pixel';
import { NH, NW, renderScene, themed } from './scenery';

// Ícones da interface em pixel art, devolvidos como data URL (para <img>).

const cache = new Map<string, string>();
function icon(key: string, w: number, h: number, draw: (p: PixelCanvas) => void, outline = true): string {
  let url = cache.get(key);
  if (!url) {
    const p = new PixelCanvas(w + 2, h + 2);
    p.ox = 1;
    p.oy = 1;
    draw(p);
    p.ox = 0;
    p.oy = 0;
    if (outline) p.outline(INK);
    url = p.toCanvas().toDataURL();
    cache.set(key, url);
  }
  return url;
}

export const gemIcon = () =>
  icon('gem', 14, 14, (p) => {
    const c = 0x4ad8ff;
    p.poly([[2, 4], [5, 1], [8, 1], [11, 4], [6.5, 11]], c);
    p.poly([[2, 4], [5, 1], [6.5, 4]], lighter(c, 0.2));
    p.poly([[6.5, 4], [11, 4], [6.5, 11]], darker(c, 0.15));
    p.rect(2, 4, 9, 1, lighter(c, 0.1));
    p.set(4, 3, 0xffffff);
  });

export const dustIcon = () =>
  icon('dust', 14, 14, (p) => {
    // frasquinho com poeira de sonho brilhando
    p.rect(5, 1, 3, 2, 0x9a6a48);
    p.ball(6.5, 7.5, 4.5, 4.5, 0xc8b6ff);
    p.ball(6.5, 8.5, 3.5, 3, 0xffe27a, { shine: false });
    p.set(5, 8, 0xffffff).set(8, 9, 0xffffff).set(6, 10, 0xfff6c2);
    p.set(4, 5, 0xffffff);
  });

export const trophyIcon = () =>
  icon('trophy', 14, 14, (p) => {
    const g = 0xffc93c;
    p.rect(3, 1, 7, 5, g);
    p.ball(6.5, 5, 3.5, 3, g, { shine: false });
    p.rect(1, 2, 2, 3, g).rect(10, 2, 2, 3, g);
    p.rect(5, 8, 3, 2, darker(g, 0.1));
    p.rect(3, 10, 7, 2, 0x9a6a48);
    p.rect(4, 2, 1, 3, 0xfff1b0);
  });

export const starIcon = () =>
  icon('star', 12, 12, (p) => {
    p.poly(
      Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (Math.PI / 5) * i;
        const r = i % 2 === 0 ? 5 : 2.4;
        return [5 + Math.cos(a) * r, 5.5 + Math.sin(a) * r] as [number, number];
      }),
      0xffd84a,
    );
    p.set(4, 4, 0xffffff);
  });

export const lockIcon = () =>
  icon('lock', 12, 14, (p) => {
    p.rect(3, 1, 4, 1, 0xb8b0c8).rect(2, 2, 1, 4, 0xb8b0c8).rect(7, 2, 1, 4, 0xb8b0c8);
    p.bevel(1, 6, 8, 6, 0xffc93c, 1);
    p.rect(4, 8, 2, 2, INK);
  });

export const clockIcon = () =>
  icon('clock', 12, 12, (p) => {
    p.ball(5, 5, 4.5, 4.5, 0xf1eaff, { shine: false });
    p.rect(5, 2, 1, 4, INK).rect(5, 5, 3, 1, INK);
  });

export const checkIcon = () =>
  icon('check', 12, 12, (p) => {
    p.line(1, 5, 4, 8, 0x7dffb0).line(4, 8, 9, 2, 0x7dffb0);
    p.line(1, 6, 4, 9, 0x4ac080).line(4, 9, 9, 3, 0x4ac080);
  });

// ---------------- pacotes de sonho ----------------
// Pacotes de cartas metalizados (os "travesseiros" de antes). A profundidade do sono dá o nível:
// Cochilo, Soneca, Sono Profundo e Sonho Estrelado.

const PACK: Record<PillowKind, { body: [Color, Color, Color]; crimp: Color; foil: Color }> = {
  fronha: { body: [0x8f86c8, 0x6a5fae, 0x4a3f8c], crimp: 0xd6d0f0, foil: 0xe6dcff },
  fofo: { body: [0x5aa8ff, 0x3a7ee0, 0x2a56b0], crimp: 0xbfe0ff, foil: 0xd8f0ff },
  plumas: { body: [0xc06cff, 0x8e44e0, 0x5e2aa8], crimp: 0xe8c8ff, foil: 0xf4e0ff },
  estrelado: { body: [0xffd04a, 0xf0a020, 0xc06a10], crimp: 0xfff0b0, foil: 0xfffbe0 },
};
export const PACK_W = 26;
export const PACK_H = 36;
/** linha onde o pacote rasga (o topo serrilhado sai inteiro) */
export const PACK_TEAR = 6;

function drawPack(p: PixelCanvas, kind: PillowKind): void {
  const c = PACK[kind];
  const W = PACK_W;
  const H = PACK_H;
  // corpo com degradê e laterais escurecidas (volume de plástico)
  p.vgrad(1, 4, W - 2, H - 8, [c.body[0], c.body[1], c.body[2]]);
  for (let y = 4; y < H - 4; y++) {
    p.set(1, y, darker(c.body[2], 0.1)).set(W - 2, y, darker(c.body[2], 0.15));
    p.set(2, y, lighter(c.body[0], 0.12));
  }
  // serrilhado de cima e de baixo (o "crimp" do pacote)
  for (const [y0, top] of [[0, true], [H - 4, false]] as [number, boolean][]) {
    p.rect(0, y0, W, 4, c.crimp);
    for (let x = 0; x < W; x += 2) p.rect(x, y0 + 1, 1, 2, darker(c.crimp, 0.14));
    for (let x = 1; x < W; x += 2) p.set(x, top ? y0 : y0 + 3, null);
  }
  // picote: onde o dedo rasga
  for (let x = 2; x < W - 2; x += 2) p.set(x, PACK_TEAR, lighter(c.body[0], 0.3));
  // faixa de foil na diagonal
  for (let y = 4; y < 15; y++) {
    const x = Math.round(W * 0.95 - y * 0.55);
    for (let k = 0; k < 3; k++) if (x + k > 2 && x + k < W - 2) p.set(x + k, y, mix(c.body[Math.min(2, Math.floor((y / H) * 3))], c.foil, k === 1 ? 0.75 : 0.45));
  }
  // emblema no centro, dentro de um medalhão
  const cx = 13;
  const cy = 17;
  p.ellipse(cx, cy, 7.5, 7.5, darker(c.body[2], 0.35));
  p.ellipse(cx, cy, 6.5, 6.5, 0x1c1440);
  if (kind === 'fronha') {
    // lua crescente
    p.ellipse(cx, cy, 4.5, 4.5, 0xffe9a8);
    p.ellipse(cx + 2, cy - 1, 4, 4, 0x1c1440);
    p.set(cx - 3, cy - 1, 0xffffff);
  } else if (kind === 'fofo') {
    // nuvem com lua
    p.ellipse(cx + 2, cy - 2, 2.5, 2.5, 0xffe9a8);
    p.ball(cx - 2, cy + 1, 3, 2.5, 0xf1eaff, { soft: true, shine: false });
    p.ball(cx + 2, cy + 2, 3, 2.2, 0xf1eaff, { soft: true, shine: false });
    p.rect(cx - 4, cy + 2, 8, 2, 0xf1eaff);
  } else if (kind === 'plumas') {
    // pena
    p.line(cx - 3, cy + 4, cx + 3, cy - 4, 0xffffff);
    p.line(cx - 2, cy + 4, cx + 3, cy - 3, 0xe0c8ff);
    p.line(cx - 1, cy + 1, cx - 1, cy - 2, 0xe0c8ff).line(cx + 1, cy - 1, cx + 2, cy + 1, 0xe0c8ff);
    p.line(cx - 4, cy + 5, cx - 2, cy + 3, 0x9a6a48);
  } else {
    // estrela grande
    p.poly(
      Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (Math.PI / 5) * i;
        const r = i % 2 === 0 ? 5.2 : 2.3;
        return [cx + 0.5 + Math.cos(a) * r, cy + 0.6 + Math.sin(a) * r] as [number, number];
      }),
      0xffe14d,
    );
    p.set(cx - 1, cy - 1, 0xffffff).set(cx, cy - 2, 0xffffff);
  }
  // estrelinhas e a faixa de baixo
  p.star(5, 9, 1, c.foil).star(21, 25, 1, c.foil).star(20, 10, kind === 'estrelado' ? 2 : 1, 0xffffff);
  p.rect(3, 26, W - 6, 4, darker(c.body[2], 0.3));
  p.rect(3, 26, W - 6, 1, darker(c.body[2], 0.1));
  // fileira de estrelinhas na faixa (uma por "nível" do pacote)
  const n = { fronha: 1, fofo: 2, plumas: 3, estrelado: 4 }[kind];
  for (let i = 0; i < n; i++) p.star(13 - (n - 1) * 2.5 + i * 5, 28, 2, i === 0 && kind === 'estrelado' ? 0xffffff : c.foil);
}

/** ícone do pacote (data URL) — o nome antigo continua para não mexer em tudo */
export const pillowIcon = (kind: PillowKind) => icon(`pack-${kind}`, PACK_W, PACK_H, (p) => drawPack(p, kind));

/** o pacote em duas partes para rasgar: topo serrilhado e corpo (mesma largura, com contorno) */
export function packParts(kind: PillowKind): { top: HTMLCanvasElement; body: HTMLCanvasElement; w: number; h: number } {
  const p = new PixelCanvas(PACK_W + 2, PACK_H + 2);
  p.ox = 1;
  p.oy = 1;
  drawPack(p, kind);
  p.ox = 0;
  p.oy = 0;
  p.outline(INK);
  const full = p.toCanvas();
  const cut = PACK_TEAR + 1;
  const slice = (y: number, hh: number) => {
    const c = document.createElement('canvas');
    c.width = full.width;
    c.height = hh;
    c.getContext('2d')!.drawImage(full, 0, y, full.width, hh, 0, 0, full.width, hh);
    return c;
  };
  return { top: slice(0, cut), body: slice(cut, full.height - cut), w: full.width, h: full.height };
}

// ---------------- abas ----------------

export const tabIcon = (tab: string) =>
  icon(`tab-${tab}`, 20, 20, (p) => {
    if (tab === 'loja') {
      p.bevel(3, 7, 13, 10, 0xff8fb6, 1);
      p.rect(3, 7, 13, 2, 0xffc2d8);
      p.rect(6, 3, 1, 5, 0x9a6a48).rect(12, 3, 1, 5, 0x9a6a48).rect(7, 2, 5, 1, 0x9a6a48);
      p.ball(9.5, 12, 2.2, 2.2, 0xffe27a, { shine: false });
      p.ball(10.5, 11, 1.8, 1.8, 0xff8fb6, { shine: false });
    } else if (tab === 'cartas') {
      p.bevel(2, 4, 9, 13, 0x8fc0ff, 1);
      p.bevel(8, 2, 9, 13, 0xc58bff, 1);
      p.star(12, 8, 2, 0xffe27a);
    } else if (tab === 'jogar') {
      // duas espadinhas cruzadas
      for (const flip of [false, true]) {
        const X = (x: number) => (flip ? 19 - x : x);
        for (let i = 0; i < 12; i++) {
          p.set(X(3 + i), 2 + i, 0xe6ecff);
          p.set(X(4 + i), 2 + i, 0xb8c4e0);
        }
        p.set(X(3), 2, 0xffffff);
        // guarda dourada, cabo e pomo
        p.line(X(12), 16, X(16), 12, 0xffc93c);
        p.line(X(13), 16, X(16), 13, 0xd8962a);
        p.set(X(16), 16, 0x8a5a3c).set(X(17), 17, 0x8a5a3c);
        p.rect(Math.min(X(18), X(19)), 18, 2, 2, 0xffc93c);
      }
    } else if (tab === 'missoes') {
      p.bevel(4, 3, 11, 14, 0xf1e3c6, 1);
      p.rect(3, 2, 13, 2, 0xc8a27a).rect(3, 16, 13, 2, 0xc8a27a);
      for (const y of [7, 10, 13]) p.rect(6, y, 7, 1, 0x9a7a5a);
      p.set(6, 7, 0x4ac080).set(6, 10, 0x4ac080);
    } else {
      // perfil: carinha com touca
      p.ball(9.5, 11, 6, 6, 0xffd2a8);
      p.poly([[3, 8], [16, 8], [13, 2], [6, 1], [17, 0]], 0x6a5acd);
      p.rect(3, 7, 14, 2, 0xffffff);
      p.set(7, 11, INK).set(12, 11, INK).set(6, 13, 0xff9fb0).set(13, 13, 0xff9fb0);
    }
  });

export const avatarIcon = () =>
  icon('avatar', 30, 30, (p) => {
    p.vgrad(0, 0, 28, 28, [0x2a1d5c, 0x4a35a8]);
    p.star(5, 5, 2, 0xffffff);
    p.star(22, 7, 1, 0xffffff);
    p.ball(14, 18, 9, 9, 0xffd2a8);
    p.poly([[4, 14], [24, 14], [21, 5], [12, 2], [27, 1]], 0x6a5acd);
    p.rect(4, 12, 21, 3, 0xffffff);
    p.ball(27, 2, 2, 2, 0xffe14d, { shine: false });
    p.rect(9, 18, 3, 2, INK).rect(16, 18, 3, 2, INK);
    p.set(9, 18, 0xffffff).set(16, 18, 0xffffff);
    p.rect(8, 22, 2, 1, 0xff9fb0).rect(18, 22, 2, 1, 0xff9fb0);
    p.rect(12, 23, 4, 1, 0xb45a5a);
    p.rect(4, 26, 20, 2, 0x8cbcff);
  });

// ---------------- arte da arena (prévia no início) ----------------

const arenaCache = new Map<number, string>();
export function arenaArt(rounds: ('sonho' | 'pesadelo')[], id: number, theme?: string): string {
  let url = arenaCache.get(id);
  if (!url) {
    const c = document.createElement('canvas');
    c.width = NW;
    c.height = NH;
    const g = c.getContext('2d')!;
    g.drawImage(themed(renderScene(rounds[0]), theme), 0, 0);
    if (rounds.length > 1) {
      // metade Pesadelo, separada por um rasgo de papel na diagonal
      const night = themed(renderScene(rounds[1]), theme);
      for (let y = 0; y < NH; y++) {
        const tooth = [0, 1, 2, 1, 0, -1, -1, 0][y % 8] + ((y * 7) % 13 === 0 ? 2 : 0);
        const bx = Math.round(NW * 0.5 + (NH / 2 - y) * 0.3 + tooth);
        g.drawImage(night, bx, y, NW - bx, 1, bx, y, NW - bx, 1);
        // borda do papel rasgado: fibra clara + contorno
        g.fillStyle = '#f4ecff';
        g.fillRect(bx - 1, y, 2, 1);
        g.fillStyle = '#140c22';
        g.fillRect(bx + 1, y, 1, 1);
        if (y % 3 === 0) g.fillRect(bx - 2, y, 1, 1);
      }
    }
    url = c.toDataURL();
    arenaCache.set(id, url);
  }
  return url;
}

/** céu estrelado de fundo das telas (pixel art), como data URL */
let skyUrl = '';
export function skyBackdrop(): string {
  if (!skyUrl) {
    const p = new PixelCanvas(120, 200);
    p.vgrad(0, 0, 120, 200, [0x0e0a22, 0x15103a, 0x1e1650, 0x2a1d62, 0x3a2672]);
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) p.set(Math.floor(r() * 120), Math.floor(r() * 200), r() < 0.7 ? 0x8a7ad0 : 0xffffff);
    for (let i = 0; i < 6; i++) p.star(Math.floor(r() * 120), Math.floor(r() * 150), 2, 0xe6dcff);
    for (let i = 0; i < 8; i++) p.ball(i * 18 - 6 + r() * 6, 196 + r() * 4, 12 + r() * 4, 8, 0x4a3a90, { soft: true, shine: false });
    for (let i = 0; i < 8; i++) p.ball(i * 17 + r() * 6, 202, 11, 7, 0x5e4ab0, { soft: true, shine: false });
    skyUrl = p.toCanvas().toDataURL();
  }
  return skyUrl;
}

// ---------------- insígnias e estrela de nível ----------------

const EMBLEMS: Record<string, string[]> = {
  estrela: ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '#.....#'],
  trofeu: ['#######', '#.###.#', '.#####.', '..###..', '...#...', '..###..', '.#####.'],
  lua: ['..###..', '.##....', '##.....', '##.....', '##.....', '.##....', '..###..'],
  gema: ['.#####.', '##.#.##', '#######', '.#####.', '..###..', '...#...', '.......'],
  espada: ['......#', '.....#.', '....#..', '#..#...', '.##....', '.##....', '#..#...'],
  caveira: ['.#####.', '#######', '#..#..#', '#######', '.##.##.', '..###..', '.#.#.#.'],
  sol: ['#..#..#', '.#####.', '.#####.', '#######', '.#####.', '.#####.', '#..#..#'],
  coroa: ['#..#..#', '##.#.##', '#######', '#######', '#######', '.......', '#######'],
  nuvem: ['.......', '..##...', '.####..', '.######', '#######', '#######', '.......'],
  olho: ['.......', '..###..', '.#...#.', '#..#..#', '.#...#.', '..###..', '.......'],
  chama: ['...#...', '..##...', '..###.#', '.#####.', '###.###', '##...##', '.#####.'],
  coracao: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...', '.......'],
};

const TIER_METAL: Record<string, { rim: Color; face: Color; ribbon: [Color, Color] }> = {
  bronze: { rim: 0xd08a4a, face: 0x7a4626, ribbon: [0xe0485a, 0x9a2438] },
  prata: { rim: 0xe0e6f4, face: 0x5a6688, ribbon: [0x4a8aff, 0x2a52b0] },
  ouro: { rim: 0xffd04a, face: 0x8a5a14, ribbon: [0xa45cff, 0x6a2ab8] },
  sonho: { rim: 0xffb8e8, face: 0x4a2a8a, ribbon: [0x5ad8ff, 0xff7ab0] },
};

/** medalha de insígnia: fita em V em cima, medalhão com aro de metal e o emblema */
export const badgeIcon = (tier: string, emblem: string) =>
  icon(`badge-${tier}-${emblem}`, 22, 30, (p) => {
    const m = TIER_METAL[tier] ?? TIER_METAL.bronze;
    // fita
    p.poly([[4, 0], [10, 0], [12, 12], [8, 10], [6, 13]], m.ribbon[0]);
    p.poly([[12, 0], [18, 0], [16, 13], [14, 10], [10, 12]], m.ribbon[1]);
    p.rect(4, 0, 6, 1, lighter(m.ribbon[0], 0.2)).rect(12, 0, 6, 1, lighter(m.ribbon[1], 0.2));
    // medalhão
    p.ellipse(11, 19.5, 10, 10, darker(m.rim, 0.25));
    p.ellipse(11, 19, 10, 9.6, m.rim);
    p.ellipse(11, 19, 7.6, 7.4, darker(m.rim, 0.35));
    p.ellipse(11, 19, 7, 6.8, m.face);
    // brilho do aro
    p.set(4, 14, 0xffffff).set(5, 13, lighter(m.rim, 0.3)).set(6, 12, lighter(m.rim, 0.3));
    // emblema com sombra
    const e = EMBLEMS[emblem] ?? EMBLEMS.estrela;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (e[y][x] === '#') p.set(8 + x, 17 + y, darker(m.face, 0.4));
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (e[y][x] === '#') p.set(8 + x, 16 + y, y < 2 ? 0xffffff : lighter(m.rim, 0.25));
  });

/** estrela grande do nível do Guardião (o número vai por cima, em HTML) */
export const levelStarIcon = () =>
  icon('level-star', 34, 34, (p) => {
    const pts = (r1: number, r2: number, cx = 16.5, cy = 17.5) =>
      Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (Math.PI / 5) * i;
        const r = i % 2 === 0 ? r1 : r2;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as [number, number];
      });
    p.poly(pts(17, 8.2, 16.5, 18.5), 0xc06a10);
    p.poly(pts(17, 8.2), 0xffc93c);
    p.poly(pts(13, 6.4), 0xffe27a);
    p.poly(pts(9, 4.6, 16.5, 18.5), 0xf0a020);
    p.set(10, 9, 0xffffff).set(11, 10, 0xffffff).set(9, 15, 0xfff6c2);
  });
