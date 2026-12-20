import type { CardDef, Rarity } from '../sim/types';
import { INK, PixelCanvas, bayer, darker, lighter, mix, type Color } from './pixel';
import { ART_H, ART_W, SPRITE, cardBackdrop, creatureSprite } from './sprites';

// Carta em resolução nativa: 72×100 px. O texto entra por cima em HTML (fonte pixel).
export const CARD_W = 72;
export const CARD_H = 100;

export const RARITY_METAL: Record<Rarity, Color> = {
  comum: 0x8d9cb6,
  rara: 0x3f9cff,
  epica: 0xa45cff,
  lendaria: 0xffc23a,
};

export const RARITY_NAME: Record<Rarity, string> = { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária' };
const RARITY_PIPS: Record<Rarity, number> = { comum: 1, rara: 2, epica: 3, lendaria: 4 };

export const LAYER_ACCENT: Record<CardDef['layer'], Color> = {
  sonho: 0xb9a4f5,
  pesadelo: 0x7a3fb0,
  lucida: 0x46c4b2,
};

const SONO = 0x6f8cff;

// ---------------- evolução: o visual muda com o nível ----------------
/** patamar visual: 0 comum (Nv 1-2), 1 prata (3), 2 ouro (4), 3 estrelada (5, topo em arco), 4 nuvem (6, bordas recortadas) */
export const tierOf = (level = 1): number => (level >= 6 ? 4 : level >= 5 ? 3 : level >= 4 ? 2 : level >= 3 ? 1 : 0);
export const TIER_NAME = ['Comum', 'Prata Bordada', 'Ouro', 'Estrelada', 'Nuvem'];
const TIER_METAL: (Color | null)[] = [null, 0xc8d4ec, 0xffc23a, 0xffcf5a, 0xeee6ff];
const metalOf = (card: CardDef, tier: number): Color => TIER_METAL[tier] ?? RARITY_METAL[card.rarity];

/** recorta a silhueta da carta (arco ou nuvem) e refaz a borda de metal em volta */
function shape(p: PixelCanvas, tier: number, metal: Color, archY: number): void {
  if (tier < 3) return;
  const W = p.w;
  const H = p.h;
  const inside = (x: number, y: number): boolean => {
    if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return false;
    if (tier === 3) {
      if (y >= archY) return !((x < 3 || x > W - 4) && y > H - 4 && Math.min(x, W - 1 - x) + (H - 1 - y) < 3);
      const nx = (x + 0.5 - W / 2) / (W / 2 - 1);
      const ny = (y + 0.5 - archY) / (archY - 0.5);
      return nx * nx + ny * ny <= 1;
    }
    // nuvem: retângulo + calombos em todas as bordas
    if (x >= 3 && x <= W - 4 && y >= 3 && y <= H - 4) return true;
    const step = 9;
    for (let c = 4; c < Math.max(W, H); c += step) {
      for (const [bx, by] of [[c, 3.5], [c, H - 4.5], [3.5, c], [W - 4.5, c]]) if (Math.hypot(x + 0.5 - bx, y + 0.5 - by) <= 3.4) return true;
    }
    return false;
  };
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = inside(x, y) ? 1 : 0;
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!at(x, y)) {
        p.set(x, y, null);
        continue;
      }
      const edge1 = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
      const edge2 = !edge1 && (!at(x - 2, y) || !at(x + 2, y) || !at(x, y - 2) || !at(x, y + 2) || !at(x - 1, y - 1) || !at(x + 1, y - 1));
      if (edge1) p.set(x, y, y < H / 2 ? lighter(metal, 0.22) : metal);
      else if (edge2) p.set(x, y, darker(metal, 0.18));
    }
  p.outline(INK);
}

/** brilho holográfico na janela da ilustração (estrelada e nuvem) */
function holo(p: PixelCanvas, x0: number, y0: number, w: number, h: number): void {
  const bands = [0xff9fd0, 0xffe27a, 0x9affc8, 0x9ad8ff, 0xc8a8ff];
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const v = (x + y * 0.6) / 7;
      const c = bands[Math.floor(v) % bands.length];
      if (bayer(x, y) < 0.3) p.set(x, y, mix(p.get(x, y) ?? INK, c, 0.28));
    }
}

function gem(p: PixelCanvas, cx: number, cy: number, r: number, c: Color): void {
  p.poly([[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]], c);
  // facetas
  p.poly([[cx, cy - r], [cx, cy], [cx - r, cy]], lighter(c, 0.12));
  p.poly([[cx, cy], [cx + r, cy], [cx, cy + r]], darker(c, 0.14));
  p.set(cx - Math.floor(r / 2), cy - Math.floor(r / 2) + 1, 0xffffff);
}

