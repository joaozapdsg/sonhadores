// Pequeno "editor de pixel art" em código: formas com sombreamento embutido,
// degradês com dithering e contorno automático. Tudo em resolução nativa (1 px = 1 px).

export type Color = number; // 0xRRGGBB

export const INK: Color = 0x140c22;

// ---------- cor ----------

function hexToHsl(c: Color): [number, number, number] {
  const r = ((c >> 16) & 255) / 255;
  const g = ((c >> 8) & 255) / 255;
  const b = (c & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): Color {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255);
}

/** desloca o matiz na direção de um alvo (luz puxa pro amarelo, sombra pro roxo) */
function hueToward(h: number, target: number, amt: number): number {
  let d = target - h;
  d = ((d + 540) % 360) - 180;
  return h + d * amt;
}

export function lighter(c: Color, amt = 0.14): Color {
  const [h, s, l] = hexToHsl(c);
  return hslToHex(hueToward(h, 55, 0.18), s * 0.95 + 0.03, l + amt);
}

export function darker(c: Color, amt = 0.16): Color {
  const [h, s, l] = hexToHsl(c);
  return hslToHex(hueToward(h, 265, 0.22), Math.min(1, s * 1.05 + 0.05), l - amt);
}

export function mix(a: Color, b: Color, t: number): Color {
  const ch = (c: Color, sh: number) => (c >> sh) & 255;
  const m = (sh: number) => Math.round(ch(a, sh) + (ch(b, sh) - ch(a, sh)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
export const bayer = (x: number, y: number) => (BAYER4[y & 3][x & 3] + 0.5) / 16;

// ---------- canvas de pixels ----------

export class PixelCanvas {
  readonly px: (Color | null)[];

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.px = new Array(w * h).fill(null);
  }

  /** deslocamento da origem (para desenhar partes em coordenadas negativas) */
  ox = 0;
  oy = 0;

  get(x: number, y: number): Color | null {
    x = Math.round(x) + this.ox;
    y = Math.round(y) + this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.px[y * this.w + x];
  }

  set(x: number, y: number, c: Color | null): this {
    x = Math.round(x) + this.ox;
    y = Math.round(y) + this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    this.px[y * this.w + x] = c;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, c: Color): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }

  /** retângulo com borda chanfrada: luz em cima/esquerda, sombra embaixo/direita */
  bevel(x: number, y: number, w: number, h: number, c: Color, depth = 1): this {
    this.rect(x, y, w, h, c);
    const lt = lighter(c, 0.16);
    const dk = darker(c, 0.18);
    for (let d = 0; d < depth; d++) {
      for (let i = d; i < w - d; i++) {
        this.set(x + i, y + d, lt);
        this.set(x + i, y + h - 1 - d, dk);
      }
      for (let j = d; j < h - d; j++) {
        this.set(x + d, y + j, lt);
        this.set(x + w - 1 - d, y + j, dk);
      }
    }
    return this;
  }

  frameRect(x: number, y: number, w: number, h: number, c: Color): this {
    for (let i = 0; i < w; i++) {
      this.set(x + i, y, c);
      this.set(x + i, y + h - 1, c);
    }
    for (let j = 0; j < h; j++) {
      this.set(x, y + j, c);
      this.set(x + w - 1, y + j, c);
    }
    return this;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: Color): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
    }
    return this;
  }

  /** esfera com sombra embaixo/direita e brilho em cima/esquerda */
  ball(cx: number, cy: number, rx: number, ry: number, c: Color, opts: { shine?: boolean; soft?: boolean } = {}): this {
    const dk = darker(c, opts.soft ? 0.1 : 0.17);
    const lt = lighter(c, opts.soft ? 0.08 : 0.13);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        const sx = dx + 0.32;
        const sy = dy + 0.36;
        let col = c;
        if (sx * sx + sy * sy > 1.05) col = dk;
        const hx = (dx + 0.38) / 0.42;
        const hy = (dy + 0.42) / 0.34;
        if (hx * hx + hy * hy < 1) col = lt;
        this.set(x, y, col);
      }
    }
    if (opts.shine !== false && rx >= 3 && ry >= 3) this.set(Math.round(cx - rx * 0.45), Math.round(cy - ry * 0.5), 0xffffff);
    return this;
  }

  poly(points: [number, number][], c: Color): this {
    const ys = points.map((p) => p[1]);
    const minY = Math.floor(Math.min(...ys));
    const maxY = Math.ceil(Math.max(...ys));
    for (let y = minY; y <= maxY; y++) {
      const xs: number[] = [];
      const py = y + 0.5;
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= py && y2 > py) || (y2 <= py && y1 > py)) xs.push(x1 + ((py - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) this.set(x, y, c);
      }
    }
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, c: Color): this {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return this;
  }

  /** degradê vertical com dithering entre as cores */
  vgrad(x: number, y: number, w: number, h: number, stops: Color[]): this {
    for (let j = 0; j < h; j++) {
      const t = (j / Math.max(1, h - 1)) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(t));
      const f = t - i;
      for (let k = 0; k < w; k++) this.set(x + k, y + j, f > bayer(x + k, y + j) ? stops[i + 1] : stops[i]);
    }
    return this;
  }

  /** brilho radial com dithering, misturando com o que já existe */
  glow(cx: number, cy: number, r: number, c: Color, strength = 0.6): this {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
        if (d > 1) continue;
        const base = this.get(x, y);
        if (base === null) continue;
        const t = (1 - d) * strength;
        if (t > bayer(x, y) * 0.9) this.set(x, y, mix(base, c, Math.min(1, t + 0.25)));
      }
    }
    return this;
  }

  star(cx: number, cy: number, size: 1 | 2 | 3, c: Color): this {
    this.set(cx, cy, c);
    if (size >= 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.set(cx + dx, cy + dy, c);
    if (size >= 3) {
      for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) this.set(cx + dx, cy + dy, lighter(c, 0.05));
      this.set(cx, cy, 0xffffff);
    }
    return this;
  }

  /** contorno de 1 px em volta de tudo que foi desenhado */
  outline(c: Color = INK, diagonal = false): this {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== null) continue;
        const n4 = this.get(x - 1, y) ?? this.get(x + 1, y) ?? this.get(x, y - 1) ?? this.get(x, y + 1);
        const n8 = diagonal ? (this.get(x - 1, y - 1) ?? this.get(x + 1, y - 1) ?? this.get(x - 1, y + 1) ?? this.get(x + 1, y + 1)) : null;
        if (n4 !== null || n8 !== null) add.push(y * this.w + x);
      }
    }
    for (const i of add) this.px[i] = c;
    return this;
  }

  /** espelha a metade esquerda para a direita (personagens simétricos) */
  mirrorX(): this {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < Math.floor(this.w / 2); x++) {
        const c = this.get(x, y);
        if (c !== null) this.set(this.w - 1 - x, y, c);
      }
    }
    return this;
  }

  /** desenha outro PixelCanvas por cima (pixels nulos são transparentes) */
  blit(src: PixelCanvas, ox: number, oy: number, flipX = false): this {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const c = src.get(flipX ? src.w - 1 - x : x, y);
        if (c !== null) this.set(ox + x, oy + y, c);
      }
    }
    return this;
  }

  /** sombra no chão (elipse escura misturada ao fundo) */
  groundShadow(cx: number, cy: number, rx: number, ry: number, amt = 0.45): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        const b = this.get(x, y);
        if (b !== null) this.set(x, y, mix(b, INK, amt));
      }
    }
    return this;
  }

  toCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const g = c.getContext('2d')!;
    const img = g.createImageData(this.w, this.h);
    for (let i = 0; i < this.px.length; i++) {
      const col = this.px[i];
      if (col === null) continue;
      img.data[i * 4] = (col >> 16) & 255;
      img.data[i * 4 + 1] = (col >> 8) & 255;
      img.data[i * 4 + 2] = col & 255;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
}

/** gerador pseudo-aleatório com semente (arte sempre igual a cada carregamento) */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}
