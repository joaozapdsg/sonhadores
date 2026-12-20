import { CARDS } from '../data/cards';
import { PILLOWS, upgradeCost, type Reward } from '../game/economy';
import type { PillowKind } from '../game/save';
import { CARD_H, CARD_W, renderCardBackV2 } from '../pixel/cardRender';
import { dustIcon, gemIcon, packParts } from '../pixel/icons';
import { sfx, voice } from '../audio/sound';
import { burst, confetti, countUp } from './celebrate';
import { h } from './dom';
import { pixelCard, pixelMini } from './pixelCard';

// Abrir um Pacote de Sonho, em três atos:
// 1) rasgar: o dedo desliza pelo picote e o topo sai voando;
// 2) revelar: as cartas saem viradas para baixo; o verso já entrega a raridade pelo brilho
//    (e treme se for Brilhante), e cada toque vira uma;
// 3) resumo: tudo o que veio, com a Poeira e as Gemas subindo.

const RANK = { comum: 0, rara: 1, epica: 2, lendaria: 3 } as const;
const GLOW: Record<PillowKind, string> = { fronha: '#8f86c8', fofo: '#5aa8ff', plumas: '#c06cff', estrelado: '#ffd04a' };

export interface PackCardState {
  level: number;
  copies: number;
  shiny: boolean;
}

interface Pull {
  id: string;
  copies: number;
  firstShiny: boolean;
  before: PackCardState;
  after: PackCardState;
}

