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

// ---------------- subir de nível do Guardião ----------------

export interface LevelUpInfo {
  from: number;
  to: number;
  gems: number;
  dust: number;
  packs: { icon: string; name: string }[];
  /** título novo (se mudou de faixa) */
  rank?: { name: string; color: string; portrait: string };
  /** o que liberou nestes níveis */
  unlocks?: { name: string; desc: string }[];
  icons: { star: string; gem: string; dust: string };
}

/**
 * Cerimônia de nível: a estrela entra girando, o número sobe, o título novo (se houver)
 * aparece com a moldura nova, e os prêmios do Caminho do Guardião pulam um a um.
 */
export function levelUpCeremony(host: HTMLElement, info: LevelUpInfo, onDone: () => void): void {
  const num = h('b', 'lv-num', String(info.from));
  const starImg = h('img', 'lv-star-img px-img');
  starImg.src = info.icons.star;
  const star = h('div', 'lv-star', [h('div', 'lv-star-glow'), starImg, num]);
  const head = h('div', 'lv-head', [h('small', '', 'Subiu de nível')]);
  const prizes: HTMLElement[] = [];
  const prize = (icon: string, value: string, label: string) => {
    const im = h('img', 'px-img');
    im.src = icon;
    prizes.push(h('div', 'lv-prize', [im, h('b', '', value), h('small', '', label)]));
  };
  if (info.gems) prize(info.icons.gem, `+${info.gems}`, 'Gemas');
  if (info.dust) prize(info.icons.dust, `+${info.dust}`, 'Poeira');
  for (const p of info.packs) prize(p.icon, '', p.name);
  const prizeRow = h('div', 'lv-prizes', prizes);
  let rankEl: HTMLElement = h('i');
  if (info.rank) {
    const pic = h('img', 'px-img');
    pic.src = info.rank.portrait;
    const frame = h('div', 'lv-frame', [pic]);
    frame.style.setProperty('--rank', info.rank.color);
    const nm = h('b', '', info.rank.name);
    nm.style.color = info.rank.color;
    rankEl = h('div', 'lv-rank', [frame, h('div', '', [h('small', '', 'Novo título'), nm])]);
  }
  const unlockEl = info.unlocks?.length
    ? h('div', 'lv-unlocks', info.unlocks.map((u) => h('div', 'lv-unlock', [h('small', '', 'Liberou'), h('b', '', u.name), h('span', '', u.desc)])))
    : h('i');
  const ok = h('button', 'btn primary lv-ok', 'Continuar');
  const wrap = h('div', 'lv-screen', [h('div', 'lv-rays'), head, star, rankEl, unlockEl, prizeRow, ok]);
  host.appendChild(wrap);
  sfx('charge');
  setTimeout(() => {
    sfx('levelup');
    wrap.classList.add('hit');
    countUp(num, info.from, info.to, 500);
    burst(star, 40, 200);
  }, 700);
  if (info.rank) setTimeout(() => rankEl.classList.add('show'), 1300);
  if (info.unlocks?.length) setTimeout(() => { unlockEl.classList.add('show'); sfx('portal'); }, info.rank ? 1600 : 1200);
  prizes.forEach((p, i) => setTimeout(() => { p.classList.add('show'); sfx('coin', 0); }, (info.rank ? 1900 : 1300) + i * 260));
  setTimeout(() => ok.classList.add('show'), (info.rank ? 1900 : 1300) + prizes.length * 260 + 200);
  const stop = confetti(wrap, 50);
  ok.addEventListener('click', () => {
    stop();
    wrap.classList.add('closing');
    setTimeout(() => {
      wrap.remove();
      onDone();
    }, 220);
  });
}

// ---------------- insígnia nova ----------------

export interface BadgeShow {
  icon: string;
  name: string;
  desc: string;
  tier: string;
}

/** a medalha cai girando, brilha e mostra o nome; várias em sequência */
export function badgeCeremony(host: HTMLElement, list: BadgeShow[], onDone: () => void): void {
  if (!list.length) return onDone();
  const [b, ...rest] = list;
  const im = h('img', 'bd-medal px-img');
  im.src = b.icon;
  const ok = h('button', 'btn primary bd-ok', rest.length ? 'Próxima' : 'Continuar');
  const wrap = h('div', `bd-screen t-${b.tier}`, [
    h('div', 'lv-rays'),
    h('small', 'bd-kicker', 'Nova insígnia'),
    h('div', 'bd-stage', [h('div', 'bd-glow'), im]),
    h('b', 'bd-name', b.name),
    h('p', 'bd-desc', b.desc),
    ok,
  ]);
  host.appendChild(wrap);
  setTimeout(() => {
    sfx('levelup');
    burst(wrap.querySelector('.bd-stage') as HTMLElement, 30, 150);
  }, 650);
  ok.addEventListener('click', () => {
    wrap.classList.add('closing');
    setTimeout(() => {
      wrap.remove();
      badgeCeremony(host, rest, onDone);
    }, 200);
  });
}
