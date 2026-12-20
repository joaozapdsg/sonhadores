import { RARITY_NAME, TIER_NAME, renderBack, renderFront, renderMini, tierOf } from '../pixel/cardRender';
import { SPEED } from '../sim/constants';
import type { CardDef } from '../sim/types';
import { h } from './dom';

// Carta de coleção: canvas em pixel art + textos em HTML (fonte pixel), frente e verso.
// Todas as posições estão em "pixels da carta" (72×100) multiplicados por --s.

const L = (n: number) => `calc(var(--s) * ${n}px)`;

function place(el: HTMLElement, x: number, y: number, w?: number, hgt?: number): HTMLElement {
  el.style.left = L(x);
  el.style.top = L(y);
  if (w !== undefined) el.style.width = L(w);
  if (hgt !== undefined) el.style.height = L(hgt);
  return el;
}

export const layerName = (c: CardDef) => (c.layer === 'sonho' ? 'Sonho' : c.layer === 'pesadelo' ? 'Pesadelo' : 'Lúcida');
export const kindName = (c: CardDef) => (c.spell ? 'Feitiço' : c.troop?.speed === 0 ? 'Construção' : c.troop?.flying ? 'Tropa voadora' : 'Tropa');

function speedName(v: number): string {
  if (v >= SPEED.muitoRapida) return 'Muito rápida';
  if (v >= SPEED.rapida) return 'Rápida';
  if (v >= SPEED.media) return 'Média';
  return 'Lenta';
}

export function statRows(c: CardDef): [string, string][] {
  if (c.spell) {
    return [
      ['Custo', `${c.cost} Sono`],
      ['Dano', String(c.spell.damage)],
      ['Raio', `${c.spell.radius} casas`],
      ['Efeito', c.spell.knockback ? `Empurra ${c.spell.knockback} casas` : c.layerMods ? 'Muda com a rodada' : '—'],
      ['Lamparina', '40% do dano'],
    ];
  }
  const t = c.troop!;
  const power: [string, string] = t.heal
    ? ['Cura', `${t.heal.amount} / ${t.attackInterval}s`]
    : t.spawn
      ? ['Fabrica', `1 a cada ${t.spawn.every}s`]
      : t.kamikaze
        ? ['Explosão', String(t.damage)]
        : ['Dano', `${t.damage} / ${t.attackInterval}s`];
  const reach: [string, string] = t.heal
    ? ['Raio', `${t.heal.radius} casas`]
    : t.spawn
      ? ['Solta', 'Soldadinho']
      : t.taunt
        ? ['Provoca', `${t.taunt} casas`]
        : ['Alcance', t.range > 1.5 ? `${t.range} casas` : 'Corpo a corpo'];
  return [
    ['Custo', `${c.cost} Sono`],
    ['Vida', t.count > 1 ? `${t.hp} ×${t.count}` : String(t.hp)],
    power,
    t.speed === 0 ? ['Duração', `${t.lifetime ?? 0} s`] : ['Velocidade', speedName(t.speed)],
    reach,
  ];
}

export interface PixelCardOptions {
  number?: number;
  total?: number;
  /** liga inclinar com o dedo e virar com toque */
  interactive?: boolean;
  /** nível da carta (muda moldura e forma) */
  level?: number;
}

export function pixelCard(card: CardDef, opts: PixelCardOptions = {}): HTMLElement {
  const front = h('div', 'pc-face pc-front');
  const tier = tierOf(opts.level ?? card.level ?? 1);
  const fc = renderFront(card, (opts.number ?? 1) + 3, tier);
  fc.className = 'pc-canvas';
  const long = card.name.length > 14 ? ' long' : '';
  front.append(
    fc,
    place(h('div', `pc-name${long}`, card.name), 17, 7, 47, 6),
    place(h('div', 'pc-cost outline-px', String(card.cost)), 1, 1, 14, 14),
    place(h('div', 'pc-type', `${layerName(card)} · ${kindName(card)}`), 5, 66, 62, 8),
    place(h('div', 'pc-stat outline-px', card.troop ? String(card.troop.hp * card.troop.count) : `${card.spell!.radius}`), 17, 76, 17, 13),
    place(h('div', 'pc-stat outline-px', card.troop?.heal ? `+${card.troop.heal.amount}` : card.troop?.spawn ? `${card.troop.spawn.every}s` : String(card.troop?.damage ?? card.spell?.damage ?? 0)), 48, 76, 17, 13),
    h('div', `pc-shine ${card.rarity} t${tier}`),
  );

  const back = h('div', 'pc-face pc-back');
  const bc = renderBack(card);
  bc.className = 'pc-canvas';
  const rows = h(
    'div',
    'pc-rows',
    statRows(card).map(([k, v]) => h('div', 'pc-row', [h('span', '', k), h('b', '', v)])),
  );
  back.append(
    bc,
    place(h('div', `pc-name${long}`, card.name), 9, 7, 54, 6),
    place(rows, 8, 39, 56, 29),
    place(h('div', 'pc-desc', [h('b', '', card.description), ...(card.layerMods ? Object.values(card.layerMods).map((m) => h('span', 'pc-mod', m!.text)) : [h('i', '', card.flavor ?? '')])]), 8, 71, 56, 19),
    place(
      h('div', 'pc-foot', `#${String(opts.number ?? 0).padStart(3, '0')}/${String(opts.total ?? 0).padStart(3, '0')} · ${RARITY_NAME[card.rarity]}`),
      4,
      91,
      64,
      5,
    ),
  );

  const flip = h('div', 'pc-flip', [front, back]);
  const el = h('div', `pcard ${card.rarity} ${card.layer}`, [flip]);
  if (opts.interactive) makeInteractive(el);
  return el;
}

