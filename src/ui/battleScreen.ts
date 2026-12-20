import { getArena } from '../data/arenas';
import { BattleCanvas, type DragPreview } from '../pixel/battleCanvas';
import { NH, NW, renderWing, themed } from '../pixel/scenery';
import { Bot, DIFFICULTIES } from '../sim/bot';
import { HAND_SIZE, KO_BONUS, LAMP_HP } from '../sim/constants';
import { Match, type Decks, type RoundResult } from '../sim/match';
import type { Layer, Winner } from '../sim/types';
import { h } from './dom';
import { cardInfo, pixelMini } from './pixelCard';
import { SheepMeter } from '../pixel/sheepMeter';
import { renderCardBackV2 } from '../pixel/cardRender';
import { CARDS, TOKENS } from '../data/cards';
import type { Look } from '../pixel/guardian';
import { runTutorial } from './tutorial';
import { meltMusic, playMusic, sfx, voice } from '../audio/sound';
import type { Effect } from '../sim/types';

const STEP = 1 / 30;
const LAYER_NAME: Record<Layer, string> = { sonho: 'Sonho', pesadelo: 'Pesadelo' };

export interface BattleResult {
  winner: Winner;
  arenaId: number;
  rounds: RoundResult[];
  total: { player: number; enemy: number };
  kos: number;
  lucidPlayed: number;
  lampDamage: number;
  /** modo Chefão: dano causado no Rei Pesadelo */
  bossDamage?: number;
  bossKilled?: boolean;
}

type Phase = 'intro' | 'play' | 'roundEnd' | 'transition' | 'done';

