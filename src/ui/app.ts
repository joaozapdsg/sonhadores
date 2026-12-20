import { ARENAS } from '../data/arenas';
import { ALL_CARDS, CARDS, cardUnlocked } from '../data/cards';
import {
  BOM_DIA,
  DUST_PACKS,
  GEM_PACKS,
  PILLOWS,
  PILLOW_PRICES,
  anyUnlocking,
  applyReward,
  bomDiaAvailable,
  pillowHours,
  tonight,
  EXP_HOURS,
  expeditionReward,
  BOSS_TIERS,
  deckProblem,
  gemsToOpen,
  rollPillow,
  todaysMissions,
  todaysOffers,
  upgradeCost,
  xpToNext,
  type MatchRewards,
  type Reward,
} from '../game/economy';
import { loadSave, resetSave, today, writeSave, type PillowKind, type SaveData } from '../game/save';
import { lockIcon, checkIcon, dustIcon, gemIcon, pillowIcon, starIcon, tabIcon, trophyIcon } from '../pixel/icons';
import { guardianPortrait } from '../pixel/guardian';
import { unitFrame } from '../pixel/units';
import { NATAL, type PlaceId } from '../pixel/island';
import type { Layer } from '../sim/types';
import type { BattleResult } from './battleScreen';
import { h } from './dom';
import { IslandView, type IslandLabel } from './island';
import { burst, confetti, countUp, upgradeCeremony } from './celebrate';
import { getPrefs, playMusic, setPrefs, sfx } from '../audio/sound';
import { guardianPreview, lookEditor } from './onboarding';
import { TIER_NAME, cardInfo, pixelCard, pixelMini } from './pixelCard';
import { tierOf } from '../pixel/cardRender';

export type Tab = 'loja' | 'cartas' | 'jogar' | 'missoes' | 'perfil';

export interface AppNav {
  play: (arenaId: number) => void;
  tutorial: () => void;
  boss: () => void;
}

const img = (src: string, cls = '') => {
  const i = h('img', `px-img ${cls}`);
  i.src = src;
  i.draggable = false;
  return i;
};

const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return hh > 0 ? `${hh}h ${String(mm).padStart(2, '0')}m` : `${mm}m ${String(ss).padStart(2, '0')}s`;
};

const LAYER_NAME: Record<Layer, string> = { sonho: 'Sonho', pesadelo: 'Pesadelo' };

let currentArena = 2;
let cleanupTimer: (() => void) | null = null;
let island: IslandView | null = null;
let spawnNext: PlaceId | undefined;
let introDone = false;
let hintShown = false;

