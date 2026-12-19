import type { Side } from '../sim/types';
import { INK, PixelCanvas, darker, lighter, mix, type Color } from './pixel';

// Personagens em campo: cada um com silhueta própria, traço marcante e animação.
// Estados: andar (4 quadros), atacar (2 quadros), parado. Contorno na cor do time.

export type UnitState = 'walk' | 'attack' | 'idle';

export const TEAM_LINE: Record<Side, Color> = { player: 0x1f56d8, enemy: 0xc0213f };

const SK = 0xffd2a8;
const W = 0xffffff;

interface Design {
  w: number;
  h: number;
  /** f = quadro (0..3), atk = está atacando */
  draw: (p: PixelCanvas, f: number, atk: boolean) => void;
}

const step = (f: number) => (f % 2 === 0 ? 0 : 1); // sobe/desce
const legA = (f: number) => (f === 1 ? -1 : f === 3 ? 1 : 0); // pernas alternando

const DESIGNS: Record<string, Design> = {
  // Ovelhinha fofa: lã encaracolada, cara preta, pulinhos
  carneirinho: {
    w: 17,
    h: 14,
    draw: (p, f, atk) => {
      const y = -step(f);
      const F = 0x2e2438;
      for (const [x, d] of [[5, legA(f)], [8, -legA(f)], [11, legA(f)], [13, -legA(f)]]) p.rect(x, 10 + y + Math.max(0, d), 1, 3 - Math.max(0, d), F);
      const WOOL = 0xfbf6ec;
      for (const [x, yy, r] of [[9, 7, 5], [6, 5, 3.5], [10, 4, 3.5], [13, 6, 3.5], [7, 9, 3], [12, 9, 3]] as [number, number, number][]) p.ball(x, yy + y, r, r * 0.85, WOOL, { soft: true, shine: false });
      for (const [x, yy] of [[7, 4], [10, 3], [12, 6], [9, 8], [6, 7]]) p.set(x, yy + y, 0xe2d8c8);
      const hx = atk ? 2 : 3;
      p.ball(hx, 7 + y, 2.8, 3, F, { shine: false });
      p.rect(hx - 3, 5 + y, 2, 1, F);
      p.set(hx - 1, 6 + y, W).set(hx + 1, 6 + y, W);
      p.set(hx, 9 + y, 0xff8fa8);
      p.ball(15.5, 6 + y, 1.3, 1.3, WOOL, { shine: false });
    },
  },

  // Cavaleiro de pijama listrado, touca comprida com pompom e pantufas de coelho
  cavaleiro: {
    w: 20,
    h: 25,
    draw: (p, f, atk) => {
      const y = -step(f);
      const PJ = 0x8cbcff;
      // pantufas de coelho
      for (const [x, d] of [[6, legA(f)], [11, -legA(f)]]) {
        p.rect(x, 18 + y, 3, 3 + d, PJ);
        p.ball(x + 1.5, 22 + y + d, 2.6, 1.6, 0xffc2d8, { shine: false });
        p.rect(x, 19 + y + d, 1, 2, 0xffc2d8).rect(x + 3, 19 + y + d, 1, 2, 0xffc2d8);
      }
      p.ball(10, 15 + y, 5.5, 5, PJ);
      for (const yy of [12, 15, 18]) for (let x = 4; x < 16; x++) if (p.get(x, yy + y) !== null) p.set(x, yy + y, 0xeaf2ff);
      p.ball(10, 7 + y, 4.2, 4, SK);
      p.set(8, 7 + y, INK).set(11, 7 + y, INK).set(7, 9 + y, 0xff9fb0).set(13, 9 + y, 0xff9fb0);
      // touca caindo para trás, pompom balança
      const sw = f % 2;
      p.poly([[5, 5 + y], [15, 5 + y], [14, 1 + y], [8, 0 + y], [2 - sw, 8 + y]], 0x3f5fd0);
      p.rect(5, 4 + y, 11, 2, W);
      p.ball(1.5 - sw, 9 + y, 1.8, 1.8, 0xffe14d, { shine: false });
      // escudo com lua
      p.ball(4, 15 + y, 3.4, 4, 0xd6dcec);
      p.set(4, 13 + y, 0xffc93c).set(3, 14 + y, 0xffc93c).set(3, 15 + y, 0xffc93c).set(4, 16 + y, 0xffc93c);
      // espada: em pé ou golpeando
      if (atk) {
        p.line(14, 13 + y, 19, 9 + y, 0xf2f5ff).line(14, 14 + y, 19, 10 + y, 0xaab4d0);
        p.rect(13, 13 + y, 2, 2, 0xffc93c);
      } else {
        p.line(16, 17 + y, 17, 8 + y, 0xf2f5ff).line(17, 17 + y, 18, 8 + y, 0xaab4d0);
        p.rect(15, 16 + y, 4, 1, 0xffc93c);
      }
    },
  },

  // Fada: asas grandes batendo, coque dourado, varinha com estrela
  fada: {
    w: 21,
    h: 20,
    draw: (p, f, atk) => {
      const up = f % 2 === 0;
      const WING = 0xc8f0ff;
      p.ellipse(5, up ? 6 : 9, 5, up ? 6 : 4, WING).ellipse(16, up ? 6 : 9, 5, up ? 6 : 4, WING);
      p.ellipse(6, 13, 3, 3, mix(WING, 0xff8fd0, 0.2)).ellipse(15, 13, 3, 3, mix(WING, 0xff8fd0, 0.2));
      p.line(8, 9, 3, up ? 2 : 6, W).line(13, 9, 18, up ? 2 : 6, W);
      p.poly([[10.5, 8], [6, 17], [15, 17]], 0xff7fca);
      p.rect(7, 16, 7, 1, 0xffc2e6);
      p.line(9, 17, 9, 19, SK).line(12, 17, 12, 19, SK);
      p.ball(10.5, 6, 3, 3, SK, { shine: false });
      p.ball(10.5, 3.5, 3.5, 2, 0xffd56b, { shine: false });
      p.ball(10.5, 1, 1.6, 1.4, 0xffd56b, { shine: false });
      p.set(9, 6, INK).set(12, 6, INK);
      const wx = atk ? 19 : 17;
      const wy = atk ? 6 : 9;
      p.line(14, 12, wx, wy, W);
      p.set(wx, wy - 1, 0xfff07a).set(wx - 1, wy, 0xfff07a).set(wx + 1, wy, 0xfff07a).set(wx, wy + 1, 0xfff07a).set(wx, wy, W);
    },
  },

  // Dente bravo com aparelho, correndo nas raízes
  dentes: {
    w: 10,
    h: 12,
    draw: (p, f) => {
      const T = 0xfffbea;
      const y = -step(f);
      p.rect(1, 2 + y, 8, 5, T);
      p.ball(3, 2 + y, 2.2, 2, T, { shine: false });
      p.ball(7, 2 + y, 2.2, 2, T, { shine: false });
      p.rect(2, 7 + y, 2, 2 + legA(f), darker(T, 0.06)).rect(6, 7 + y, 2, 2 - legA(f), darker(T, 0.06));
      p.rect(8, 2 + y, 1, 5, darker(T, 0.08));
      // sobrancelhas bravas, olhos e aparelho
      p.set(2, 2 + y, INK).set(3, 3 + y, INK).set(7, 2 + y, INK).set(6, 3 + y, INK);
      p.set(3, 4 + y, INK).set(6, 4 + y, INK);
      p.rect(2, 6 + y, 6, 1, 0x9aa6b8);
      p.set(3, 6 + y, 0xd8e0ec).set(6, 6 + y, 0xd8e0ec);
    },
  },

  // Monstro do Armário: um olho gigante, chifres, boca enorme, braços compridos
  monstro: {
    w: 24,
    h: 24,
    draw: (p, f, atk) => {
      const y = -step(f);
      const M = 0x7b52b8;
      const FUR = darker(M, 0.12);
      p.rect(7, 19 + y, 3, 4 + legA(f), FUR).rect(14, 19 + y, 3, 4 - legA(f), FUR);
      // braços compridos com garras
      const reach = atk ? 2 : 0;
      p.ball(3 - reach, 15 + y, 2.5, 4, M, { shine: false }).ball(21 + reach, 15 + y, 2.5, 4, M, { shine: false });
      for (const x of [1 - reach, 3 - reach, 20 + reach, 22 + reach]) p.set(x, 19 + y, W);
      p.ball(12, 12 + y, 9, 9, M);
      // pelo em zigue-zague na borda
      for (let x = 4; x < 21; x += 2) p.set(x, 3 + y + (x % 4 === 0 ? 1 : 0), M);
      p.poly([[5, 6 + y], [3, -1 + y], [8, 4 + y]], 0xf1e3c6);
      p.poly([[19, 6 + y], [21, -1 + y], [16, 4 + y]], 0xf1e3c6);
      // olho único
      p.ball(12, 9 + y, 4, 3.6, 0xfff3a0, { shine: false });
      p.ball(12, 9 + y, 2, 2.4, 0xff7a1a, { shine: false });
      p.rect(12, 8 + y, 1, 3, INK);
      p.set(10, 7 + y, W);
      // boca: abre ao atacar
      const mh = atk ? 4 : 2;
      p.rect(7, 15 + y, 10, mh, 0x1a0a22);
      for (const x of [8, 10, 13, 15]) p.set(x, 15 + y, W);
      if (atk) for (const x of [9, 14]) p.set(x, 15 + y + mh - 1, W);
    },
  },

  // Gato que Sorri: comprido, listrado, sorriso enorme, rabo em espiral balançando
  gato: {
    w: 24,
    h: 16,
    draw: (p, f, atk) => {
      const C = 0x5fc8bb;
      const S = darker(C, 0.2);
      const y = -step(f);
      const sw = [0, 1, 0, -1][f];
      for (let t = 0; t < 1; t += 0.08) p.ball(19 + t * 3 + sw * t, 8 - t * 6 + y, 1.4, 1.4, t > 0.5 ? S : C, { shine: false });
      p.ball(12, 11 + y, 7, 3.5, C, { shine: false });
      for (const x of [9, 12, 15]) p.line(x, 8 + y, x - 1, 11 + y, S);
      p.rect(7, 13 + y, 2, 2 + legA(f), C).rect(15, 13 + y, 2, 2 - legA(f), C);
      p.poly([[2, 4 + y], [3, -1 + y], [6, 3 + y]], C);
      p.poly([[8, 3 + y], [10, -1 + y], [11, 4 + y]], C);
      p.ball(6.5, 6.5 + y, 5.5, 4.5, C, { shine: false });
      p.set(3, 4 + y, S).set(6, 3 + y, S);
      p.rect(4, 5 + y, 2, 2, 0xfff36b).rect(8, 5 + y, 2, 2, 0xfff36b);
      p.set(4, 5 + y, INK).set(8, 5 + y, INK);
      // sorriso de orelha a orelha
      const sm = atk ? 2 : 1;
      p.rect(2, 8 + y, 9, sm, W);
      for (const x of [3, 5, 7, 9]) p.set(x, 8 + y + sm, W);
      p.set(1, 7 + y, W).set(11, 7 + y, W);
    },
  },

  // Aranha: oito patas andando, marca de ampulheta, olhos vermelhos
  aranha: {
    w: 24,
    h: 15,
    draw: (p, f, atk) => {
      const LEG = 0x221a2c;
      const a = f % 2 === 0 ? 1 : -1;
      const legs: [number, number, number, number][] = [
        [9, 7, 2, 3],
        [9, 8, 1, 9],
        [10, 9, 3, 13],
        [11, 10, 7, 14],
      ];
      legs.forEach(([x0, y0, x1, y1], i) => {
        const d = (i % 2 === 0 ? a : -a) * 1;
        p.line(x0, y0, x1, y1 + d, LEG).line(24 - x0, y0, 24 - x1, y1 - d, LEG);
        p.set(x1, y1 + d - 1, lighter(LEG, 0.2)).set(24 - x1, y1 - d - 1, lighter(LEG, 0.2));
      });
      p.ball(12, 8, 6, 5, 0x4a3a5e);
      p.rect(11, 6, 2, 1, 0xd070ff).rect(10, 7, 4, 1, 0xd070ff).rect(11, 8, 2, 1, 0xd070ff).rect(10, 9, 4, 1, 0xd070ff).rect(11, 10, 2, 1, 0xd070ff);
      p.ball(12, 3, 3.5, 2.5, 0x3a2e4a, { shine: false });
      for (const [x, yy] of [[10, 2], [14, 2], [11, 3], [13, 3]]) p.set(x, yy, 0xff3a4a);
      if (atk) p.rect(11, 5, 1, 2, 0xf1e3c6).rect(13, 5, 1, 2, 0xf1e3c6);
    },
  },

  // Poste Apagado: torto, luz verde piscando e um corvo vigiando
  poste: {
    w: 15,
    h: 28,
    draw: (p, f, atk) => {
      const IRON = 0x3a3044;
      p.rect(3, 25, 9, 3, 0x2a2033);
      for (let y = 9; y < 25; y++) p.rect(6 + Math.round(Math.sin(y * 0.2)), y, 3, 1, IRON);
      p.rect(5, 18, 5, 1, lighter(IRON, 0.1));
      p.poly([[3, 9], [12, 9], [7.5, 4]], 0x2a2033);
      p.rect(4, 9, 7, 5, 0x1f3a2a);
      p.frameRect(4, 9, 7, 5, IRON);
      const on = atk || f !== 2;
      p.ball(7.5, 11.5, 2, 1.8, on ? 0xb6ff8a : 0x4a6a3a, { shine: false });
      if (on) p.set(7, 11, 0xefffd6);
      // corvo
      const head = f >= 2 ? 1 : 0;
      p.ball(8, 2, 2.4, 1.8, 0x120a18, { shine: false });
      p.ball(6 + head, 0.8, 1.4, 1.2, 0x120a18, { shine: false });
      p.set(4 + head * 3, 1, 0x8a7a50).set(6 + head, 0, 0xff4a5a);
    },
  },

  // Sonâmbulo: flutuando de braços esticados, olhos fechados, touca longa e ursinho
  sonambulo: {
    w: 22,
    h: 26,
    draw: (p, f, atk) => {
      const y = -[0, 1, 1, 0][f];
      const GOWN = 0xf0e6d0;
      p.poly([[6, 9 + y], [14, 9 + y], [16, 22 + y], [4, 22 + y]], GOWN);
      for (let yy = 9; yy < 22; yy++) for (let x = 11; x < 17; x++) if (p.get(x, yy + y) === GOWN) p.set(x, yy + y, darker(GOWN, 0.08));
      p.rect(4, 21 + y, 13, 1, darker(GOWN, 0.12));
      // pés descalços pendurados
      p.rect(7, 22 + y, 2, 2, SK).rect(11, 22 + y, 2, 2, SK);
      // braços esticados para a frente
      const ext = atk ? 3 : 0;
      p.rect(0 - ext, 11 + y, 7 + ext, 2, GOWN).rect(13, 11 + y, 7 + ext, 2, GOWN);
      p.ball(0 - ext, 12 + y, 1.4, 1.4, SK, { shine: false }).ball(20 + ext, 12 + y, 1.4, 1.4, SK, { shine: false });
      p.ball(10, 6 + y, 3.8, 3.8, SK);
      // olhos fechados
      p.rect(8, 6 + y, 2, 1, 0x5a4a6a).rect(11, 6 + y, 2, 1, 0x5a4a6a);
      // touca comprida
      p.poly([[6, 4 + y], [14, 4 + y], [12, 1 + y], [7, 0 + y], [17, -2 + y + (f % 2)]], 0x9a8ad0);
      p.rect(6, 3 + y, 9, 2, lighter(0x9a8ad0, 0.12));
      // ursinho arrastado
      p.ball(19, 18 + y, 2, 2.4, 0xc58b5b, { shine: false });
      p.ball(19, 15 + y, 1.6, 1.6, 0xc58b5b, { shine: false });
      p.line(19, 13 + y, 19, 14 + y, 0xc58b5b);
    },
  },
};