export function openPack(
  host: HTMLElement,
  kind: PillowKind,
  reward: Reward,
  before: Record<string, PackCardState>,
  after: Record<string, PackCardState>,
  onDone: () => void,
  opts: { title?: string; direct?: boolean } = {},
): void {
  const pulls: Pull[] = reward.cards
    .map((c) => ({ id: c.id, copies: c.copies, firstShiny: !!c.shiny && !before[c.id].shiny, before: before[c.id], after: after[c.id] }))
    // a melhor fica por último: raridade, depois Brilhante
    .sort((a, b) => RANK[CARDS[a.id].rarity] + (a.firstShiny ? 10 : 0) - (RANK[CARDS[b.id].rarity] + (b.firstShiny ? 10 : 0)));

  const screen = h('div', 'pk-screen');
  screen.style.setProperty('--pk', GLOW[kind]);
  const skip = h('button', 'pk-skip', 'Pular');
  const title = h('div', 'pk-title', opts.title ?? PILLOWS[kind].name);
  const stage = h('div', 'pk-stage');
  const tray = h('div', 'pk-tray');
  screen.append(h('div', 'pk-bg'), h('div', 'pk-rays-bg'), title, stage, tray, skip);
  host.appendChild(screen);

  let finished = false;
  skip.addEventListener('click', (e) => {
    e.stopPropagation();
    summary();
  });

  // ---------- 1) rasgar ----------
  const parts = packParts(kind);
  const S = 7;
  const pack = h('div', 'pk-pack');
  pack.style.width = `${parts.w * S}px`;
  pack.style.height = `${parts.h * S}px`;
  parts.top.className = 'pk-top';
  parts.body.className = 'pk-body';
  parts.top.style.height = `${parts.top.height * S}px`;
  parts.body.style.height = `${parts.body.height * S}px`;
  const sheen = h('div', 'pk-sheen');
  const full = document.createElement('canvas');
  full.width = parts.w;
  full.height = parts.h;
  full.getContext('2d')!.drawImage(parts.top, 0, 0);
  full.getContext('2d')!.drawImage(parts.body, 0, parts.top.height);
  const maskUrl = `url(${full.toDataURL()})`;
  sheen.style.maskImage = maskUrl;
  sheen.style.webkitMaskImage = maskUrl;
  const tearLine = h('div', 'pk-tear');
  tearLine.style.top = `${parts.top.height * S - 3}px`;
  pack.append(parts.top, parts.body, sheen, tearLine);
  const hint = h('div', 'pk-hint', [h('span', 'pk-finger'), h('b', '', 'Deslize para rasgar')]);
  stage.append(h('div', 'pk-pack-wrap', [pack]), hint);
  if (!opts.direct) sfx('pillowShake');

  let t = 0;
  let x0: number | null = null;
  let moved = 0;
  let torn = false;
  const setT = (v: number) => {
    t = Math.max(0, Math.min(1, v));
    pack.style.setProperty('--t', String(t));
  };
  const onDown = (e: PointerEvent) => {
    if (torn) return;
    x0 = e.clientX;
    moved = 0;
    pack.classList.add('grab');
    stage.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (torn || x0 === null) return;
    const dx = Math.abs(e.clientX - x0);
    moved = Math.max(moved, dx);
    setT(dx / (parts.w * S * 0.75));
    if (dx > 4) sfx('pillowShake', 0.09);
    if (t >= 1) tear();
  };
  const onUp = () => {
    if (torn || x0 === null) return;
    x0 = null;
    pack.classList.remove('grab');
    if (t > 0.45) return tear();
    if (moved < 8) {
      // toque simples também abre: o rasgo corre sozinho
      const t0 = performance.now();
      const run = (now: number) => {
        setT((now - t0) / 320);
        if (t < 1) requestAnimationFrame(run);
        else tear();
      };
      requestAnimationFrame(run);
      return;
    }
    setT(0);
  };
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);

  function tear(): void {
    if (torn) return;
    torn = true;
    setT(1);
    sfx('rip');
    sfx('pillowBurst');
    pack.classList.add('torn');
    hint.remove();
    screen.classList.add('lit');
    setTimeout(() => {
      if (finished) return;
      pack.classList.add('drop');
      revealStage();
    }, 520);
  }

  // ---------- 2) revelar ----------
  let idx = 0;
  let busy = false;
  const stack = h('div', 'pk-stack');
  const counter = h('div', 'pk-count');
  const info = h('div', 'pk-info');

  function backOf(p: Pull): HTMLElement {
    const c = CARDS[p.id];
    const cv = renderCardBackV2(c.layer, CARD_W, CARD_H);
    cv.className = 'pk-back-cv';
    const tease = p.firstShiny ? 'shiny' : c.rarity === 'comum' ? '' : `r-${c.rarity}`;
    return h('div', `pk-card back ${tease}`, [cv]);
  }

  function revealStage(): void {
    stage.replaceChildren(h('div', 'pk-reveal', [h('div', 'pk-slot', [stack]), info]), counter);
    renderStack();
    stage.onclick = () => next();
  }

  function renderStack(): void {
    const left = pulls.length - idx;
    counter.textContent = left > 0 ? String(left) : '';
    counter.classList.toggle('hide', left <= 0);
    const layers: HTMLElement[] = [];
    for (let k = Math.min(left, 3) - 1; k >= 0; k--) {
      const el = backOf(pulls[idx + k]);
      el.style.setProperty('--k', String(k));
      if (k > 0) el.classList.add('under');
      layers.push(el);
    }
    stack.replaceChildren(...layers);
    if (idx === 0) stack.classList.add('rise');
  }

  let shown: HTMLElement | null = null;
  function next(): void {
    if (busy || finished) return;
    // carta aberta na tela: vai para a bandeja e chama a próxima
    if (shown) {
      const p = pulls[idx - 1];
      const card = shown;
      shown = null;
      busy = true;
      card.classList.add('away');
      info.replaceChildren();
      const mini = h('div', `pk-mini ${p.firstShiny ? 'shiny' : ''}`, [pixelMini(CARDS[p.id], p.after.level, p.after.shiny), h('b', '', `×${p.copies}`)]);
      setTimeout(() => {
        tray.appendChild(mini);
        card.remove();
        busy = false;
        if (idx >= pulls.length) summary();
        else renderStack();
      }, 260);
      return;
    }
    if (idx >= pulls.length) return summary();
    const p = pulls[idx];
    const top = stack.lastElementChild as HTMLElement | null;
    busy = true;
    const big = p.firstShiny || CARDS[p.id].rarity === 'lendaria' || CARDS[p.id].rarity === 'epica';
    const flip = () => {
      idx++;
      top?.classList.add('flip-out');
      sfx('pick');
      setTimeout(() => {
        const face = pixelCard(CARDS[p.id], { level: p.after.level, shiny: p.after.shiny });
        face.classList.add('pk-face');
        const holder = h('div', `pk-card front ${p.firstShiny ? 'shiny' : `r-${CARDS[p.id].rarity}`}`, [face]);
        stack.replaceChildren(holder);
        holder.classList.add('flip-in');
        shown = holder;
        voice(p.id);
        if (big) burst(stage, p.firstShiny ? 46 : 30, p.firstShiny ? 230 : 170);
        if (p.firstShiny) {
          const stop = confetti(screen, 80);
          sfx('levelup');
          setTimeout(stop, 4000);
        }
        showInfo(p);
        counter.textContent = pulls.length - idx > 0 ? String(pulls.length - idx) : '';
        counter.classList.toggle('hide', pulls.length - idx <= 0);
        setTimeout(() => (busy = false), 250);
      }, 150);
    };
    if (big && top) {
      // suspense: o verso treme e brilha mais antes de virar
      top.classList.add('charge');
      sfx('charge');
      setTimeout(flip, p.firstShiny ? 1000 : 650);
    } else flip();
  }

  function showInfo(p: Pull): void {
    const c = CARDS[p.id];
    const cost = upgradeCost(p.before.level);
    const need = cost?.copies ?? 0;
    const bar = h('div', 'pk-bar', [h('i', 'pk-fill'), h('span', '', need ? `${p.after.copies}/${need}` : 'MÁX')]);
    const fill = bar.firstChild as HTMLElement;
    fill.style.width = `${need ? Math.min(100, (p.before.copies / need) * 100) : 100}%`;
    const ready = need > 0 && p.after.copies >= need && p.before.copies < need;
    if (ready) bar.classList.add('ready');
    const n = h('b', 'pk-n', '×0');
    const tag = p.firstShiny ? h('span', 'pk-tag shiny', 'BRILHANTE!') : ready ? h('span', 'pk-tag up', 'Pronta para melhorar') : h('i');
    info.replaceChildren(h('div', 'pk-name', [h('b', '', c.name), n]), bar, tag);
    countUp(n, 0, p.copies, 450, '×');
    requestAnimationFrame(() => requestAnimationFrame(() => (fill.style.width = `${need ? Math.min(100, (p.after.copies / need) * 100) : 100}%`)));
  }

  // ---------- 3) resumo ----------
  function summary(): void {
    if (finished) return;
    finished = true;
    skip.remove();
    stage.onclick = null;
    screen.classList.add('lit', 'done');
    const money: HTMLElement[] = [];
    const add = (icon: string, value: number, label: string) => {
      const b = h('b', '', '+0');
      money.push(h('div', 'pk-money', [h('img'), b, h('small', '', label)]));
      (money[money.length - 1].firstChild as HTMLImageElement).src = icon;
      setTimeout(() => countUp(b, 0, value, 800, '+'), 300);
    };
    if (reward.dust) add(dustIcon(), reward.dust, 'Poeira');
    if (reward.gems) add(gemIcon(), reward.gems, 'Gemas');
    const cards = pulls.map((p, i) => {
      const el = h('div', `pk-mini ${p.firstShiny ? 'shiny' : ''}`, [pixelMini(CARDS[p.id], p.after.level, p.after.shiny), h('b', '', `×${p.copies}`)]);
      el.style.animationDelay = `${i * 0.07}s`;
      return el;
    });
    const ok = h('button', 'btn primary pk-ok', 'Pegar');
    ok.addEventListener('click', () => {
      screen.classList.add('closing');
      setTimeout(() => {
        screen.remove();
        onDone();
      }, 200);
    });
    tray.remove();
    stage.replaceChildren(h('div', 'pk-summary', [h('div', 'pk-sum-cards', cards), h('div', 'pk-sum-money', money), ok]));
    sfx('coin');
    if (pulls.some((p) => p.firstShiny) && !screen.querySelector('.fx-confetti')) {
      const stop = confetti(screen, 80);
      setTimeout(stop, 4000);
    }
  }

  // sem pacote (pesca etc.): as cartas já aparecem viradas na mesa
  if (opts.direct) {
    torn = true;
    screen.classList.add('lit');
    revealStage();
  }
}
