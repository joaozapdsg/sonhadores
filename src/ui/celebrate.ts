import { TIER_NAME, tierOf } from '../pixel/cardRender';
import type { CardDef } from '../sim/types';
import { h } from './dom';
import { pixelCard } from './pixelCard';
import { sfx } from '../audio/sound';

// Comemorações: explosão de estrelas, confete, números contando e a cerimônia de upar carta.

const COLORS = ['#ffe27a', '#fff6c2', '#c8b6ff', '#ff9fd0', '#9ad8ff', '#ffffff'];

/** explosão de estrelinhas a partir do centro do elemento */
export function burst(host: HTMLElement, n = 28, spread = 180): void {
  const layer = h('div', 'fx-burst');
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
    const d = spread * (0.5 + Math.random() * 0.6);
    const s = h('i', Math.random() < 0.35 ? 'star' : '');
    s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    s.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    s.style.setProperty('--c', COLORS[i % COLORS.length]);
    s.style.animationDelay = `${Math.random() * 0.08}s`;
    layer.appendChild(s);
  }
  host.appendChild(layer);
  setTimeout(() => layer.remove(), 1400);
}

/** confete de estrelas caindo por cima da tela */
export function confetti(host: HTMLElement, n = 60): () => void {
  const layer = h('div', 'fx-confetti');
  for (let i = 0; i < n; i++) {
    const s = h('i', i % 4 === 0 ? 'star' : '');
    s.style.left = `${Math.random() * 100}%`;
    s.style.setProperty('--c', COLORS[i % COLORS.length]);
    s.style.setProperty('--sway', `${(Math.random() - 0.5) * 80}px`);
    s.style.animationDuration = `${2.2 + Math.random() * 2}s`;
    s.style.animationDelay = `${Math.random() * 1.5}s`;
    layer.appendChild(s);
  }
  host.appendChild(layer);
  return () => layer.remove();
}

/** número subindo até o valor final */
export function countUp(el: HTMLElement, from: number, to: number, ms = 900, prefix = ''): void {
  const t0 = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = `${prefix}${Math.round(from + (to - from) * e)}`;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/**
 * Cerimônia de upar: a carta treme carregando, um clarão, ela volta com o visual novo,
 * estrelas explodem e os números sobem.
 */
export function upgradeCeremony(host: HTMLElement, card: CardDef, from: number, to: number, onDone: () => void): void {
  const oldCard = pixelCard(card, { level: from });
  const newCard = pixelCard(card, { level: to });
  oldCard.classList.add('big');
  newCard.classList.add('big');
  const stage = h('div', 'cer-stage', [h('div', 'cer-rays'), h('div', 'cer-card charging', [oldCard])]);
  const lvl = h('div', 'cer-level', [h('small', '', 'Nível'), h('b', '', String(to))]);
  const tierUp = tierOf(to) > tierOf(from);
  const banner = h('div', 'cer-banner', tierUp ? `Visual ${TIER_NAME[tierOf(to)]}` : '');
  const k = Math.pow(1.08, to - 1) / Math.pow(1.08, from - 1);
  const statEls: HTMLElement[] = [];
  const stats: [string, number][] = [];
  if (card.troop) {
    stats.push(['Vida', card.troop.hp], [card.troop.heal ? 'Cura' : 'Dano', card.troop.heal ? card.troop.heal.amount : card.troop.damage]);
  } else if (card.spell) stats.push(['Dano', card.spell.damage]);
  const base = Math.pow(1.08, from - 1);
  const statRow = h(
    'div',
    'cer-stats',
    stats.map(([label, v]) => {
      const b = h('b', '', String(Math.round(v * base)));
      statEls.push(b);
      return h('div', 'cer-stat', [h('small', '', label), b]);
    }),
  );
  const ok = h('button', 'btn primary cer-ok', 'Continuar');
  const wrap = h('div', 'ceremony', [stage, lvl, banner, statRow, ok]);
  host.appendChild(wrap);
  sfx('charge');

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    wrap.classList.add('closing');
    setTimeout(() => {
      wrap.remove();
      onDone();
    }, 220);
  };

  // 1) carregando (treme cada vez mais) → 2) clarão → 3) carta nova + estrelas + números
  setTimeout(() => {
    wrap.classList.add('flash');
    sfx('levelup');
    const slot = stage.querySelector('.cer-card') as HTMLElement;
    slot.classList.remove('charging');
    slot.replaceChildren(newCard);
    slot.classList.add('reveal');
    burst(stage, tierUp ? 44 : 30, tierUp ? 230 : 170);
    lvl.classList.add('show');
    statRow.classList.add('show');
    statEls.forEach((el, i) => countUp(el, Math.round(stats[i][1] * base), Math.round(stats[i][1] * base * k), 900, ''));
    if (tierUp) setTimeout(() => banner.classList.add('show'), 350);
    setTimeout(() => ok.classList.add('show'), 700);
  }, 1100);
  ok.addEventListener('click', finish);
}
