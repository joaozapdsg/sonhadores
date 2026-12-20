import { LOOK_OPTIONS, guardianFrame, randomLook, type Facing, type Look, type LookKey } from '../pixel/guardian';
import { NATAL } from '../pixel/island';
import { dreamWorld, logoCanvas, nightmareWorld, sideWord, tearPoints } from '../pixel/brand';
import { lampSprite } from '../pixel/battleArt';
import { h } from './dom';

// Começo da jornada: título → entrar → criar o Guardião (nome + visual).

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

// ---------------- prévia animada do Guardião ----------------
export function guardianPreview(getLook: () => Look, scale = 7): { el: HTMLElement; stop: () => void } {
  const c = h('canvas', 'gp-canvas');
  c.width = 18;
  c.height = 24;
  c.style.width = `${18 * scale}px`;
  c.style.height = `${24 * scale}px`;
  const g = c.getContext('2d')!;
  const el = h('div', 'gp', [h('div', 'gp-glow'), c, h('div', 'gp-floor')]);
  // passeia: de frente, de lado, de costas, do outro lado, parado
  const seq: [Facing, boolean, number][] = [
    ['down', false, 1.8],
    ['side', false, 1.4],
    ['up', false, 1.0],
    ['side', true, 1.4],
    ['down', false, 1.6],
  ];
  let raf = 0;
  const t0 = performance.now();
  const total = seq.reduce((a, s) => a + s[2], 0);
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const t = ((now - t0) / 1000) % total;
    let acc = 0;
    let cur = seq[0];
    for (const s of seq) {
      if (t < acc + s[2]) {
        cur = s;
        break;
      }
      acc += s[2];
    }
    const idle = cur === seq[seq.length - 1];
    const f = idle ? -1 : Math.floor((now / 1000) * 8) % 4;
    g.clearRect(0, 0, 18, 24);
    g.drawImage(guardianFrame(getLook(), cur[0], f, cur[1]), 0, 0);
  };
  raf = requestAnimationFrame(loop);
  return { el, stop: () => cancelAnimationFrame(raf) };
}

// ---------------- editor de visual ----------------
const TABS: { id: string; label: string; colors?: LookKey; styles?: LookKey }[] = [
  { id: 'pele', label: 'Pele', colors: 'skin' },
  { id: 'cabelo', label: 'Cabelo', colors: 'hair', styles: 'hairStyle' },
  { id: 'touca', label: 'Touca', colors: 'cap', styles: 'tip' },
  { id: 'pijama', label: 'Pijama', colors: 'pj', styles: 'pattern' },
  { id: 'pantufas', label: 'Pantufas', colors: 'shoes' },
];

export function lookEditor(look: Look, onChange: () => void): HTMLElement {
  let tab = TABS[1];
  const tabRow = h('div', 'le-tabs');
  const body = h('div', 'le-body');
  const render = () => {
    tabRow.replaceChildren(
      ...TABS.map((t) => {
        const b = h('button', `le-tab ${t === tab ? 'on' : ''}`, t.label);
        b.addEventListener('click', () => {
          tab = t;
          render();
        });
        return b;
      }),
    );
    const rows: HTMLElement[] = [];
    if (tab.colors) {
      const key = tab.colors;
      const list = LOOK_OPTIONS[key as 'skin'] as number[];
      rows.push(
        h(
          'div',
          'le-swatches',
          list.map((col, i) => {
            const b = h('button', `le-sw ${look[key] === i ? 'on' : ''}`);
            b.style.setProperty('--c', hex(col));
            b.addEventListener('click', () => {
              look[key] = i;
              onChange();
              render();
            });
            return b;
          }),
        ),
      );
    }
    if (tab.styles) {
      const key = tab.styles;
      const list = LOOK_OPTIONS[key as 'hairStyle'] as string[];
      rows.push(
        h(
          'div',
          'le-chips',
          list.map((name, i) => {
            const b = h('button', `le-chip ${look[key] === i ? 'on' : ''}`, name);
            b.addEventListener('click', () => {
              look[key] = i;
              onChange();
              render();
            });
            return b;
          }),
        ),
      );
    }
    body.replaceChildren(...rows);
  };
  render();
  const dice = h('button', 'btn small le-dice', 'Sortear visual');
  dice.addEventListener('click', () => {
    Object.assign(look, randomLook());
    onChange();
    render();
  });
  return h('div', 'le', [tabRow, body, dice]);
}

// ---------------- o mundo partido (fundo de todas as telas de início) ----------------
// Duas telas cheias (Sonho em cima, Pesadelo embaixo) recortadas por um rasgo diagonal.
// O rasgo anda entre as telas: começa todo Sonho, o Pesadelo sobe, e no fim vira a escolha do time.

