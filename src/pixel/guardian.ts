import { INK, PixelCanvas, darker, lighter, type Color } from './pixel';

// O Guardião: menino ou menina de pijama, touca e lamparina. Todo o visual é personalizável.

export interface Look {
  skin: number;
  hair: number;
  hairStyle: number;
  cap: number;
  tip: number;
  pj: number;
  pattern: number;
  shoes: number;
}

export const LOOK_OPTIONS = {
  skin: [0xffe4cc, 0xffd2a8, 0xe8b088, 0xc68a5c, 0x9a643e, 0x6a4028] as Color[],
  hair: [0x7a4a30, 0x2a1a18, 0xe8c060, 0xc8542c, 0xb8b4d0, 0xff8ac0, 0x5a8ae8] as Color[],
  hairStyle: ['Curto', 'Cachos', 'Tranças', 'Topete'],
  cap: [0x6a5acd, 0xd84a5a, 0x3a8ae0, 0x3aa070, 0xf0b030, 0xff8ac0, 0x3a3050] as Color[],
  tip: ['Pompom', 'Estrela', 'Lua'],
  pj: [0x8cbcff, 0xffa8c8, 0x9ae0b0, 0xffe08a, 0xc8a8ff, 0xff9a7a, 0xe8e8f0] as Color[],
  pattern: ['Listras', 'Bolinhas', 'Liso', 'Estrelas'],
  shoes: [0xff9fb0, 0x8cbcff, 0xf4f0ff, 0xb07a50, 0x9ae0b0] as Color[],
};

export type LookKey = keyof Look;

export const DEFAULT_LOOK: Look = { skin: 1, hair: 0, hairStyle: 0, cap: 0, tip: 0, pj: 0, pattern: 0, shoes: 0 };

export function randomLook(): Look {
  const pick = (n: number) => Math.floor(Math.random() * n);
  return {
    skin: pick(LOOK_OPTIONS.skin.length),
    hair: pick(LOOK_OPTIONS.hair.length),
    hairStyle: pick(LOOK_OPTIONS.hairStyle.length),
    cap: pick(LOOK_OPTIONS.cap.length),
    tip: pick(LOOK_OPTIONS.tip.length),
    pj: pick(LOOK_OPTIONS.pj.length),
    pattern: pick(LOOK_OPTIONS.pattern.length),
    shoes: pick(LOOK_OPTIONS.shoes.length),
  };
}

export type Facing = 'down' | 'up' | 'side';
/** ponto dos pés dentro do quadro */
export const G_FEET: [number, number] = [9, 21];

const cache = new Map<string, HTMLCanvasElement>();
const lookKey = (l: Look) => `${l.skin}${l.hair}${l.hairStyle}${l.cap}${l.tip}${l.pj}${l.pattern}${l.shoes}`;

function tipArt(p: PixelCanvas, x: number, y: number, kind: number): void {
  if (kind === 1) {
    p.star(x, y, 2, 0xffe14d);
    p.set(x, y, 0xffffff);
  } else if (kind === 2) {
    p.set(x, y - 1, 0xfff3c8).set(x - 1, y, 0xfff3c8).set(x - 1, y + 1, 0xfff3c8).set(x, y + 2, 0xfff3c8).set(x + 1, y + 2, 0xe8d8a0);
  } else p.ball(x, y, 1.6, 1.6, 0xffe14d, { shine: false });
}

function pajamaTop(p: PixelCanvas, x: number, y: number, w: number, h: number, base: Color, pattern: number, front: boolean): void {
  p.rect(x, y, w, h, base);
  const dk = darker(base, 0.2);
  if (pattern === 0) for (let j = 1; j < h; j += 2) p.rect(x, y + j, w, 1, dk);
  else if (pattern === 1) {
    for (let j = 1; j < h; j += 2) for (let i = (j % 4 === 1 ? 1 : 3); i < w; i += 4) p.set(x + i, y + j, 0xffffff);
  } else if (pattern === 3) {
    for (let j = 1; j < h - 1; j += 3) for (let i = (j % 6 === 1 ? 1 : 4); i < w - 1; i += 5) p.set(x + i, y + j, 0xffe14d);
  } else if (front) {
    p.rect(x + 1, y, w - 2, 1, lighter(base, 0.25));
  }
  p.rect(x, y + h - 1, w, 1, dk);
}