function heart(p: PixelCanvas, x: number, y: number): void {
  const R = 0xff4d67;
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  rows.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && p.set(x + i, y + j, R)));
  p.set(x + 1, y + 1, 0xffc2cc).set(x + 1, y + 2, lighter(R, 0.1));
  p.set(x + 5, y + 2, darker(R, 0.12)).set(x + 4, y + 3, darker(R, 0.12));
}

function sword(p: PixelCanvas, x: number, y: number): void {
  p.line(x + 1, y + 5, x + 6, y, 0xe6ecff);
  p.line(x + 2, y + 5, x + 6, y + 1, 0x9aa6c8);
  p.line(x, y + 3, x + 3, y + 6, 0xffc93c);
  p.set(x, y + 6, 0x7a5238);
}

function burst(p: PixelCanvas, x: number, y: number): void {
  const c = 0xffd84a;
  p.ellipse(x + 3, y + 3, 3, 3, c);
  for (const [dx, dy] of [[3, -1], [3, 7], [-1, 3], [7, 3]]) p.set(x + dx, y + dy, c);
  p.set(x + 2, y + 2, 0xffffff);
}

/** brasão da camada: lua (Sonho), olho (Pesadelo), redemoinho (Lúcida) */
function emblem(p: PixelCanvas, cx: number, cy: number, layer: CardDef['layer'], metal: Color): void {
  p.ellipse(cx, cy, 5, 4.5, INK);
  p.ball(cx, cy, 4.2, 3.8, metal, { shine: false });
  if (layer === 'sonho') {
    p.ball(cx - 0.5, cy, 2.4, 2.4, 0xfff1b0, { shine: false });
    p.ball(cx + 0.8, cy - 0.6, 2, 2, metal, { shine: false });
  } else if (layer === 'pesadelo') {
    p.ellipse(cx, cy, 3, 1.6, 0x140810);
    p.set(cx, cy, 0xffd23a).set(cx - 1, cy, 0xffd23a);
  } else {
    for (let t = 0; t < 1; t += 0.06) {
      const a = t * Math.PI * 3;
      p.set(cx + Math.cos(a) * t * 3, cy + Math.sin(a) * t * 3, 0xb9fff5);
    }
  }
}

/** moldura comum à frente e ao verso */
function frame(p: PixelCanvas, card: CardDef, tier = 0): Color {
  const metal = metalOf(card, tier);
  const accent = LAYER_ACCENT[card.layer];
  const hi = lighter(metal, 0.2);
  const lo = darker(metal, 0.22);
  p.rect(0, 0, CARD_W, CARD_H, INK);
  p.bevel(1, 1, CARD_W - 2, CARD_H - 2, metal, 2);
  // gravação no metal: losangos e rebites ao longo da borda
  for (let x = 6; x < CARD_W - 6; x += 6) {
    for (const y of [2, CARD_H - 3]) {
      p.set(x, y, hi).set(x + 1, y, lo);
      p.set(x + 3, y, lo);
    }
  }
  for (let y = 6; y < CARD_H - 6; y += 6) {
    for (const x of [2, CARD_W - 3]) {
      p.set(x, y, hi).set(x, y + 1, lo);
      p.set(x, y + 3, lo);
    }
  }
  // filete interno
  p.frameRect(3, 3, CARD_W - 6, CARD_H - 6, darker(metal, 0.3));
  // painel com textura de tecido acolchoado
  const panel = mix(INK, accent, 0.22);
  p.rect(4, 4, CARD_W - 8, CARD_H - 8, panel);
  for (let y = 4; y < CARD_H - 4; y++) for (let x = 4; x < CARD_W - 4; x++) {
    if ((x + y) % 6 === 0 || (x - y + 300) % 6 === 0) p.set(x, y, mix(panel, 0x000000, 0.18));
    else if ((x + y) % 6 === 3 && (x - y + 300) % 6 === 3) p.set(x, y, mix(panel, 0xffffff, 0.08));
  }
  // cantoneiras ornamentadas
  for (const [x, y, sx, sy] of [[3, 3, 1, 1], [CARD_W - 4, 3, -1, 1], [3, CARD_H - 4, 1, -1], [CARD_W - 4, CARD_H - 4, -1, -1]]) {
    for (let k = 0; k < 6; k++) {
      p.set(x + sx * k, y, hi);
      p.set(x, y + sy * k, hi);
      p.set(x + sx * k, y + sy, lo);
      p.set(x + sx, y + sy * k, lo);
    }
    p.rect(Math.min(x, x + sx * 2), Math.min(y, y + sy * 2), 3, 3, hi);
    p.set(x + sx, y + sy, accent);
    p.set(x + sx * 6, y, 0xffffff);
    p.set(x, y + sy * 6, 0xffffff);
  }
  // prata bordada: costura tracejada por dentro da moldura
  if (tier >= 1) {
    const st = tier === 1 ? 0xffffff : lighter(metal, 0.35);
    for (let x = 4; x < CARD_W - 4; x++) if (x % 3 === 0) p.set(x, 3, st).set(x, CARD_H - 4, st);
    for (let y = 4; y < CARD_H - 4; y++) if (y % 3 === 0) p.set(3, y, st).set(CARD_W - 4, y, st);
  }
  // estrelinhas no painel a partir da estrelada
  if (tier >= 3) for (const [x, y] of [[8, 70], [64, 70], [10, 96], [62, 96], [36, 74]]) p.star(x, y, 1, 0xfff1b0);
  if (card.rarity === 'lendaria' || card.rarity === 'epica') {
    for (const x of [14, 22, 50, 58]) {
      p.rect(x, 0, 1, 2, hi);
      p.rect(x, CARD_H - 2, 1, 2, hi);
    }
  }
  return metal;
}