export function startBattle(
  root: HTMLElement,
  arenaId: number,
  demo: boolean,
  decks: { player: Decks; enemy: Decks },
  onEnd: (r: BattleResult) => void,
  onQuit: () => void,
  opts: { tutorial?: { look: Look }; boss?: boolean } = {},
): () => void {
  const arena = getArena(arenaId);
  const match = new Match(arena, decks);
  let lucidPlayed = 0;
  let lampDamage = 0;
  let battle = match.battle;
  const tutorialOn = !!opts.tutorial;
  const bossOn = !!opts.boss;
  let bot: Bot | null = tutorialOn || bossOn ? null : new Bot(battle, 'enemy', DIFFICULTIES.desperto);
  let bossSpawned = false;
  let bossKilled = false;
  const BOSS_HP = TOKENS.reiPesadelo.troop!.hp;
  const bossUnit = () => battle.units.find((u) => u.card.id === 'reiPesadelo');
  let paused = false;
  let tut: ReturnType<typeof runTutorial> | null = null;
  let demoBot = demo ? new Bot(battle, 'player', DIFFICULTIES.desperto) : null;
  const view = new BattleCanvas(battle);
  const nRounds = arena.rounds.length;

  // ---------- DOM ----------
  const timer = h('div', 'b-timer outline-px', '1:30');
  const roundTag = h('div', 'b-round');
  const timerSub = h('div', 'b-timer-sub');
  const enemyScore = h('div', 'b-score');
  const playerScore = h('div', 'b-score');
  const quit = h('button', 'px-btn small b-quit', '✕');
  quit.addEventListener('click', () => {
    cleanup();
    onQuit();
  });
  const top = h('header', 'b-top', [
    h('div', 'b-side enemy', [h('b', '', bossOn ? 'Chefão' : 'Bot'), enemyScore]),
    h('div', 'b-clock', [roundTag, timer, timerSub]),
    h('div', 'b-side player', [h('b', '', 'Você'), playerScore]),
  ]);

  const labels = h('div', 'b-labels');
  const board = h('div', 'b-board', [view.canvas, labels]);
  const banner = h('div', 'b-banner');
  // laterais do cenário: o quarto continua até a borda da tela
  const wingL = h('canvas', 'b-wing left');
  const wingR = h('canvas', 'b-wing right');
  const stage = h('div', 'b-stage', [wingL, wingR, board, banner]);
  let wingKey = '';
  function drawWings(force = false): void {
    const w = stage.clientWidth;
    const hh = stage.clientHeight;
    const side = Math.max(0, (w - NW * scale) / 2);
    const nw = Math.ceil(side / scale / 4) * 4;
    const key = `${battle.layer}|${nw}|${scale}`;
    if (!force && key === wingKey) return;
    wingKey = key;
    const top = (hh - NH * scale) / 2;
    for (const [cv, sd] of [[wingL, 'left'], [wingR, 'right']] as const) {
      if (nw <= 0) {
        cv.style.display = 'none';
        continue;
      }
      const img = themed(renderWing(battle.layer, sd, nw), battle.mods.theme);
      cv.width = img.width;
      cv.height = img.height;
      cv.getContext('2d')!.drawImage(img, 0, 0);
      cv.style.display = 'block';
      cv.style.width = `${nw * scale}px`;
      cv.style.height = `${NH * scale}px`;
      cv.style.top = `${top}px`;
      cv.style[sd === 'left' ? 'right' : 'left'] = `${(w + NW * scale) / 2}px`;
    }
  }

  // Sono: carneirinhos pulando a cerca
  const sheep = new SheepMeter();
  const energyNum = h('div', 'b-sheep-num outline-px', '5');
  const energy = h('div', 'b-sheep', [sheep.canvas, energyNum]);

  // mão em leque + montinho com a próxima carta
  const fan = h('div', 'b-fan');
  const slots: HTMLElement[] = [];
  for (let i = 0; i < HAND_SIZE; i++) {
    const slot = h('div', 'b-slot');
    const mid = (HAND_SIZE - 1) / 2;
    slot.style.setProperty('--rot', `${(i - mid) * 2}deg`);
    slot.style.setProperty('--ty', `${Math.pow(Math.abs(i - mid), 2) * 2}px`);
    slot.style.zIndex = String(i + 1);
    slot.addEventListener('pointerdown', (ev) => beginDrag(i, ev));
    slots.push(slot);
    fan.appendChild(slot);
  }
  const nextSlot = h('div', 'b-pile-top');
  const pile = h('div', 'b-pile', [h('i', 'b-pile-back'), h('i', 'b-pile-back'), nextSlot, h('small', '', 'Próxima')]);
  const backUrl = `url(${renderCardBackV2(arena.rounds[0] === 'pesadelo' ? 'pesadelo' : 'sonho').toDataURL()})`;
  pile.querySelectorAll<HTMLElement>('.b-pile-back').forEach((b) => (b.style.backgroundImage = backUrl));
  const hand = h('footer', 'b-hand', [energy, h('div', 'b-hand-row', [fan, pile])]);
  const toast = h('div', 'b-toast');
  // ficha da carta (toque rápido numa carta da mão)
  const info = h('div', 'b-info');
  let infoIndex: number | null = null;
  info.addEventListener('click', () => hideInfo());
  function showInfo(i: number | 'next'): void {
    const card = i === 'next' ? battle.sides.player.queue[0] : battle.sides.player.hand[i];
    if (!card) return;
    if (infoIndex === i) return hideInfo();
    infoIndex = i === 'next' ? -1 : i;
    tut?.notify('info');
    info.replaceChildren(cardInfo(card, battle.layer));
    info.classList.add('show');
    slots.forEach((sl, k) => sl.classList.toggle('inspect', k === i));
  }
  function hideInfo(): void {
    infoIndex = null;
    info.classList.remove('show');
    slots.forEach((sl) => sl.classList.remove('inspect'));
  }
  pile.addEventListener('click', () => showInfo('next'));
  const floating = h('div', 'b-floating');
  stage.appendChild(info);
  stage.dataset.layer = battle.layer;
  const screen = h('div', 'screen battle', [top, stage, hand, toast, floating, quit]);
  root.replaceChildren(screen);

  // ---------- tutorial ----------
  if (opts.tutorial) {
    const lampRect = (side: 'player' | 'enemy') => {
      const l = battle.lampOf(side);
      const r = view.canvas.getBoundingClientRect();
      const k = r.width / NW;
      const p = view.toNative(l.x, l.y);
      return new DOMRect(r.left + (p.x - 16) * k, r.top + (p.y - 30) * k, 32 * k, 36 * k);
    };
    // mão inicial combinada com o roteiro
    const ps = battle.sides.player;
    const want = ['carneirinho', 'cavaleiro', 'fada', 'chuva'];
    const all = [...ps.hand, ...ps.queue];
    ps.hand = want.map((id) => all.find((c) => c.id === id) ?? CARDS[id]);
    ps.queue = all.filter((c) => !want.includes(c.id));
    tut = runTutorial({
      screen,
      look: opts.tutorial.look,
      battle: () => battle,
      pause: (v) => (paused = v),
      rect: (what) => {
        if (what === 'enemyLamp') return lampRect('enemy');
        if (what === 'sheep') return energy.getBoundingClientRect();
        if (what === 'hand') return fan.getBoundingClientRect();
        const r = view.canvas.getBoundingClientRect();
        return new DOMRect(r.left, r.top + r.height / 2, r.width, r.height / 2);
      },
      botPlay: (id, x, y) => {
        const es = battle.sides.enemy;
        es.hand[0] = CARDS[id];
        es.energy = Math.max(es.energy, CARDS[id].cost);
        battle.playCard('enemy', 0, x, y);
      },
      wakeBot: () => (bot = new Bot(battle, 'enemy', DIFFICULTIES.sonolento)),
      give: (id, e) => {
        const s2 = battle.sides.player;
        if (!s2.hand.some((c) => c.id === id)) {
          const qi = s2.queue.findIndex((c) => c.id === id);
          const card = qi >= 0 ? s2.queue.splice(qi, 1)[0] : CARDS[id];
          s2.queue.push(s2.hand[3]);
          s2.hand[3] = card;
        }
        s2.energy = Math.max(s2.energy, e);
      },
    });
  }

  // ---------- som: observa a rodada e toca o que acontece ----------
  let seenFx = new WeakSet<Effect>();
  let knownUnits = new Map<number, number>();
  let lampHp = { player: battle.lampOf('player').hp, enemy: battle.lampOf('enemy').hp };
  const FX_SOUND: Partial<Record<Effect['kind'], [string, number]>> = {
    shot: ['shot', 0.08],
    boom: ['boom', 0.15],
    cast: ['play', 0.05],
    heal: ['heal', 0.3],
    steal: ['steal', 0.2],
    pop: ['pop', 0.1],
    blink: ['blink', 0.1],
    web: ['web', 0.3],
  };
  function resetAudioWatch(): void {
    seenFx = new WeakSet();
    knownUnits = new Map();
    lampHp = { player: battle.lampOf('player').hp, enemy: battle.lampOf('enemy').hp };
  }
  function audioTick(): void {
    for (const e of battle.effects) {
      if (seenFx.has(e)) continue;
      seenFx.add(e);
      if (e.kind === 'spell' && e.cardId) voice(e.cardId);
      const fs = FX_SOUND[e.kind];
      if (fs) sfx(fs[0], fs[1]);
    }
    const alive = new Set<number>();
    for (const u of battle.units) {
      alive.add(u.id);
      const last = knownUnits.get(u.id);
      if (last === undefined) voice(u.card.id);
      else if (u.cooldown > last + 0.05 && u.troop.range <= 1.5 && !u.troop.heal) sfx('slash', 0.06);
      knownUnits.set(u.id, u.cooldown);
    }
    for (const id of knownUnits.keys())
      if (!alive.has(id)) {
        knownUnits.delete(id);
        sfx('poof', 0.08);
      }
    for (const side of ['player', 'enemy'] as const) {
      const hp = battle.lampOf(side).hp;
      if (hp < lampHp[side] - 0.5) sfx(hp <= 0 ? 'apagao' : 'lampHit', hp <= 0 ? 0 : 0.15);
      lampHp[side] = hp;
    }
  }
  playMusic(battle.layer === 'pesadelo' ? 'pesadelo' : 'sonho');

  // ---------- escala do campo ----------
  let scale = 3;
  function layout(): void {
    const w = stage.clientWidth;
    const hgt = stage.clientHeight;
    // pode cortar até 8 px de enfeite de cada lado para o campo ficar maior
    const s = Math.min(hgt / NH, w / (NW - 16));
    // ocupa o espaço todo (em telas de alta densidade a diferença de nitidez some)
    scale = s;
    view.canvas.style.width = `${NW * scale}px`;
    view.canvas.style.height = `${NH * scale}px`;
    board.style.setProperty('--k', String(scale));
    drawWings();
    // leque: 4 cartas sobrepostas (~36px cada) + montinho
    // 4 cartas lado a lado + o montinho ocupando a largura toda
    const cardS = Math.max(1.2, Math.min(2.6, (window.innerHeight * 0.17) / 58, (Math.min(window.innerWidth, 560) - 22 - 5 * 6) / (44 * (HAND_SIZE + 0.62))));
    screen.style.setProperty('--hand-s', cardS.toFixed(3));
    screen.style.setProperty('--hand-h', `${hand.offsetHeight}px`);
  }
  const ro = new ResizeObserver(layout);
  ro.observe(stage);
  layout();

  // ---------- arrastar cartas ----------
  let dragIndex: number | null = null;
  let drag: DragPreview | null = null;
  let touchOffset = 0;
  let downAt = { x: 0, y: 0, t: 0 };

  function boardAt(clientX: number, clientY: number) {
    const r = view.canvas.getBoundingClientRect();
    const nx = ((clientX - r.left) / r.width) * NW;
    const ny = ((clientY - touchOffset - r.top) / r.height) * NH;
    return view.toBoard(nx, ny);
  }

  function beginDrag(i: number, ev: PointerEvent): void {
    downAt = { x: ev.clientX, y: ev.clientY, t: performance.now() };
    if (phase !== 'play' || demo) {
      const up = (e: PointerEvent) => {
        if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 10) showInfo(i);
      };
      window.addEventListener('pointerup', up, { once: true });
      return;
    }
    ev.preventDefault();
    const card = battle.sides.player.hand[i];
    if (!card) return;
    dragIndex = i;
    touchOffset = ev.pointerType === 'touch' ? 34 : 0;
    drag = { card, at: null, ok: false };
    floating.replaceChildren(pixelMini(card));
    floating.style.display = 'block';
    sfx('pick');
    slots[i].classList.add('dragging');
    moveDrag(ev);
    window.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointerup', endDrag, { once: true });
    window.addEventListener('pointercancel', endDrag, { once: true });
  }

  function moveDrag(ev: PointerEvent): void {
    if (dragIndex === null || !drag) return;
    const at = boardAt(ev.clientX, ev.clientY);
    const overHand = ev.clientY > hand.getBoundingClientRect().top - 6;
    drag.at = at && !overHand ? at : null;
    drag.ok = !!drag.at && !battle.canPlay('player', dragIndex, drag.at.x, drag.at.y);
    floating.style.display = drag.at ? 'none' : 'block';
    floating.style.left = `${ev.clientX}px`;
    floating.style.top = `${ev.clientY}px`;
  }

  function endDrag(ev?: PointerEvent): void {
    window.removeEventListener('pointermove', moveDrag);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', endDrag);
    if (dragIndex === null) return;
    const i = dragIndex;
    const at = drag?.at;
    dragIndex = null;
    drag = null;
    slots[i].classList.remove('dragging');
    floating.style.display = 'none';
    const tap = ev && !at && Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) < 10 && performance.now() - downAt.t < 450;
    if (tap) {
      showInfo(i);
      return;
    }
    if (at && phase === 'play') {
      hideInfo();
      const card = battle.sides.player.hand[i];
      const err = battle.playCard('player', i, at.x, at.y);
      if (err) showToast(err);
      else {
        if (card?.layer === 'lucida') lucidPlayed++;
        tut?.notify('play');
      }
    }
  }

  let lastDark: 'none' | 'warn' | 'dark' = 'none';
  let darkExplained = false;
  let toastTimer = 0;
  function showToast(msg: string): void {
    toast.textContent = msg;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 1300);
  }

  function showBanner(title: string, sub: string, cls: string, ms: number): void {
    banner.className = `b-banner show ${cls}`;
    banner.replaceChildren(h('b', '', title), h('small', '', sub));
    window.setTimeout(() => banner.classList.remove('show'), ms);
  }

  // ---------- HUD ----------
  let handIds: string[] = [];
  let nextId = '';
  function syncHand(): void {
    const s = battle.sides.player;
    s.hand.forEach((card, i) => {
      if (handIds[i] !== card.id) {
        handIds[i] = card.id;
        slots[i].replaceChildren(pixelMini(card));
        // a carta nova sai voando do montinho até o lugar dela no leque
        const from = nextSlot.getBoundingClientRect();
        const to = slots[i].getBoundingClientRect();
        slots[i].style.setProperty('--fx', `${from.left + from.width / 2 - (to.left + to.width / 2)}px`);
        slots[i].style.setProperty('--fy', `${from.top + from.height / 2 - (to.top + to.height / 2)}px`);
        slots[i].classList.remove('enter');
        void slots[i].offsetWidth;
        slots[i].classList.add('enter');
      }
      const poor = s.energy < card.cost || phase !== 'play';
      // quando a carta fica "pronta" (energia suficiente), dá um pulinho
      if (!poor && slots[i].classList.contains('poor')) {
        slots[i].classList.remove('ready');
        void slots[i].offsetWidth;
        slots[i].classList.add('ready');
      }
      slots[i].classList.toggle('poor', poor);
    });
    const next = s.queue[0];
    if (next && next.id !== nextId) {
      nextId = next.id;
      nextSlot.replaceChildren(pixelMini(next));
    }
    const preview = drag?.ok ? drag.card.cost : 0;
    sheep.draw(s.energy, performance.now() / 1000, battle.doubleEnergy && phase === 'play', preview);
    energyNum.textContent = String(Math.floor(s.energy));
  }

  function syncTop(): void {
    const t = Math.ceil(battle.timeLeft);
    timer.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    timer.classList.toggle('danger', t <= 10);
    roundTag.textContent = nRounds > 1 ? `Rodada ${match.round + 1}/${nRounds} · ${LAYER_NAME[battle.layer]}` : LAYER_NAME[battle.layer];
    roundTag.className = `b-round ${battle.layer}`;
    const dk = phase === 'play' ? battle.darkPhase : 'none';
    timerSub.textContent = dk === 'dark' ? 'Escuridão!' : dk === 'warn' ? 'As luzes piscam...' : battle.doubleEnergy && phase === 'play' ? 'Sono ×2' : '';
    timerSub.classList.toggle('dark', dk !== 'none');
    if (dk !== lastDark) {
      if (dk === 'dark') {
        sfx('dark');
        if (!darkExplained) {
          darkExplained = true;
          showToast('Escuridão: as Lamparinas não atiram. Ataque!');
        }
      }
      lastDark = dk;
    }
    if (dk === 'warn') sfx('flicker', 0.18);
    const live = phase === 'play' || phase === 'roundEnd';
    const cur = (side: 'player' | 'enemy') => match.total(side) + (live && match.results.length === match.round ? battle.score(side) : 0);
    enemyScore.textContent = bossOn ? `${Math.max(0, Math.ceil(bossUnit()?.hp ?? (bossKilled ? 0 : BOSS_HP)))}` : String(cur('enemy'));
    playerScore.textContent = String(cur('player'));
  }

  // números de vida das Lamparinas
  let lampLabels: { el: HTMLElement; side: 'player' | 'enemy'; last: number }[] = [];
  function buildLampLabels(): void {
    labels.replaceChildren();
    lampLabels = battle.lamps.map((l) => {
      const el = h('div', `b-lamp-hp ${l.side}`);
      const pos = view.toNative(l.x, l.y);
      el.style.left = `calc(var(--k) * ${pos.x}px)`;
      el.style.top = `calc(var(--k) * ${pos.y - 25}px)`;
      labels.appendChild(el);
      return { el, side: l.side, last: -1 };
    });
  }
  function syncLabels(): void {
    labels.classList.toggle('hidden', phase === 'transition' || view.transitioning);
    for (const x of lampLabels) {
      const l = battle.lampOf(x.side);
      const hp = Math.ceil(l.hp);
      if (hp === x.last) continue;
      x.last = hp;
      x.el.textContent = hp > 0 ? String(hp) : 'Apagada';
      x.el.classList.toggle('dead', hp <= 0);
      if (hp > 0 && hp < l.maxHp) {
        x.el.classList.remove('hit');
        void x.el.offsetWidth;
        x.el.classList.add('hit');
      }
    }
  }
  buildLampLabels();

  // ---------- fases ----------
  let phase: Phase = 'intro';
  let phaseT = 0;
  showBanner(nRounds > 1 ? `Rodada 1 · ${LAYER_NAME[battle.layer]}` : LAYER_NAME[battle.layer], nRounds > 1 ? 'Os pontos das duas rodadas somam' : 'Apague a Lamparina inimiga', battle.layer, 1700);

  function endRound(): void {
    lampDamage += Math.max(0, LAMP_HP - battle.lampOf('enemy').hp);
    const r = match.closeRound();
    phase = 'roundEnd';
    phaseT = 0;
    const ko = r.ko === 'player' ? `Apagão! +${KO_BONUS}` : r.ko === 'enemy' ? 'Sua Lamparina apagou' : 'Fim da rodada';
    showBanner(ko, `Você ${r.score.player}  ·  ${r.score.enemy} Bot`, r.ko === 'player' ? 'win' : r.ko === 'enemy' ? 'lose' : battle.layer, 2400);
    if (dragIndex !== null) endDrag();
  }

  function startNextRound(): void {
    battle = match.nextRound();
    bot = tutorialOn ? new Bot(battle, 'enemy', DIFFICULTIES.sonolento) : new Bot(battle, 'enemy', DIFFICULTIES.desperto);
    demoBot = demo ? new Bot(battle, 'player', DIFFICULTIES.desperto) : null;
    view.setBattle(battle);
    stage.dataset.layer = battle.layer;
    stage.classList.add('wing-swap');
    window.setTimeout(() => {
      drawWings(true);
      stage.classList.remove('wing-swap');
    }, 900);
    handIds = [];
    nextId = '';
    resetAudioWatch();
    buildLampLabels();
    phase = 'transition';
    phaseT = 0;
    if (battle.layer === 'pesadelo') {
      meltMusic(1.6);
      sfx('rip');
      stage.classList.add('rotting');
      const tear = h('div', 'b-tear');
      tear.innerHTML =
        '<svg viewBox="0 0 100 160" preserveAspectRatio="none"><path d="M52 0 L46 18 L57 30 L44 47 L58 62 L47 80 L60 96 L45 112 L56 128 L48 146 L54 160" /></svg>';
      stage.appendChild(tear);
      window.setTimeout(() => sfx('heartbeat'), 1100);
      window.setTimeout(() => sfx('heartbeat'), 1900);
      window.setTimeout(() => {
        tear.remove();
        stage.classList.remove('rotting');
      }, 2600);
    }
    banner.className = 'b-banner show rot';
    banner.replaceChildren(h('b', '', battle.layer === 'pesadelo' ? 'O sonho está apodrecendo...' : 'Você está acordando...'), h('small', '', `Rodada ${match.round + 1} · ${LAYER_NAME[battle.layer]}`));
  }

  // atalho de desenvolvimento: ?debug expõe a rodada no console (window.__battle)
  if (new URLSearchParams(window.location.search).has('debug')) {
    (window as unknown as { __match: Match; __battle: () => unknown }).__match = match;
    (window as unknown as { __battle: () => unknown }).__battle = () => battle;
  }

  // ---------- loop ----------
  let raf = 0;
  let last = performance.now();
  let acc = 0;
  const t0 = performance.now();

  function frame(now: number): void {
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    phaseT += dt;

    if (phase === 'intro' && phaseT > 1.7) {
      phase = 'play';
      if (bossOn && !bossSpawned) {
        // o Rei Pesadelo sai da fenda no campo inimigo
        const es = battle.sides.enemy;
        es.hand[0] = TOKENS.reiPesadelo;
        es.energy = 10;
        battle.playCard('enemy', 0, 5.5, 3.2);
        bossSpawned = true;
        sfx('apagao');
      }
    }
    if (bossOn && bossSpawned && phase === 'play' && !bossUnit() && !bossKilled) {
      bossKilled = true;
      battle.ended = true;
      battle.winner = 'player';
    }
    tut?.update(dt);
    if (phase === 'play' && !paused) {
      acc += dt;
      while (acc >= STEP) {
        bot?.update(STEP);
        demoBot?.update(STEP);
        battle.step(STEP);
        acc -= STEP;
      }
      if (battle.ended) endRound();
    } else acc = 0;
    if (phase === 'roundEnd' && phaseT > 2.6) {
      if (match.finished) {
        phase = 'done';
        finish();
        return;
      }
      startNextRound();
    }
    if (phase === 'transition' && !view.transitioning && phaseT > 2.4) {
      phase = 'intro';
      phaseT = 0;
      if (battle.layer === 'pesadelo') {
        playMusic('pesadelo');
        sfx('heartbeat');
        showBanner('PESADELO', 'No escuro, as Lamparinas não atiram', 'pesadelo glitch', 2200);
      } else {
        playMusic('sonho');
        showBanner(`Rodada ${match.round + 1} · ${LAYER_NAME[battle.layer]}`, 'Você acordou no Sonho', battle.layer, 1700);
      }
    }

    if (phase === 'play') audioTick();
    view.draw(Math.max(0, now - t0) / 1000, dt, drag);
    syncHand();
    syncTop();
    syncLabels();
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  function finish(): void {
    const r: BattleResult = {
      winner: match.winner,
      arenaId,
      rounds: match.results,
      total: { player: match.total('player'), enemy: match.total('enemy') },
      kos: match.results.filter((x) => x.ko === 'player').length,
      lucidPlayed,
      lampDamage,
      bossDamage: bossOn ? (bossKilled ? BOSS_HP : Math.round(BOSS_HP - Math.max(0, bossUnit()?.hp ?? BOSS_HP))) : undefined,
      bossKilled: bossOn ? bossKilled : undefined,
    };
    cleanup();
    onEnd(r);
  }

  function cleanup(): void {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener('pointermove', moveDrag);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', endDrag);
  }

  return cleanup;
}