export function guardianFrame(look: Look, dir: Facing, frame: number, flip: boolean): HTMLCanvasElement {
  const key = `${lookKey(look)}|${dir}|${frame}|${flip}`;
  let c = cache.get(key);
  if (c) return c;
  const O = LOOK_OPTIONS;
  const skin = O.skin[look.skin] ?? O.skin[1];
  const hair = O.hair[look.hair] ?? O.hair[0];
  const cap = O.cap[look.cap] ?? O.cap[0];
  const pj = O.pj[look.pj] ?? O.pj[0];
  const pjS = darker(pj, 0.28);
  const shoe = O.shoes[look.shoes] ?? O.shoes[0];
  const style = look.hairStyle;

  const p = new PixelCanvas(18, 24);
  p.ox = 2;
  p.oy = 2;
  const walking = frame >= 0;
  const bob = walking && frame % 2 === 1 ? 1 : 0;
  const lf = walking && frame === 1 ? -1 : 0;
  const rf = walking && frame === 3 ? -1 : 0;

  if (dir === 'side') {
    const sw = walking ? [0, 2, 0, -2][frame] : 0;
    p.rect(5 - sw / 2, 14, 2, 3, pjS).rect(5 - sw / 2, 17, 3, 2, darker(shoe, 0.15));
    p.rect(6 + sw / 2, 14, 2, 3, pj).rect(6 + sw / 2, 17, 3, 2, shoe).set(8 + sw / 2, 17, 0xffffff);
    // tranças/cachos atrás
    if (style === 2) p.rect(2, 5 + bob, 2, 6, hair).set(2, 10 + bob, cap).set(3, 10 + bob, cap);
    if (style === 1) p.ball(3, 6 + bob, 2, 2, hair, { shine: false });
    pajamaTop(p, 3, 8 + bob, 7, 7, pj, look.pattern, false);
    p.rect(7, 10 + bob, 2, 3, pjS).rect(8, 13 + bob, 2, 1, skin);
    p.rect(9, 13 + bob, 3, 1, 0x3a3050).rect(9, 14 + bob, 3, 3, 0xffe9a8).set(10, 15 + bob, 0xffffff);
    p.ball(6.5, 5 + bob, 4.2, 3.8, skin);
    p.rect(3, 3 + bob, 3, 3, hair);
    if (style === 3) p.rect(7, 2 + bob, 3, 1, hair).set(10, 3 + bob, hair);
    p.rect(8, 5 + bob, 1, 2, INK);
    p.set(9, 7 + bob, 0xff9fb0);
    p.rect(2, 1 + bob, 9, 2, 0xffffff);
    p.poly([[3, 1 + bob], [10, 1 + bob], [6, -2 + bob], [2, -1 + bob]], cap);
    p.line(2, -1 + bob, 0, 2 + bob, cap);
    tipArt(p, 0, 3 + bob, look.tip);
  } else {
    p.rect(4, 14, 2, 3 + lf, pj).rect(8, 14, 2, 3 + rf, pj);
    p.rect(4, 15, 2, 1, pjS).rect(8, 15, 2, 1, pjS);
    p.rect(3, 17 + lf, 3, 2, shoe).rect(8, 17 + rf, 3, 2, shoe);
    if (dir === 'down') p.set(4, 17 + lf, 0xffffff).set(9, 17 + rf, 0xffffff);
    // tranças e cachos dos lados
    if (style === 2) {
      p.rect(1, 5 + bob, 2, 6, hair).rect(12, 5 + bob, 2, 6, hair);
      p.rect(1, 9 + bob, 2, 1, cap).rect(12, 9 + bob, 2, 1, cap);
    }
    if (style === 1) {
      p.ball(2.5, 6 + bob, 2, 2.2, hair, { shine: false });
      p.ball(11.5, 6 + bob, 2, 2.2, hair, { shine: false });
    }
    pajamaTop(p, 2, 8 + bob, 10, 7, pj, look.pattern, dir === 'down');
    if (dir === 'down' && look.pattern !== 1) p.set(7, 10 + bob, 0xffffff).set(7, 12 + bob, 0xffffff);
    p.rect(1, 9 + bob, 1, 4, pjS).set(1, 13 + bob, skin);
    p.rect(12, 9 + bob, 1, 4, pjS).set(12, 13 + bob, skin);
    const lx = dir === 'down' ? 12 : 0;
    p.rect(lx - 1, 14 + bob, 3, 1, 0x3a3050).rect(lx - 1, 15 + bob, 3, 3, 0xffe9a8).set(lx, 16 + bob, 0xffffff);
    p.ball(7, 5 + bob, 4.6, 4, dir === 'down' ? skin : hair);
    if (dir === 'down') {
      p.rect(3, 3 + bob, 8, 1, hair);
      if (style === 3) p.rect(5, 3 + bob, 4, 2, hair).set(4, 4 + bob, hair);
      if (style === 1) p.set(3, 4 + bob, hair).set(10, 4 + bob, hair);
      p.rect(5, 5 + bob, 1, 2, INK).rect(9, 5 + bob, 1, 2, INK);
      p.set(5, 5 + bob, 0x4a3a6a).set(9, 5 + bob, 0x4a3a6a);
      p.set(4, 7 + bob, 0xff9fb0).set(10, 7 + bob, 0xff9fb0);
      p.set(7, 8 + bob, darker(skin, 0.3));
    }
    p.rect(2, 1 + bob, 11, 2, 0xffffff);
    p.poly([[3, 1 + bob], [12, 1 + bob], [9, -2 + bob], [5, -2 + bob]], cap);
    p.line(10, -2 + bob, 13, 0 + bob, cap);
    tipArt(p, 14, 1 + bob, look.tip);
  }
  p.ox = 0;
  p.oy = 0;
  const out = new PixelCanvas(18, 24);
  out.blit(p, 0, 0, flip);
  out.outline(INK);
  c = out.toCanvas();
  cache.set(key, c);
  return c;
}

/** retrato (cabeça ampliada 2×) para o topo e o perfil */
const portraits = new Map<string, string>();
export function guardianPortrait(look: Look): string {
  const k = lookKey(look);
  let url = portraits.get(k);
  if (!url) {
    const bg = new PixelCanvas(32, 32);
    bg.vgrad(0, 0, 32, 32, [0x2a1d5c, 0x4a35a8]);
    bg.star(5, 5, 2, 0xffffff);
    bg.star(26, 9, 1, 0xffffff);
    const c = bg.toCanvas();
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(guardianFrame(look, 'down', -1, false), 0, 0, 18, 15, -2, 3, 36, 30);
    url = c.toDataURL();
    portraits.set(k, url);
  }
  return url;
}