/** faixa com pontas dobradas */
function ribbon(p: PixelCanvas, y: number, h: number, c: Color): void {
  const dk = darker(c, 0.22);
  p.poly([[1, y + 1], [6, y + 1], [6, y + h + 1], [1, y + h + 1], [3, y + h / 2 + 1]], dk);
  p.poly([[CARD_W - 1, y + 1], [CARD_W - 6, y + 1], [CARD_W - 6, y + h + 1], [CARD_W - 1, y + h + 1], [CARD_W - 3, y + h / 2 + 1]], dk);
  p.bevel(4, y, CARD_W - 8, h, c, 1);
  p.frameRect(4, y, CARD_W - 8, h, INK);
}

export function renderFront(card: CardDef, seed = 1, tier = 0): HTMLCanvasElement {
  const p = new PixelCanvas(CARD_W, CARD_H);
  const metal = frame(p, card, tier);
  const accent = LAYER_ACCENT[card.layer];

  // placa do nome (começa depois da gema de custo)
  p.bevel(15, 5, 51, 10, darker(metal, 0.06), 1);
  p.rect(17, 7, 47, 6, 0x1c1230);

  // janela da ilustração com borda em relevo
  p.rect(4, 15, 64, 52, INK);
  p.frameRect(4, 15, 64, 52, darker(metal, 0.1));
  p.frameRect(5, 16, 62, 50, INK);
  const bg = cardBackdrop(card.id, card.layer, seed);
  p.blit(bg, 6, 17);
  // raios de luz nas épicas e lendárias
  if (card.rarity === 'epica' || card.rarity === 'lendaria') {
    for (let y = 17; y < 65; y++) for (let x = 6; x < 66; x++) {
      const band = (x - y * 0.7 + 200) % 14;
      if (band < 3 && bayer(x, y) < 0.35) p.set(x, y, mix(p.get(x, y) ?? INK, 0xffffff, 0.25));
    }
  }
  if (tier >= 3) holo(p, 6, 17, 60, 48);
  p.groundShadow(36, 61, 13, 2.5, 0.5);
  const sprite = creatureSprite(card.id);
  p.blit(sprite, 6 + Math.floor((ART_W - SPRITE) / 2), 17 + ART_H - SPRITE - 2);
  // vinheta: escurece as bordas da janela em degradê
  for (let y = 17; y < 65; y++) for (let x = 6; x < 66; x++) {
    const d = Math.min(x - 6, 65 - x, y - 17, 64 - y);
    if (d < 3 && bayer(x, y) < (3 - d) / 4) p.set(x, y, mix(p.get(x, y) ?? INK, INK, 0.5));
  }

  // faixa do tipo
  ribbon(p, 66, 8, accent);

  // placas de atributos
  const plate = mix(INK, accent, 0.35);
  for (const x of [6, 37]) {
    p.bevel(x, 76, 29, 13, plate, 1);
    p.frameRect(x, 76, 29, 13, INK);
    for (const [rx, ry] of [[x + 2, 78], [x + 26, 78], [x + 2, 86], [x + 26, 86]]) p.set(rx, ry, lighter(metal, 0.1));
  }
  if (card.troop) {
    heart(p, 9, 79);
    sword(p, 40, 79);
  } else {
    burst(p, 9, 79);
    sword(p, 40, 79);
  }

  // pedrinhas de raridade
  const n = RARITY_PIPS[card.rarity];
  const start = 36 - (n * 6 - 2) / 2;
  for (let i = 0; i < n; i++) gem(p, start + i * 6 + 2, 93, 2, lighter(metal, 0.05));

  // forma da carta (arco ou nuvem); brasão e gema ficam por cima, como medalhas
  shape(p, tier, metal, 24);
  emblem(p, 36, 2, card.layer, lighter(metal, 0.05));
  p.ellipse(8, 8, 8, 8, INK);
  gem(p, 8, 8, 7, SONO);
  return p.toCanvas();
}