const cache = new Map<string, HTMLCanvasElement>();

export function unitFrame(cardId: string, side: Side, state: UnitState, frame: number, flip: boolean, line: Color = TEAM_LINE[side]): HTMLCanvasElement {
  const d = DESIGNS[cardId] ?? DESIGNS.carneirinho;
  const f = state === 'idle' ? 0 : state === 'attack' ? 1 + (frame % 2) * 2 : frame % 4;
  const key = `${cardId}|${line}|${state}|${f}|${flip}`;
  let c = cache.get(key);
  if (!c) {
    // margem de 4 px: alguns desenhos usam coordenadas negativas (braços, chifres, rabo)
    const tmp = new PixelCanvas(d.w + 8, d.h + 6);
    tmp.ox = 4;
    tmp.oy = 4;
    d.draw(tmp, f, state === 'attack');
    tmp.ox = 0;
    tmp.oy = 0;
    const p = new PixelCanvas(d.w + 10, d.h + 8);
    p.blit(tmp, 1, 1, flip);
    p.outline(line);
    c = p.toCanvas();
    cache.set(key, c);
  }
  return c;
}

/** altura útil do sprite (para posicionar a barra de vida) */
export function unitHeight(cardId: string): number {
  return (DESIGNS[cardId] ?? DESIGNS.carneirinho).h;
}
