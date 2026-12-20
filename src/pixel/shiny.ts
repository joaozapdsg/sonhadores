import { INK, PixelCanvas, type Color } from './pixel';

// Cartas Brilhantes: a mesma arte com outra paleta (matiz girado, mais saturada) e brilhos.
// Cinzas, branco e o contorno ficam como estão, para o desenho continuar legível.

function rgb2hsl(c: Color): [number, number, number] {
  const r = ((c >> 16) & 255) / 255;
  const g = ((c >> 8) & 255) / 255;
  const b = (c & 255) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hsl2rgb(h: number, s: number, l: number): Color {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
  };
  return (f(0) << 16) | (f(8) << 8) | f(4);
}

const memo = new Map<Color, Color>();
export function shinyColor(c: Color, keep?: Set<Color>): Color {
  if (c === INK || keep?.has(c)) return c;
  let out = memo.get(c);
  if (out === undefined) {
    const [h, s, l] = rgb2hsl(c);
    out = s < 0.14 || l > 0.93 || l < 0.08 ? c : hsl2rgb((h + 0.42) % 1, Math.min(1, s * 1.15 + 0.05), l);
    memo.set(c, out);
  }
  return out;
}

export function shinyPixels(p: PixelCanvas, keep?: Set<Color>): PixelCanvas {
  const q = new PixelCanvas(p.w, p.h);
  for (let i = 0; i < p.px.length; i++) {
    const c = p.px[i];
    q.px[i] = c === null ? null : shinyColor(c, keep);
  }
  return q;
}