interface World {
  el: HTMLElement;
  /** move o rasgo: altura (%) na esquerda e na direita */
  split: (yl: number, yr: number, ms?: number) => void;
  dim: (v: number) => void;
}

function brandWorld(yl: number, yr: number): World {
  const W = 140;
  const H = 304;
  const dream = h('img', 'bw-layer px-img');
  dream.src = dreamWorld(W, H).toDataURL();
  const night = h('img', 'bw-layer px-img');
  night.src = nightmareWorld(W, H).toDataURL();
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'bw-tear');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  const glow = document.createElementNS(NS, 'polyline');
  glow.setAttribute('class', 'bw-glow');
  const edge = document.createElementNS(NS, 'polyline');
  edge.setAttribute('class', 'bw-edge');
  svg.append(glow, edge);
  const shade = h('div', 'bw-shade');
  const el = h('div', 'bw', [dream, night, svg, shade]);
  let cur: [number, number] = [yl, yr];
  const apply = (l: number, r: number) => {
    const pts = tearPoints(l, r);
    const path = pts.map(([x, y]) => `${x}% ${y}%`).join(', ');
    dream.style.clipPath = `polygon(0% -10%, 100% -10%, 100% ${pts[pts.length - 1][1]}%, ${pts.map(([x, y]) => `${x}% ${y}%`).reverse().join(', ')})`;
    night.style.clipPath = `polygon(${path}, 100% 110%, 0% 110%)`;
    const line = pts.map(([x, y]) => `${x},${y}`).join(' ');
    glow.setAttribute('points', line);
    edge.setAttribute('points', line);
    cur = [l, r];
  };
  apply(yl, yr);
  let raf = 0;
  return {
    el,
    split: (l, r, ms = 700) => {
      cancelAnimationFrame(raf);
      const [l0, r0] = cur;
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / ms);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        apply(l0 + (l - l0) * e, r0 + (r - r0) * e);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    },
    dim: (v) => (shade.style.opacity = String(v)),
  };
}

function wordImg(team: Team): HTMLElement {
  const img = h('img', 'team-word px-img');
  const c = sideWord(team);
  img.src = c.toDataURL();
  img.style.width = `${c.width * 3}px`;
  img.alt = team === 'sonho' ? 'Sonho' : 'Pesadelo';
  return img;
}

function logo(cls = ''): HTMLElement {
  const img = h('img', 'brand-logo px-img');
  img.src = logoCanvas().toDataURL();
  img.alt = 'Sonhadores';
  return h('div', `brand ${cls}`, [img, h('div', 'brand-tag', [h('span', 'd', 'SONHOS'), h('i'), h('span', 'n', 'PESADELOS')])]);
}

export type Team = 'sonho' | 'pesadelo';