export function showApp(root: HTMLElement, nav: AppNav, tab: Tab = 'jogar', after?: { result: BattleResult; rewards: MatchRewards }, bossAfter?: { damage: number; killed: boolean; rewards: string[] }): void {
  cleanupTimer?.();
  if (after) spawnNext = `arena-${after.result.arenaId}` as PlaceId;
  const s: SaveData = loadSave();
  const save = () => writeSave(s);
  playMusic('ilha');

  // ---------------- casca: topo + página + abas ----------------
  const page = h('main', 'app-page');
  const modalLayer = h('div', 'modal-layer');
  const toastEl = h('div', 'app-toast');

  const gemsEl = h('b', '', '0');
  const dustEl = h('b', '', '0');
  const lvlEl = h('div', 'lvl-badge', '1');
  const xpFill = h('i', 'xp-fill');
  const nameEl = h('b', 'top-name', s.name);
  const gemChip = h('button', 'chip gem', [img(gemIcon()), gemsEl, h('span', 'chip-plus', '+')]);
  gemChip.addEventListener('click', () => go('loja'));
  const avatarImg = img(guardianPortrait(s.look));
  const top = h('header', 'app-top', [
    h('div', 'top-me', [h('div', 'avatar-frame', [avatarImg]), lvlEl, h('div', 'top-me-text', [nameEl, h('div', 'xp-bar', [xpFill])])]),
    h('div', 'top-money', [gemChip, h('div', 'chip dust', [img(dustIcon()), dustEl])]),
  ]);

  const tabs: Tab[] = ['loja', 'cartas', 'jogar', 'missoes', 'perfil'];
  const TAB_LABEL: Record<Tab, string> = { loja: 'Loja', cartas: 'Cartas', jogar: 'Jogar', missoes: 'Missões', perfil: 'Perfil' };
  const tabBtns = tabs.map((t) => {
    const b = h('button', `tab tab-${t}`, [img(tabIcon(t)), h('span', '', TAB_LABEL[t]), h('i', 'tab-dot')]);
    b.addEventListener('click', () => go(t));
    return b;
  });
  const tabBar = h('nav', 'app-tabs', tabBtns);

  const screen = h('div', `screen app ${NATAL ? 'natal' : ''}`, [h('div', 'app-sky'), top, page, tabBar, modalLayer, toastEl]);
  root.replaceChildren(screen);

  function syncTop(): void {
    gemsEl.textContent = String(s.gems);
    dustEl.textContent = String(s.dust);
    lvlEl.textContent = String(s.level);
    nameEl.textContent = s.name;
    avatarImg.src = guardianPortrait(s.look);
    xpFill.style.width = `${(s.xp / xpToNext(s.level)) * 100}%`;
    // bolinhas de aviso nas abas
    const missionsReady = todaysMissions().some((m) => s.daily[m.stat] >= m.goal && !s.daily.claimed.includes(m.id));
    tabBtns[3].classList.toggle('alert', missionsReady || bomDiaAvailable(s));
    tabBtns[0].classList.toggle('alert', todaysOffers().some((o) => !s.daily.claimed.includes(o.id)));
    tabBtns[2].classList.toggle('alert', s.pillows.some((p) => p && p.readyAt !== null && p.readyAt <= Date.now()));
  }

  let toastT = 0;
  function toast(msg: string): void {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = window.setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  let current: Tab = tab;
  let renderPage: () => void = () => {};
  function go(t: Tab): void {
    if (t !== 'jogar') {
      island?.destroy();
      island = null;
    }
    current = t;
    tabBtns.forEach((b, i) => b.classList.toggle('on', tabs[i] === t));
    page.scrollTop = 0;
    page.className = `app-page page-${t}`;
    renderPage = { jogar: homePage, loja: shopPage, cartas: cardsPage, missoes: missionsPage, perfil: profilePage }[t];
    renderPage();
    syncTop();
  }

  const timer = window.setInterval(() => {
    if (current === 'jogar') {
      updatePillowTimers();
      refreshIsland();
    }
    if (current === 'missoes') updateResetTimer();
    syncTop();
  }, 1000);
  cleanupTimer = () => {
    clearInterval(timer);
    island?.destroy();
    island = null;
  };

  // ---------------- janelas (modais) ----------------
  function modal(title: string, body: Node[], cls = '', onClose?: () => void): () => void {
    const back = h('div', 'modal-back');
    const panel = h('div', `modal pp ${cls}`, [h('div', 'ribbon', title), ...body]);
    const wrap = h('div', 'modal-wrap', [back, panel]);
    modalLayer.appendChild(wrap);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      onClose?.();
      wrap.classList.add('closing');
      setTimeout(() => wrap.remove(), 180);
    };
    back.addEventListener('click', close);
    return close;
  }

  function confirmBox(title: string, text: string, okLabel: string, onOk: () => void): void {
    const ok = h('button', 'btn primary', okLabel);
    const no = h('button', 'btn', 'Cancelar');
    const close = modal(title, [h('p', 'modal-text', text), h('div', 'row', [no, ok])]);
    no.addEventListener('click', close);
    ok.addEventListener('click', () => {
      close();
      onOk();
    });
  }

  /** abre um travesseiro: chacoalha, estoura e revela o que veio dentro */
  function openPillow(kind: PillowKind, reward: Reward = rollPillow(kind, s.trophies)): void {
    const wasShiny = new Set(Object.keys(s.cards).filter((id) => s.cards[id].shiny));
    applyReward(s, reward);
    save();
    syncTop();
    const big = img(pillowIcon(kind), 'pillow-big');
    const stage = h('div', 'open-stage', [big, h('p', 'open-hint', 'Toque para abrir')]);
    const close = modal(PILLOWS[kind].name, [stage], 'open-modal');
    let opened = false;
    const shakeT = window.setInterval(() => sfx('pillowShake', 0.3), 500);
    stage.addEventListener('click', () => {
      if (opened) return;
      opened = true;
      window.clearInterval(shakeT);
      sfx('pillowBurst');
      big.classList.add('burst');
      setTimeout(() => {
        const items: HTMLElement[] = [];
        if (reward.dust) items.push(h('div', 'loot money', [img(dustIcon()), h('b', '', `+${reward.dust}`), h('small', '', 'Poeira')]));
        if (reward.gems) items.push(h('div', 'loot money', [img(gemIcon()), h('b', '', `+${reward.gems}`), h('small', '', 'Gemas')]));
        let gotShiny = false;
        for (const c of reward.cards) {
          const first = c.shiny && !wasShiny.has(c.id);
          if (first) gotShiny = true;
          items.push(h('div', `loot card ${first ? 'shiny' : ''}`, [pixelMini(CARDS[c.id], s.cards[c.id].level, !!c.shiny), h('b', 'loot-n', `×${c.copies}`), first ? h('span', 'loot-shiny', 'BRILHANTE!') : h('i')]));
        }
        if (gotShiny) {
          setTimeout(() => {
            const stop = confetti(modalLayer, 90);
            sfx('levelup');
            setTimeout(stop, 5000);
          }, 400);
        }
        items.forEach((it, i) => (it.style.animationDelay = `${i * 0.12}s`));
        const ok = h('button', 'btn primary', 'Pegar');
        ok.addEventListener('click', () => {
          close();
          if (current === 'jogar') refreshHome();
          else renderPage();
        });
        stage.replaceChildren(h('div', 'loot-grid', items), ok);
      }, 650);
    });
  }

  function showBomDia(onClose?: () => void): void {
    const dayIdx = s.bomDia.streak % 7;
    const can = bomDiaAvailable(s);
    const cells = BOM_DIA.map((d, i) => {
      const done = i < dayIdx || (!can && i === (dayIdx + 6) % 7 && s.bomDia.streak > 0 && i < dayIdx + 1);
      const icon = 'pillow' in d.reward ? pillowIcon(d.reward.pillow) : d.reward.gems ? gemIcon() : dustIcon();
      return h('div', `bd-day ${i === dayIdx && can ? 'now' : ''} ${done ? 'done' : ''} ${i === 6 ? 'big' : ''}`, [
        h('small', '', `Dia ${i + 1}`),
        img(icon),
        h('b', '', d.label),
        done ? img(checkIcon(), 'bd-check') : h('i'),
      ]);
    });
    const btn = h('button', `btn primary ${can ? '' : 'disabled'}`, can ? 'Pegar' : 'Volte amanhã');
    const close = modal('Travesseiro do Bom Dia', [h('div', 'bd-grid', cells), btn], '', onClose);
    btn.addEventListener('click', () => {
      if (!can) return close();
      const d = BOM_DIA[dayIdx];
      s.bomDia = { last: today(), streak: s.bomDia.streak + 1 };
      save();
      close();
      if ('pillow' in d.reward) openPillow(d.reward.pillow);
      else {
        applyReward(s, d.reward);
        save();
        toast(`Bom dia! ${d.label}`);
        if (current === 'jogar') refreshHome();
        else renderPage();
      }
      syncTop();
    });
  }

  // ---------------- INÍCIO: a Ilha do Guardião ----------------
  let pillowEls: HTMLElement[] = [];
  let bedRefresh: (() => void) | null = null;
  let lastIslandKey = '';

  const unlocked = (c: (typeof ALL_CARDS)[number]) => cardUnlocked(c, s.trophies, ARENAS);
  const missionsReady = () => todaysMissions().some((m) => s.daily[m.stat] >= m.goal && !s.daily.claimed.includes(m.id));

  function islandState() {
    const labels: Partial<Record<PlaceId, IslandLabel>> = {};
    const ready = s.pillows.some((p) => p && p.readyAt !== null && p.readyAt <= Date.now());
    const opening = s.pillows.find((p) => p && p.readyAt !== null && p.readyAt > Date.now());
    const count = s.pillows.filter(Boolean).length;
    labels.casa = {
      text: 'Casa',
      sub: ready ? 'Travesseiro pronto!' : opening ? `abrindo · ${fmtTime(opening.readyAt! - Date.now())}` : count ? `${count} travesseiro${count > 1 ? 's' : ''}` : 'Travesseiros',
      alert: ready || (count > 0 && !anyUnlocking(s)),
    };
    if (bomDiaAvailable(s)) labels.correio = { text: 'Bom Dia!', alert: true };
    labels.cartas = { text: 'Cartas' };
    labels.missoes = { text: 'Missões', alert: missionsReady() };
    labels.loja = { text: 'Loja', alert: todaysOffers().some((o) => !s.daily.claimed.includes(o.id)) };
    for (const ar of ARENAS) {
      const locked = s.trophies < ar.trophies;
      labels[`arena-${ar.id}` as PlaceId] = { text: ar.name, sub: locked ? `${ar.trophies} troféus` : `Arena ${ar.id}`, dim: locked };
    }
    const now = Date.now();
    const expDone = s.expeditions.filter((e) => e && e.endsAt <= now).length;
    const expOut = s.expeditions.filter((e) => e && e.endsAt > now).length;
    labels.expedicao = { text: 'Expedições', sub: expDone ? `${expDone} voltou!` : expOut ? `${expOut} viajando` : undefined, alert: expDone > 0 || expOut + expDone < 3 };
    const bossToday = s.boss.date === today() && s.boss.claimed;
    labels.chefao = { text: 'Rei Pesadelo', sub: bossToday ? 'volte amanhã' : 'Chefão', alert: !bossToday };
    if (NATAL) {
      const gift = s.natalGift !== today();
      labels.arvore = { text: 'Árvore de Natal', sub: gift ? 'presente!' : 'Feliz Natal', alert: gift };
    }
    return {
      labels,
      mailFlag: bomDiaAvailable(s),
      boardAlert: missionsReady(),
      lockedArenas: ARENAS.filter((ar) => s.trophies < ar.trophies).map((ar) => ar.id),
    };
  }

  function refreshIsland(): void {
    if (!island) return;
    const st = islandState();
    const key = JSON.stringify(st);
    if (key === lastIslandKey) return;
    lastIslandKey = key;
    island.update(st);
  }

  function refreshHome(): void {
    bedRefresh?.();
    refreshIsland();
    syncTop();
  }

  function enterPlace(id: PlaceId): void {
    const back = () => island?.comeBack();
    if (id === 'casa') showBed(back);
    else if (id === 'correio') showBomDia(back);
    else if (id === 'loja' || id === 'missoes' || id === 'cartas') go(id);
    else if (id === 'expedicao') showExpeditions(back);
    else if (id === 'chefao') showBossIntro(back);
    else if (id === 'arvore') natalGift(back);
    else if (id.startsWith('arena-')) {
      const n = Number(id.split('-')[1]);
      currentArena = n;
      const problem = deckProblem(s);
      if (problem) {
        toast(problem);
        go('cartas');
        return;
      }
      cleanupTimer?.();
      nav.play(n);
    } else back();
  }

  function showBed(onClose?: () => void): void {
    const body = h('div', 'bed-wrap');
    bedRefresh = () => {
      pillowEls = s.pillows.map((p, i) => pillowSlot(p, i));
      body.replaceChildren(h('div', 'bed', [h('div', 'pillow-row', pillowEls)]));
      updatePillowTimers();
    };
    bedRefresh();
    modal('Travesseiros', [body], 'bed-modal', () => {
      bedRefresh = null;
      onClose?.();
    });
  }

  function homePage(): void {
    island?.destroy();
    const st = islandState();
    lastIslandKey = JSON.stringify(st);
    island = new IslandView({ ...st, look: s.look, intro: !introDone, spawn: spawnNext, onEnter: enterPlace, onGuardian: () => go('perfil') });
    introDone = true;
    spawnNext = undefined;

    // trilha de troféus (topo)
    const arena = ARENAS.find((a) => a.id === currentArena) ?? ARENAS[0];
    const next = ARENAS.find((a) => a.trophies > s.trophies);
    const prevT = [...ARENAS].reverse().find((a) => a.trophies <= s.trophies)?.trophies ?? 0;
    const to = next?.trophies ?? prevT + 500;
    const pct = Math.max(0, Math.min(1, (s.trophies - prevT) / Math.max(1, to - prevT)));
    const road = h('div', 'road well isle-road', [
      img(trophyIcon()),
      h('b', 'road-n', String(s.trophies)),
      h('div', 'road-bar', [h('i', 'road-fill')]),
      h('small', '', next ? `${next.name}: ${next.trophies}` : 'Arena máxima'),
    ]);
    (road.querySelector('.road-fill') as HTMLElement).style.width = `${pct * 100}%`;

    // JOGAR (embaixo), com troca de arena
    const ai = ARENAS.indexOf(arena);
    const prev = h('button', 'arena-arrow left', '‹');
    const nxt = h('button', 'arena-arrow right', '›');
    prev.disabled = ai === 0;
    nxt.disabled = ai === ARENAS.length - 1;
    prev.addEventListener('click', () => {
      currentArena = ARENAS[Math.max(0, ai - 1)].id;
      homePage();
    });
    nxt.addEventListener('click', () => {
      currentArena = ARENAS[Math.min(ARENAS.length - 1, ai + 1)].id;
      homePage();
    });
    const play = h('button', 'play-btn', [img(tabIcon('jogar'), 'play-ico'), h('div', 'play-txt', [h('b', '', 'JOGAR'), h('small', '', arena.name)])]);
    play.addEventListener('click', () => {
      const problem = deckProblem(s);
      if (problem) {
        toast(problem);
        go('cartas');
        return;
      }
      island?.enterNow(`arena-${arena.id}` as PlaceId);
    });
    const firstVisit = !hintShown;
    hintShown = true;
    const night = tonight();
    const nightChip = h('button', 'night-chip well', [h('i', 'night-moon'), h('b', '', night.name)]);
    nightChip.addEventListener('click', () => toast(night.desc));
    page.replaceChildren(h('section', 'home-isle', [island.el, road, nightChip, h('div', 'isle-bottom', [prev, play, nxt]), firstVisit ? h('div', 'isle-hint', 'Toque no chão para andar') : h('i')]));
  }

  function pillowSlot(p: SaveData['pillows'][number], i: number): HTMLElement {
    if (!p) return h('div', 'pillow-slot empty', [img(pillowIcon('fronha'), 'ghost'), h('small', '', 'Vazio'), h('i', '', 'Vença p/ ganhar')]);
    const def = PILLOWS[p.kind];
    const el = h('button', `pillow-slot k-${p.kind}`, [img(pillowIcon(p.kind), 'pillow-img'), h('small', 'p-name', def.name.replace('Travesseiro ', '')), h("b", "p-time", `${pillowHours(p.kind)}h`)]);
    el.addEventListener('click', () => {
      const slot = s.pillows[i]!;
      if (slot.readyAt === null) {
        if (anyUnlocking(s)) {
          const gems = gemsToOpen(pillowHours(p.kind) * 3600000);
          confirmBox(def.name, `Já tem um travesseiro abrindo. Abrir este agora por ${gems} gemas?`, `Abrir (${gems} 💎)`, () => openNowFor(i, gems));
          return;
        }
        slot.readyAt = Date.now() + pillowHours(slot.kind) * 3600000;
        save();
        toast(`Dormindo em cima do ${def.name}...`);
        refreshHome();
      } else if (slot.readyAt > Date.now()) {
        const gems = gemsToOpen(slot.readyAt - Date.now());
        confirmBox(def.name, `Faltam ${fmtTime(slot.readyAt - Date.now())}. Abrir agora?`, `Abrir (${gems} 💎)`, () => openNowFor(i, gems));
      } else {
        s.pillows[i] = null;
        save();
        openPillow(slot.kind);
        refreshHome();
      }
    });
    return el;
  }

  function openNowFor(i: number, gems: number): void {
    const slot = s.pillows[i];
    if (!slot) return;
    if (s.gems < gems) {
      toast('Gemas insuficientes');
      return;
    }
    s.gems -= gems;
    s.pillows[i] = null;
    save();
    openPillow(slot.kind);
    refreshHome();
  }

  function updatePillowTimers(): void {
    s.pillows.forEach((p, i) => {
      const el = pillowEls[i];
      if (!p || !el) return;
      const t = el.querySelector('.p-time') as HTMLElement | null;
      if (!t) return;
      if (p.readyAt === null) {
        t.textContent = anyUnlocking(s) ? `${pillowHours(p.kind)}h` : "Dormir";
        el.classList.toggle('can-start', !anyUnlocking(s));
      } else if (p.readyAt > Date.now()) {
        t.textContent = fmtTime(p.readyAt - Date.now());
        el.classList.add('unlocking');
      } else {
        t.textContent = 'ABRIR!';
        el.classList.add('ready');
        el.classList.remove('unlocking');
      }
    });
  }

  // ---------------- LOJA ----------------
  function shopPage(): void {
    const offers = todaysOffers().map((o) => {
      const card = CARDS[o.cardId];
      const bought = s.daily.claimed.includes(o.id);
      const btn = h('button', `price ${bought ? 'sold' : ''}`, bought ? [h('span', '', 'Comprado')] : [img(gemIcon()), h('b', '', String(o.gems))]);
      btn.addEventListener('click', () => {
        if (bought) return;
        if (s.gems < o.gems) return toast('Gemas insuficientes');
        s.gems -= o.gems;
        s.cards[o.cardId].copies += o.copies;
        s.daily.claimed.push(o.id);
        save();
        toast(`+${o.copies} ${card.name}`);
        shopPage();
        syncTop();
      });
      return h('div', 'offer pp', [h('div', 'offer-card', [pixelMini(card), h('b', 'loot-n', `×${o.copies}`)]), btn]);
    });

    const pillows = (Object.keys(PILLOW_PRICES) as PillowKind[]).map((k) => {
      const price = PILLOW_PRICES[k]!;
      const btn = h('button', 'price', [img(gemIcon()), h('b', '', String(price))]);
      btn.addEventListener('click', () => {
        if (s.gems < price) return toast('Gemas insuficientes');
        confirmBox(PILLOWS[k].name, `Comprar e abrir agora por ${price} gemas?`, 'Comprar', () => {
          s.gems -= price;
          save();
          openPillow(k);
        });
      });
      return h('div', `shop-pillow pp k-${k}`, [img(pillowIcon(k), 'pillow-img'), h('small', '', PILLOWS[k].name.replace('Travesseiro ', '')), btn]);
    });

    const dust = DUST_PACKS.map((d) => {
      const btn = h('button', 'price', [img(gemIcon()), h('b', '', String(d.gems))]);
      btn.addEventListener('click', () => {
        if (s.gems < d.gems) return toast('Gemas insuficientes');
        s.gems -= d.gems;
        s.dust += d.dust;
        save();
        toast(`+${d.dust} Poeira de Sonho`);
        syncTop();
      });
      return h('div', 'pack pp', [img(dustIcon(), 'pack-img'), h('b', '', `${d.dust}`), h('small', '', 'Poeira'), btn]);
    });

    const gems = GEM_PACKS.map((g, i) => {
      const btn = h('button', 'price real', [h('b', '', g.price)]);
      btn.addEventListener('click', () =>
        confirmBox('Compra simulada', `Pagamentos reais chegam na versão 1.0. Nesta versão de teste, você recebe ${g.gems} gemas de graça.`, 'Receber', () => {
          s.gems += g.gems;
          save();
          syncTop();
          toast(`+${g.gems} gemas`);
        }),
      );
      const icons = h('div', 'gem-pile', Array.from({ length: Math.min(4, i + 1) }, () => img(gemIcon())));
      return h('div', `pack gems pp ${i === 0 ? 'first' : ''}`, [i === 0 ? h('span', 'badge', '2× na 1ª') : h('i'), icons, h('b', '', String(g.gems)), h('small', '', 'Gemas'), btn]);
    });

    page.replaceChildren(
      h('section', 'shop', [
        h('div', 'section-title', [h('span', '', 'Ofertas do dia')]),
        h('div', 'offer-row', offers),
        h('div', 'section-title', [h('span', '', 'Travesseiros')]),
        h('div', 'shop-pillows', pillows),
        h('div', 'section-title', [h('span', '', 'Poeira de Sonho')]),
        h('div', 'pack-row', dust),
        h('div', 'section-title', [h('span', '', 'Gemas')]),
        h('div', 'pack-row gems-row', gems),
      ]),
    );
  }

  // ---------------- CARTAS: decks e coleção ----------------
  let cardsSub: 'decks' | 'colecao' = 'decks';
  let deckLayer: Layer = 'sonho';
  let picking: string | null = null;
  let inspecting: string | null = null;

  function cardsPage(): void {
    const subDecks = h('button', `sub ${cardsSub === 'decks' ? 'on' : ''}`, 'Decks');
    const subCol = h('button', `sub ${cardsSub === 'colecao' ? 'on' : ''}`, 'Coleção');
    subDecks.addEventListener('click', () => {
      cardsSub = 'decks';
      cardsPage();
    });
    subCol.addEventListener('click', () => {
      cardsSub = 'colecao';
      cardsPage();
    });
    const head = h('div', 'subtabs', [subDecks, subCol]);
    page.replaceChildren(h('section', 'cards', [head, cardsSub === 'decks' ? decksView() : collectionView()]));
  }

  function levelBadge(id: string): HTMLElement {
    return h('i', 'lv', `Nv ${s.cards[id].level}`);
  }

  function decksView(): HTMLElement {
    const deck = s.decks[deckLayer];
    const other: Layer = deckLayer === 'sonho' ? 'pesadelo' : 'sonho';
    const lb = (l: Layer) => {
      const b = h('button', `layer-btn ${l} ${deckLayer === l ? 'on' : ''}`, `Deck do ${LAYER_NAME[l]}`);
      b.addEventListener('click', () => {
        deckLayer = l;
        picking = null;
        inspecting = null;
        cardsPage();
      });
      return b;
    };
    const slots = deck.map((id, i) => {
      const el = h('button', `deck-slot ${picking ? 'pick' : ''}`, [pixelMini(CARDS[id], s.cards[id].level, !!s.cards[id].shiny), levelBadge(id)]);
      el.addEventListener('click', () => {
        if (!picking) {
          inspecting = inspecting === id ? null : id;
          cardsPage();
          return;
        }
        deck[i] = picking;
        picking = null;
        save();
        cardsPage();
      });
      return el;
    });
    const avg = deck.reduce((a, id) => a + CARDS[id].cost, 0) / deck.length;
    const problem = deckProblem(s);

    const pool = ALL_CARDS.filter((c) => (c.layer === deckLayer || c.layer === 'lucida') && unlocked(c)).map((c) => {
      const inThis = deck.includes(c.id);
      const inOther = s.decks[other].includes(c.id);
      const el = h('button', `pool-card ${inThis ? 'in' : ''} ${picking === c.id ? 'picked' : ''}`, [
        pixelMini(c, s.cards[c.id].level, !!s.cards[c.id].shiny),
        levelBadge(c.id),
        inThis ? h('span', 'pool-tag', 'No deck') : inOther ? h('span', 'pool-tag other', `No ${LAYER_NAME[other]}`) : h('i'),
      ]);
      el.addEventListener('click', () => {
        if (inThis) return toast('Já está neste deck');
        if (inOther) return toast(`${c.name} está no deck do ${LAYER_NAME[other]}. Tire de lá primeiro.`);
        picking = picking === c.id ? null : c.id;
        inspecting = picking;
        cardsPage();
      });
      return el;
    });

    return h('div', 'decks', [
      h('div', 'layer-switch', [lb('sonho'), lb('pesadelo')]),
      h('div', `deck-board pp ${deckLayer}`, [
        h('div', 'deck-info', [h('span', '', `Custo médio ${avg.toFixed(1)}`), problem ? h('span', 'warn', problem) : h('span', 'ok', 'Deck pronto')]),
        h('div', 'deck-grid', slots),
      ]),
      inspecting
        ? h('div', 'pp deck-info-card', [cardInfo(CARDS[inspecting], deckLayer, s.cards[inspecting].level)])
        : h('i'),
      picking ? h('p', 'hint pick', `Escolha o lugar no deck`) : h('i'),
      h('div', 'pool-grid', pool),
    ]);
  }

  function collectionView(): HTMLElement {
    const grid = h(
      'div',
      'col-grid2',
      ALL_CARDS.map((c, i) => {
        const p = s.cards[c.id];
        const cost = upgradeCost(p.level);
        const pct = cost ? Math.min(1, p.copies / cost.copies) : 1;
        const can = cost && p.copies >= cost.copies && s.dust >= cost.dust;
        const bar = h('div', `copies ${can ? 'can' : ''}`, [h('i', 'copies-fill'), h('span', '', cost ? `${p.copies}/${cost.copies}` : 'MÁX')]);
        (bar.querySelector('.copies-fill') as HTMLElement).style.width = `${pct * 100}%`;
        const lockedTo = !unlocked(c) ? ARENAS.find((a) => a.id === c.unlock) : undefined;
        const el = h('button', `col-item ${lockedTo ? 'locked' : ''}`, [
          pixelCard(c, { number: i + 1, total: ALL_CARDS.length, level: p.level, shiny: !!p.shiny }),
          lockedTo ? h('div', 'col-lock', [img(lockIcon()), h('b', '', `Arena ${lockedTo.id}`)]) : levelBadge(c.id),
          lockedTo ? h('div', 'copies') : bar,
        ]);
        if (c.event) el.appendChild(h('span', 'col-event', 'Natal'));
        el.addEventListener('click', () => (lockedTo ? toast(`Libera na arena ${lockedTo.id}: ${lockedTo.name}`) : cardViewer(i)));
        return el;
      }),
    );
    const shinyN = ALL_CARDS.filter((c) => s.cards[c.id].shiny).length;
    const head = h('div', 'col-head', [h('span', 'shiny-count', [h('i', 'shiny-star'), h('b', '', `${shinyN}/${ALL_CARDS.length}`), h('small', '', 'Brilhantes')])]);
    return h('div', 'collection2', [head, grid]);
  }

  function cardViewer(i: number): void {
    const c = ALL_CARDS[i];
    const p = s.cards[c.id];
    const cost = upgradeCost(p.level);
    const big = pixelCard(c, { number: i + 1, total: ALL_CARDS.length, interactive: true, level: p.level, shiny: !!p.shiny });
    big.classList.add('big');
    const tier = tierOf(p.level);
    // trilha dos 5 visuais (só ícones: o atual aceso, os próximos apagados)
    const track = h(
      'div',
      'tier-track',
      TIER_NAME.map((name, t) => h('div', `tier-step ${t < tier ? 'past' : t === tier ? 'now' : ''}`, [h('i', `tier-gem t${t}`), h('small', '', t === tier ? name : String([1, 3, 4, 5, 6][t]))])),
    );
    const enoughCopies = !!cost && p.copies >= cost.copies;
    const enoughDust = !!cost && s.dust >= cost.dust;
    const bar = h('div', 'upg-bar', [h('i', ''), h('span', '', cost ? `${p.copies}/${cost.copies}` : 'Máximo')]);
    (bar.firstChild as HTMLElement).style.width = `${cost ? Math.min(100, (p.copies / cost.copies) * 100) : 100}%`;
    const up = h(
      'button',
      `btn primary upg-btn ${enoughCopies && enoughDust ? 'ready' : 'disabled'}`,
      !cost ? [h('span', '', 'Nível máximo')] : !enoughCopies ? [h('span', '', 'Faltam cópias')] : [h('span', '', 'Melhorar'), h('em', '', [img(dustIcon()), h('b', '', String(cost.dust))])],
    );
    const close = modal(c.name, [h('div', 'viewer-card', [big]), h('div', 'upg', [h('div', 'upg-row', [h('b', 'upg-lv', `Nv ${p.level}`), bar]), track]), up], 'card-modal');
    up.addEventListener('click', () => {
      if (!cost || !enoughCopies) return;
      if (!enoughDust) return toast('Poeira de Sonho insuficiente');
      p.copies -= cost.copies;
      s.dust -= cost.dust;
      const from = p.level;
      p.level++;
      save();
      syncTop();
      close();
      upgradeCeremony(modalLayer, { ...c, shiny: !!p.shiny }, from, p.level, () => cardsPage());
    });
  }

  // ---------------- MISSÕES ----------------
  let resetEl: HTMLElement | null = null;
  function missionsPage(): void {
    const list = todaysMissions().map((m) => {
      const val = Math.min(m.goal, s.daily[m.stat]);
      const done = val >= m.goal;
      const claimed = s.daily.claimed.includes(m.id);
      const rew = h('div', 'm-reward', m.reward.gems ? [img(gemIcon()), h('b', '', String(m.reward.gems))] : [img(dustIcon()), h('b', '', String(m.reward.dust))]);
      const btn = h('button', `btn small ${done && !claimed ? 'primary' : 'disabled'}`, claimed ? 'Feito' : done ? 'Pegar' : `${val}/${m.goal}`);
      btn.addEventListener('click', () => {
        if (!done || claimed) return;
        s.daily.claimed.push(m.id);
        s.gems += m.reward.gems ?? 0;
        s.dust += m.reward.dust ?? 0;
        save();
        syncTop();
        toast('Recompensa coletada!');
        sfx('coin');
        missionsPage();
      });
      const bar = h('div', 'm-bar', [h('i', '')]);
      (bar.firstChild as HTMLElement).style.width = `${(val / m.goal) * 100}%`;
      return h('div', `mission pp ${claimed ? 'claimed' : done ? 'done' : ''}`, [h('div', 'm-text', [h('b', '', m.text), bar]), rew, btn]);
    });
    resetEl = h('small', 'reset', '');
    const bdBtn = h('button', `bomdia-card pp ${bomDiaAvailable(s) ? 'ready' : ''}`, [
      img(pillowIcon('estrelado'), 'pillow-img'),
      h('div', '', [h('b', '', 'Travesseiro do Bom Dia'), h('small', '', bomDiaAvailable(s) ? 'Disponível agora!' : `Sequência: ${s.bomDia.streak} dia(s)`)]),
    ]);
    bdBtn.addEventListener('click', () => showBomDia());
    page.replaceChildren(h('section', 'missions', [bdBtn, h('div', 'section-title', [h('span', '', 'Missões de hoje')]), ...list, resetEl]));
    updateResetTimer();
  }

  function updateResetTimer(): void {
    if (!resetEl) return;
    const now = new Date();
    const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    resetEl.textContent = `Novas missões em ${fmtTime(mid - now.getTime())}`;
  }

  // ---------------- PERFIL ----------------
  function profilePage(): void {
    const games = s.wins + s.losses + s.draws;
    const rate = games ? Math.round((s.wins / games) * 100) : 0;
    const levels = Object.values(s.cards).reduce((a, c) => a + c.level, 0);
    const stat = (label: string, value: string, icon?: string) => h('div', 'stat pp', [icon ? img(icon) : h('i'), h('b', '', value), h('small', '', label)]);
    const rename = h('button', 'btn small', 'Mudar nome');
    rename.addEventListener('click', () => {
      const n = window.prompt('Seu nome de Guardião:', s.name);
      if (n && n.trim()) {
        s.name = n.trim().slice(0, 16);
        save();
        syncTop();
        profilePage();
      }
    });
    const tutBtn = h('button', 'btn small', 'Tutorial');
    tutBtn.addEventListener('click', () => {
      cleanupTimer?.();
      nav.tutorial();
    });
    const wardrobe = h('button', 'btn small primary', 'Guarda-roupa');
    wardrobe.addEventListener('click', showWardrobe);
    const ap = getPrefs();
    const musicBtn = h('button', `btn small ${ap.music ? '' : 'disabled'}`, ap.music ? 'Música: sim' : 'Música: não');
    const sfxBtn = h('button', `btn small ${ap.sfx ? '' : 'disabled'}`, ap.sfx ? 'Efeitos: sim' : 'Efeitos: não');
    musicBtn.addEventListener('click', () => {
      setPrefs({ music: !getPrefs().music });
      profilePage();
    });
    sfxBtn.addEventListener('click', () => {
      setPrefs({ sfx: !getPrefs().sfx });
      profilePage();
    });
    const reset = h('button', 'btn danger small', 'Recomeçar progresso');
    reset.addEventListener('click', () =>
      confirmBox('Recomeçar?', 'Isso apaga troféus, cartas, gemas e travesseiros deste aparelho.', 'Apagar tudo', () => {
        resetSave();
        showApp(root, nav, 'jogar');
      }),
    );
    page.replaceChildren(
      h('section', 'profile', [
        h('div', 'prof-head pp', [
          h('div', 'avatar-frame big', [img(guardianPortrait(s.look))]),
          h('div', '', [h('b', 'prof-name', s.name), h('small', '', `Guardião nível ${s.level}${s.team ? ` · Time ${s.team === 'sonho' ? 'Sonho' : 'Pesadelo'}` : ''}`), h('div', 'prof-btns', [rename, wardrobe, tutBtn])]),
        ]),
        h('div', 'stat-grid', [
          stat('Troféus', String(s.trophies), trophyIcon()),
          stat('Recorde', String(s.bestTrophies), trophyIcon()),
          stat('Vitórias', String(s.wins), starIcon()),
          stat('Derrotas', String(s.losses)),
          stat('Aproveitamento', `${rate}%`),
          stat('Níveis de cartas', String(levels)),
        ]),
        h('div', 'row', [musicBtn, sfxBtn]),
        h('div', 'row', [reset]),
      ]),
    );
  }

  function showWardrobe(): void {
    const look = { ...s.look };
    const preview = guardianPreview(() => look, 6);
    const ok = h('button', 'btn primary', 'Salvar');
    const close = modal('Guarda-roupa', [h('div', 'onb-stage small', [preview.el]), lookEditor(look, () => {}), ok], 'wardrobe-modal', preview.stop);
    ok.addEventListener('click', () => {
      s.look = look;
      save();
      syncTop();
      close();
      toast('Visual novo!');
      if (current === 'perfil') profilePage();
    });
  }

  // ---------------- prêmio genérico (expedição, chefão) ----------------
  function showReward(title: string, reward: Reward, onDone?: () => void): void {
    const wasShiny = new Set(Object.keys(s.cards).filter((id) => s.cards[id].shiny));
    applyReward(s, reward);
    save();
    syncTop();
    const items: HTMLElement[] = [];
    if (reward.dust) items.push(h('div', 'loot money', [img(dustIcon()), h('b', '', `+${reward.dust}`), h('small', '', 'Poeira')]));
    if (reward.gems) items.push(h('div', 'loot money', [img(gemIcon()), h('b', '', `+${reward.gems}`), h('small', '', 'Gemas')]));
    let gotShiny = false;
    for (const c of reward.cards) {
      const first = c.shiny && !wasShiny.has(c.id);
      if (first) gotShiny = true;
      items.push(h('div', `loot card ${first ? 'shiny' : ''}`, [pixelMini(CARDS[c.id], s.cards[c.id].level, !!s.cards[c.id].shiny), h('b', 'loot-n', `×${c.copies}`), first ? h('span', 'loot-shiny', 'BRILHANTE!') : h('i')]));
    }
    items.forEach((it, i) => (it.style.animationDelay = `${i * 0.12}s`));
    const ok = h('button', 'btn primary', 'Pegar');
    const close = modal(title, [h('div', 'loot-grid', items), ok], '', onDone);
    sfx('pillowBurst');
    if (gotShiny)
      setTimeout(() => {
        const stop = confetti(modalLayer, 90);
        sfx('levelup');
        setTimeout(stop, 5000);
      }, 400);
    ok.addEventListener('click', () => {
      close();
      refreshHome();
    });
  }

  // ---------------- presente de Natal (um por dia na árvore) ----------------
  function natalGift(onClose?: () => void): void {
    if (s.natalGift === today()) {
      toast('Feliz Natal! Volte amanhã para outro presente');
      onClose?.();
      return;
    }
    s.natalGift = today();
    const ids = ['rena', 'bonecoNeve', 'presente'];
    const id = ids[Math.floor(Math.random() * ids.length)];
    showReward('Presente de Natal', { dust: 80, gems: 3, cards: [{ id, copies: 2, shiny: !s.cards[id]?.shiny && Math.random() < 0.05 }] }, onClose);
  }

  // ---------------- Expedições ----------------
  function showExpeditions(onClose?: () => void): void {
    const body = h('div', 'exp-list');
    const draw = () => {
      const now = Date.now();
      body.replaceChildren(
        ...s.expeditions.map((e, i) => {
          if (!e) {
            const b = h('button', 'exp-slot empty', [h('b', '', '+'), h('small', '', 'Enviar carta')]);
            b.addEventListener('click', () => pickExpedition(i, draw));
            return b;
          }
          const card = CARDS[e.cardId];
          const lv = s.cards[e.cardId].level;
          if (e.endsAt <= now) {
            const b = h('button', 'exp-slot done', [pixelMini(card, lv, !!s.cards[e.cardId].shiny), h('div', 'exp-info', [h('b', '', 'Voltou!'), h('span', 'btn small primary', 'Recolher')])]);
            b.addEventListener('click', () => {
              const rw = expeditionReward(s, e.cardId, e.hours);
              s.expeditions[i] = null;
              save();
              draw();
              showReward(`${card.name} voltou`, rw);
            });
            return b;
          }
          const pct = 1 - (e.endsAt - now) / (e.hours * 3600000);
          const bar = h('div', 'upg-bar', [h('i', 'fill'), h('span', '', fmtTime(e.endsAt - now))]);
          (bar.firstChild as HTMLElement).style.width = `${Math.max(2, pct * 100)}%`;
          return h('div', 'exp-slot', [pixelMini(card, lv, !!s.cards[e.cardId].shiny), h('div', 'exp-info', [h('b', '', `${e.hours}h de viagem`), bar])]);
        }),
      );
    };
    draw();
    const tick = window.setInterval(draw, 1000);
    modal('Expedições', [body], 'exp-modal', () => {
      window.clearInterval(tick);
      refreshIsland();
      onClose?.();
    });
  }

  function pickExpedition(slot: number, redraw: () => void): void {
    const busy = new Set(s.expeditions.filter(Boolean).map((e) => e!.cardId));
    let chosen: string | null = null;
    const times = h('div', 'exp-times');
    const grid = h(
      'div',
      'exp-pick',
      ALL_CARDS.filter((c) => !busy.has(c.id) && unlocked(c)).map((c) => {
        const b = h('button', 'exp-card', [pixelMini(c, s.cards[c.id].level, !!s.cards[c.id].shiny)]);
        b.addEventListener('click', () => {
          chosen = c.id;
          grid.querySelectorAll('.exp-card').forEach((x) => x.classList.toggle('on', x === b));
          times.classList.add('show');
        });
        return b;
      }),
    );
    const close = modal('Enviar em expedição', [grid, times], 'exp-modal');
    times.append(
      ...EXP_HOURS.map((hrs) => {
        const b = h('button', 'btn small', [h('b', '', `${hrs}h`), h('em', '', [img(dustIcon()), h('span', '', `~${hrs * 45}`)])]);
        b.addEventListener('click', () => {
          if (!chosen) return;
          s.expeditions[slot] = { cardId: chosen, endsAt: Date.now() + hrs * 3600000, hours: hrs };
          save();
          close();
          redraw();
          sfx('portal');
        });
        return b;
      }),
    );
  }

  // ---------------- Chefão ----------------
  function showBossIntro(onClose?: () => void): void {
    const claimed = s.boss.date === today() && s.boss.claimed;
    const boss = h('img', 'boss-art px-img');
    boss.src = unitFrame('reiPesadelo', 'enemy', 'idle', 0, false).toDataURL();
    const tiers = h(
      'div',
      'boss-tiers',
      BOSS_TIERS.map((t, i) => h('div', 'boss-tier', [h('b', '', i === 2 ? 'Derrotar' : `${t.dmg} de dano`), h('small', '', t.label)])),
    );
    const go2 = h('button', 'btn primary', claimed ? 'Jogar sem prêmio' : 'Enfrentar');
    const close = modal('Rei Pesadelo', [boss, tiers, claimed ? h('p', 'hint', 'Prêmio de hoje já pego') : h('i'), go2], 'boss-modal', onClose);
    go2.addEventListener('click', () => {
      close();
      cleanupTimer?.();
      nav.boss();
    });
  }

  function showBossResult(r: { damage: number; killed: boolean; rewards: string[] }): void {
    const n = h('b', 'boss-dmg', '0');
    const body = h('div', 'res', [h('small', 'hint', 'Dano no Rei Pesadelo'), n, r.rewards.length ? h('div', 'boss-got', r.rewards.map((x) => h('span', '', x))) : h('p', 'hint', r.killed ? '' : 'Sem prêmio desta vez')]);
    modal(r.killed ? 'Rei derrotado!' : 'Fim do combate', [body, h('button', 'btn primary', 'Continuar')], `result-modal ${r.killed ? 'player' : 'draw'}`);
    countUp(n, 0, r.damage, 1100);
    if (r.killed) {
      const stop = confetti(modalLayer, 80);
      setTimeout(stop, 5000);
      sfx('victory');
    } else sfx('round');
    (modalLayer.querySelector('.result-modal .btn.primary') as HTMLElement)?.addEventListener('click', () => (modalLayer.querySelector('.modal-back') as HTMLElement)?.click());
  }

  // ---------------- resultado da partida (por cima do início) ----------------
  function showResult(r: BattleResult, rw: MatchRewards): void {
    const win = r.winner === 'player';
    const title = win ? 'Vitória!' : r.winner === 'enemy' ? 'Derrota' : 'Empate';
    const scoreP = h('b', 'blue', '0');
    const scoreE = h('b', 'red', '0');
    const rounds = h(
      'div',
      'res-rounds',
      r.rounds.map((x) =>
        h('div', `res-round ${x.layer}`, [h('small', '', LAYER_NAME[x.layer]), h('span', 'blue', String(x.score.player)), h('i', '', '·'), h('span', 'red', String(x.score.enemy)), x.ko === 'player' ? h('em', '', 'Apagão') : h('i')]),
      ),
    );
    const trophyN = h('b', '', '0');
    const xpN = h('b', '', '0');
    const gains = h('div', 'gains', [
      h('div', 'gain', [img(trophyIcon()), trophyN]),
      h('div', 'gain', [img(starIcon()), xpN]),
      h('div', 'gain', [img(dustIcon()), h('b', '', `+${rw.dust}`)]),
      ...(rw.pillow ? [h('div', 'gain pillow', [img(pillowIcon(rw.pillow))])] : []),
    ]);
    const again = h('button', 'btn primary', 'Jogar de novo');
    const ok = h('button', 'btn', 'Continuar');
    const body = h('div', `res ${r.winner}`, [
      h('div', 'res-score', [scoreP, h('i', '', '×'), scoreE]),
      rounds,
      gains,
      rw.levelUp ? h('div', 'levelup', [h('small', '', 'Nível'), h('b', '', String(s.level))]) : h('i'),
      h('div', 'row', [ok, again]),
    ]);
    let stop = () => {};
    const close = modal(title, [body], `result-modal ${r.winner}`, () => stop());
    countUp(scoreP, 0, r.total.player, 900);
    countUp(scoreE, 0, r.total.enemy, 900);
    setTimeout(() => {
      countUp(trophyN, 0, rw.trophyDelta, 700, rw.trophyDelta > 0 ? '+' : '');
      countUp(xpN, 0, rw.xp, 700, '+');
    }, 500);
    sfx(win ? 'victory' : r.winner === 'enemy' ? 'defeat' : 'round');
    if (win) {
      stop = confetti(modalLayer, 70);
      setTimeout(() => burst(body.querySelector('.res-score') as HTMLElement, 26, 150), 900);
    }
    if (rw.levelUp)
      setTimeout(() => {
        burst(body.querySelector('.levelup') as HTMLElement, 20, 110);
        sfx('levelup');
      }, 1300);
    ok.addEventListener('click', close);
    again.addEventListener('click', () => {
      close();
      cleanupTimer?.();
      nav.play(r.arenaId);
    });
  }

  go(tab);
  if (bossAfter) showBossResult(bossAfter);
  else if (after) showResult(after.result, after.rewards);
  else if (bomDiaAvailable(s) && tab === 'jogar') setTimeout(() => showBomDia(), introDone ? 2600 : 600);
}
