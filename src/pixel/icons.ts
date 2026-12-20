import type { PillowKind } from '../game/save';
import { INK, PixelCanvas, darker, lighter, type Color } from './pixel';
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

// ---------------- travesseiros ----------------

const PILLOW_COLORS: Record<PillowKind, [Color, Color]> = {
  fronha: [0xe6dcff, 0xb9a4f5],
  fofo: [0xbfe0ff, 0x6fb2ff],
  plumas: [0xe0c8ff, 0xa45cff],
  estrelado: [0xfff0b0, 0xffc23a],
};

export const pillowIcon = (kind: PillowKind) =>
  icon(`pillow-${kind}`, 34, 26, (p) => {
    const [base, trim] = PILLOW_COLORS[kind];
    p.ball(16, 13, 14, 9, base, { soft: true });
    for (const [x, y] of [[3, 5], [29, 5], [3, 21], [29, 21]]) p.ball(x, y, 3, 3, base, { soft: true, shine: false });
    // costura
    for (let a = 0; a < Math.PI * 2; a += 0.14) p.set(16 + Math.cos(a) * 11, 13 + Math.sin(a) * 6, trim);
    if (kind === 'estrelado') {
      p.star(16, 13, 3, 0xffffff);
      p.star(9, 10, 2, 0xffffff);
      p.star(23, 16, 2, 0xffffff);
    } else if (kind === 'plumas') {
      for (const [x, y] of [[10, 11], [20, 15], [16, 9]]) p.line(x, y, x + 3, y - 3, 0xffffff).set(x + 1, y - 2, trim);
    } else if (kind === 'fofo') {
      p.ball(16, 13, 4, 3, trim, { shine: false });
      p.set(15, 12, 0xffffff);
    } else {
      p.rect(14, 12, 5, 1, trim);
    }
  });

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