export function showOnboarding(root: HTMLElement, current: { name: string; look: Look }, onDone: (name: string, look: Look, team: Team) => void): void {
  const world = brandWorld(58, 42);
  const layer = h('div', 'onb-layer');
  const screen = h('div', `screen onb ${NATAL ? 'natal' : ''}`, [world.el, layer]);
  root.replaceChildren(screen);
  const look: Look = { ...current.look };
  let stopPreview: (() => void) | null = null;

  const go = (fn: () => HTMLElement) => {
    stopPreview?.();
    stopPreview = null;
    layer.replaceChildren(fn());
  };

  // 1) título: o logo em cima do rasgo
  const title = (): HTMLElement => {
    world.split(58, 42, 10);
    world.dim(0.15);
    const wrap = h('div', 'onb-title', [
      logo('big'),
      NATAL ? h('div', 'brand-event', 'Edição de Natal') : h('i'),
      h('p', 'onb-tap', 'Toque para começar'),
      h('small', 'onb-ver', 'versão de teste'),
    ]);
    wrap.addEventListener('click', () => go(login), { once: true });
    return wrap;
  };

  // 2) entrar
  const login = (): HTMLElement => {
    world.split(70, 54);
    world.dim(0.55);
    const guest = h('button', 'btn primary onb-btn', 'Jogar como convidado');
    const mail = h('button', 'onb-ghost', [h('span', '', 'Entrar com e-mail'), h('i', 'soon', 'em breve')]);
    guest.addEventListener('click', () => go(create));
    return h('div', 'onb-login', [
      logo(),
      h('div', 'onb-actions', [guest, mail, h('p', 'onb-note', 'Seu progresso fica salvo neste aparelho.')]),
    ]);
  };

  // 3) criar o Guardião
  const create = (): HTMLElement => {
    world.split(112, 112, 600);
    world.dim(0.6);
    const preview = guardianPreview(() => look, 7);
    stopPreview = preview.stop;
    const input = h('input', 'onb-name');
    input.maxLength = 14;
    input.placeholder = 'Seu nome';
    input.value = current.name === 'Guardião' ? '' : current.name;
    input.autocomplete = 'off';
    input.spellcheck = false;
    const err = h('small', 'onb-err', '');
    const done = h('button', 'btn primary onb-btn', 'Continuar');
    done.addEventListener('click', () => {
      const name = input.value.trim();
      if (name.length < 2) {
        err.textContent = 'Escolha um nome com pelo menos 2 letras';
        input.classList.remove('shake');
        void input.offsetWidth;
        input.classList.add('shake');
        input.focus();
        return;
      }
      stopPreview?.();
      chosenName = name;
      go(() => story(0));
    });
    return h('div', 'onb-create', [
      h('div', 'onb-head', [h('small', '', 'Passo 1 de 2'), h('b', '', 'Seu Guardião')]),
      h('div', 'onb-stage', [preview.el]),
      h('div', 'onb-sheet', [input, err, lookEditor(look, () => {}), done]),
    ]);
  };

  // 4) a história: o mesmo mundo, com o rasgo contando a história
  let chosenName = '';
  const STORY: { text: string; split: [number, number]; extra?: () => HTMLElement }[] = [
    { text: 'Toda noite, quando as crianças dormem, os sonhos ganham vida.', split: [112, 112] },
    { text: 'Mas alguns sonhos apodrecem e viram Pesadelos. Eles querem apagar a luz de quem dorme.', split: [40, 30] },
    {
      text: 'As Lamparinas protegem cada sono. Você é o Guardião que as mantém acesas.',
      split: [56, 44],
      extra: () => {
        const lamp = h('img', 'story-lamp px-img');
        lamp.src = lampSprite('sonho', 'player', false).toDataURL();
        const guard = h('img', 'story-guard px-img');
        guard.src = guardianFrame(look, 'down', -1, false).toDataURL();
        return h('div', 'story-hero', [h('div', 'story-halo'), lamp, guard]);
      },
    },
  ];
  const story = (i: number): HTMLElement => {
    const st = STORY[i];
    world.split(st.split[0], st.split[1], i === 1 ? 1100 : 800);
    world.dim(st.extra ? 0.5 : 0.05);
    if (i === 1) screen.classList.add('quake');
    setTimeout(() => screen.classList.remove('quake'), 900);
    const wrap = h('div', 'story', [
      h('div', 'story-bars', STORY.map((_, k) => h('i', k < i ? 'done' : k === i ? 'on' : ''))),
      st.extra ? st.extra() : h('i'),
      h('div', 'story-band', [h('p', 'story-text', st.text), h('small', 'story-tap', 'toque para continuar')]),
    ]);
    wrap.addEventListener('click', () => go(() => (i + 1 < STORY.length ? story(i + 1) : teams())), { once: true });
    return wrap;
  };

  // 5) escolha do lado: cada metade da tela é um botão
  const teams = (): HTMLElement => {
    const base: [number, number] = [58, 42];
    world.split(base[0], base[1]);
    world.dim(0);
    let chosen: Team | null = null;
    const label = (team: Team) =>
      h('div', `team-label ${team}`, [
        wordImg(team),
        h('small', '', team === 'sonho' ? 'Proteja, cure e encante' : 'Assuste, roube e embosque'),
      ]);
    const lS = label('sonho');
    const lP = label('pesadelo');
    const go2 = h('button', 'btn primary onb-btn team-go', '');
    const perk = h('small', 'team-perk', '');
    const confirm = h('div', 'team-confirm', [go2, perk]);
    const wrap = h('div', 'teams', [h('div', 'teams-head', [h('small', '', 'Passo 2 de 2'), h('b', '', 'Escolha seu lado')]), lS, lP, confirm]);
    const pick = (t: Team) => {
      chosen = t;
      wrap.classList.remove('sonho', 'pesadelo');
      wrap.classList.add('picked', t);
      if (t === 'sonho') world.split(80, 68, 500);
      else world.split(30, 18, 500);
      go2.textContent = t === 'sonho' ? 'Entrar no Time Sonho' : 'Entrar no Time Pesadelo';
      perk.textContent = `Suas cartas do ${t === 'sonho' ? 'Sonho' : 'Pesadelo'} começam no nível 2`;
    };
    wrap.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.team-confirm')) return;
      const r = wrap.getBoundingClientRect();
      const fx = ((e.clientX - r.left) / r.width) * 100;
      const fy = ((e.clientY - r.top) / r.height) * 100;
      const [l, rr] = chosen === 'sonho' ? [80, 68] : chosen === 'pesadelo' ? [30, 18] : base;
      pick(fy < l + ((rr - l) * fx) / 100 ? 'sonho' : 'pesadelo');
    });
    go2.addEventListener('click', () => chosen && onDone(chosenName, look, chosen));
    return wrap;
  };

  go(title);
}