export function renderBack(card: CardDef): HTMLCanvasElement {
  const p = new PixelCanvas(CARD_W, CARD_H);
  const metal = frame(p, card);
  const accent = LAYER_ACCENT[card.layer];

  p.bevel(7, 5, 58, 10, darker(metal, 0.06), 1);
  p.rect(9, 7, 54, 6, 0x1c1230);
  emblem(p, 36, 2, card.layer, lighter(metal, 0.05));

  // retrato pequeno
  p.rect(26, 16, 20, 20, INK);
  const bg = cardBackdrop(card.id, card.layer, 3);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) p.set(27 + x, 17 + y, bg.get(21 + x, 20 + y));
  const s = creatureSprite(card.id);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
    const c = s.get(Math.floor(x * 2.2), Math.floor(y * 2.2));
    if (c !== null) p.set(27 + x, 17 + y, c);
  }
  p.frameRect(25, 15, 22, 22, metal);

  // tabela de atributos
  const panel = mix(INK, accent, 0.3);
  p.bevel(6, 38, 60, 30, panel, 1);
  for (let i = 1; i < 5; i++) for (let x = 8; x < 64; x += 2) p.set(x, 38 + i * 6, mix(panel, 0xffffff, 0.15));

  // caixa de habilidade
  p.bevel(6, 70, 60, 21, mix(INK, accent, 0.18), 1);
  return p.toCanvas();
}

/** carta compacta para a mão durante a partida: 44×58, arte grande + custo */
export const MINI_W = 44;
export const MINI_H = 58;
export function renderMini(card: CardDef, tier = 0): HTMLCanvasElement {
  const p = new PixelCanvas(MINI_W, MINI_H);
  const metal = metalOf(card, tier);
  const accent = LAYER_ACCENT[card.layer];
  p.rect(0, 0, MINI_W, MINI_H, INK);
  p.bevel(1, 1, MINI_W - 2, MINI_H - 2, metal, 1);
  p.rect(2, 2, MINI_W - 4, MINI_H - 4, INK);
  // arte: recorte do cenário + criatura
  const bg = cardBackdrop(card.id, card.layer, 2);
  for (let y = 0; y < 44; y++) for (let x = 0; x < 40; x++) p.set(3 + x, 3 + y, bg.get(10 + x, 4 + y));
  if (tier >= 3) holo(p, 3, 3, 38, 44);
  p.groundShadow(23, 44, 11, 2, 0.45);
  p.blit(creatureSprite(card.id), 3, 5);
  if (tier >= 1) {
    const st = tier === 1 ? 0xffffff : lighter(metal, 0.35);
    for (let x = 3; x < MINI_W - 3; x++) if (x % 3 === 0) p.set(x, 1, st).set(x, MINI_H - 2, st);
    for (let y = 3; y < MINI_H - 3; y++) if (y % 3 === 0) p.set(1, y, st).set(MINI_W - 2, y, st);
  }
  // plaquinha de vida (tropas) ou dano (feitiços)
  p.bevel(3, 47, 38, 8, mix(INK, accent, 0.5), 1);
  p.frameRect(3, 47, 38, 8, INK);
  p.rect(3, 47, 38, 1, accent);
  if (card.troop) heart(p, 6, 48);
  else burst(p, 6, 47);
  shape(p, tier, metal, 15);
  // gema de custo
  p.ellipse(7, 7, 7, 7, INK);
  gem(p, 7, 7, 6, SONO);
  return p.toCanvas();
}

/** verso "de baralho" (sem informações), usado para pacotes e a mão do inimigo */
export function renderCardBack(layer: CardDef['layer'] = 'sonho'): HTMLCanvasElement {
  const p = new PixelCanvas(CARD_W, CARD_H);
  const accent = LAYER_ACCENT[layer];
  p.rect(0, 0, CARD_W, CARD_H, INK);
  p.bevel(1, 1, CARD_W - 2, CARD_H - 2, 0x3a2a66, 2);
  p.rect(4, 4, CARD_W - 8, CARD_H - 8, 0x1b1236);
  for (let y = 4; y < CARD_H - 4; y++) for (let x = 4; x < CARD_W - 4; x++) {
    if ((x + y) % 8 === 0 || (x - y + 200) % 8 === 0) p.set(x, y, 0x2b1e52);
  }
  p.ellipse(36, 50, 18, 18, INK);
  p.ball(36, 50, 17, 17, accent, { soft: true });
  p.ball(41, 45, 14, 14, 0x1b1236, { shine: false, soft: true });
  for (const [x, y] of [[20, 20], [52, 24], [18, 78], [54, 80], [36, 14], [36, 86]]) p.star(x, y, 2, 0xfff1b0);
  return p.toCanvas();
}