/** carta compacta da mão (arte grande + custo). Tamanho: 44×58 × --m */
export function pixelMini(card: CardDef, level = card.level ?? 1): HTMLElement {
  const tier = tierOf(level);
  const c = renderMini(card, tier);
  c.className = 'pm-canvas';
  const cost = h('div', 'pm-cost outline-px', String(card.cost));
  const value = card.troop ? card.troop.hp * card.troop.count : (card.spell?.damage ?? 0);
  const hp = h('div', 'pm-hp outline-px', String(value));
  return h('div', `pmini ${card.rarity} ${card.layer} t${tier}`, [c, cost, hp]);
}

/** inclina acompanhando o dedo/mouse e vira com um toque */
function makeInteractive(el: HTMLElement): void {
  let flipped = false;
  let down: { x: number; y: number } | null = null;

  const tilt = (ev: PointerEvent) => {
    const r = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
    el.style.setProperty('--rx', `${(0.5 - py) * 22}deg`);
    el.style.setProperty('--ry', `${(px - 0.5) * 26}deg`);
    el.style.setProperty('--mx', `${px * 100}%`);
    el.style.setProperty('--my', `${py * 100}%`);
  };
  const reset = () => {
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.classList.remove('touching');
  };

  el.addEventListener('pointerdown', (ev) => {
    down = { x: ev.clientX, y: ev.clientY };
    el.setPointerCapture(ev.pointerId);
    el.classList.add('touching');
    tilt(ev);
  });
  el.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'mouse' || down) tilt(ev);
  });
  el.addEventListener('pointerup', (ev) => {
    if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 10) {
      flipped = !flipped;
      el.classList.toggle('flipped', flipped);
    }
    down = null;
    reset();
  });
  el.addEventListener('pointerleave', () => {
    if (!down) reset();
  });
  el.addEventListener('pointercancel', () => {
    down = null;
    reset();
  });
}

/** ficha da carta: o que ela faz, como usar e os números (usada na partida e nos decks) */
export { TIER_NAME };

export function cardInfo(card: CardDef, layer?: 'sonho' | 'pesadelo', level = 1): HTMLElement {
  const mul = 1 + (level - 1) * 0.08;
  const rows = statRows(card).map(([k, v]) => {
    let val = v;
    if (level > 1 && (k === 'Vida' || k === 'Dano')) val = v.replace(/\d+/, (n) => String(Math.round(Number(n) * mul)));
    return h('div', 'ci-stat', [h('small', '', k), h('b', '', val)]);
  });
  const t = card.troop;
  const target = card.spell
    ? 'Solte em qualquer lugar do campo'
    : t?.heal
      ? 'Não ataca: solte atrás das suas tropas'
      : t?.spawn
        ? 'Fica parada fabricando reforços'
        : t?.taunt
          ? 'Puxa os ataques: solte na frente das tropas frágeis'
          : t?.stealEnergy
            ? 'Quanto mais ela bate, menos Sono o adversário tem'
            : t?.deathSplit
              ? 'Ao quebrar, vira 3 caquinhos'
              : t?.webTrap
                ? 'As teias ficam no chão por alguns segundos'
                : card.abilities?.includes('deployAnywhere')
                  ? 'Pode ser solto até no campo inimigo'
                  : t?.lampOnly
      ? 'Ignora tropas e vai direto na Lamparina'
      : t?.speed === 0
        ? 'Fica parada defendendo onde você soltar'
        : t?.flying
          ? 'Voa por cima das tropas de chão'
          : t?.targetsAir
            ? 'Ataca tropas de chão e voadoras'
            : 'Ataca só tropas de chão';
  const mod = layer && card.layerMods?.[layer];
  const lucid = card.layer === 'lucida' && card.layerMods;
  return h('div', `ci ci-${card.layer}`, [
    h('div', 'ci-head', [
      h('div', 'ci-art', [pixelMini(card)]),
      h('div', 'ci-title', [
        h('b', '', card.name),
        h('small', '', `${kindName(card)} · ${layerName(card)}${level > 1 ? ` · Nv ${level}` : ''}`),
        h('p', '', card.description),
      ]),
    ]),
    lucid
      ? h('div', 'ci-mods', [
          ...(['sonho', 'pesadelo'] as const).map((l) =>
            h('div', `ci-mod ${l} ${layer === l ? 'now' : ''}`, [h('small', '', l === 'sonho' ? 'No Sonho' : 'No Pesadelo'), h('span', '', (card.layerMods![l]?.text ?? '—').replace(/^(Sonho|Pesadelo):\s*/, ''))]),
          ),
        ])
      : mod
        ? h('div', 'ci-mods', [h('div', 'ci-mod now', [h('span', '', mod.text.replace(/^(Sonho|Pesadelo):\s*/, ''))])])
        : h('i'),
    h('div', 'ci-stats', rows),
    h('div', 'ci-tip', target),
  ]);
}
