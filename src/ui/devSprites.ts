import { ALL_CARDS, TOKENS } from '../data/cards';
import { unitFrame, type UnitState } from '../pixel/units';
import { h } from './dom';
import { pixelCard, pixelMini } from './pixelCard';

// Página de desenvolvimento (?sprites): todos os bonecos ampliados, em cada estado, e as cartas.
export function showSpriteSheet(root: HTMLElement): void {
  const rows: HTMLElement[] = [];
  const troops = [...ALL_CARDS, ...Object.values(TOKENS)].filter((c) => c.troop);
  for (const c of troops) {
    const cells: HTMLElement[] = [h('b', 'ss-name', c.name)];
    for (const side of ['player', 'enemy'] as const)
      for (const [state, n] of [['idle', 2], ['walk', 4], ['attack', 3]] as [UnitState, number][])
        for (let f = 0; f < n; f++) {
          const cv = unitFrame(c.id, side, state, f, false);
          const img = h('img', 'ss-img');
          img.src = cv.toDataURL();
          img.style.width = `${cv.width * 5}px`;
          cells.push(img);
        }
    rows.push(h('div', 'ss-row', cells));
  }
  const cards = h('div', 'ss-cards', ALL_CARDS.map((c, i) => pixelCard(c, { number: i + 1, total: ALL_CARDS.length })));
  const tiers = h('div', 'ss-cards', [1, 3, 4, 5, 6].flatMap((lv) => [pixelCard(ALL_CARDS[1], { number: 2, total: 1, level: lv }), pixelCard(ALL_CARDS[11], { number: 12, total: 1, level: lv })]));
  const minis = h('div', 'ss-cards', [1, 3, 4, 5, 6].map((lv) => pixelMini(ALL_CARDS[1], lv)));
  const style = h(
    'style',
    '',
    `.ss { position: fixed; inset: 0; overflow: auto; background: #3a6866; padding: 12px; font-family: var(--px); color: #fff; }
    .ss-row { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
    .ss-name { width: 120px; font-size: 16px; }
    .ss-img { image-rendering: pixelated; background: #2d5058; }
    .ss-cards { display: flex; flex-wrap: wrap; gap: 14px; }
    .ss-cards .pcard { --s: 2; } .ss-cards .pmini { --m: 3; } .ss-cards { margin-bottom: 16px; }`,
  );
  root.replaceChildren(h('div', 'ss', [style, tiers, minis, ...rows, cards]));
}
