import { LOOK_OPTIONS, guardianFrame, randomLook, type Facing, type Look, type LookKey } from '../pixel/guardian';
import { cloudSprite, skyCanvas } from '../pixel/island';
import { INK } from '../pixel/pixel';
import { unitFrame } from '../pixel/units';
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

// ---------------- telas ----------------
function stageBg(): HTMLElement {
  const bg = h('div', 'onb-sky');
  const sky = skyCanvas(140, 300);
  bg.style.backgroundImage = `url(${sky.toDataURL()})`;
  return bg;
}

export function showOnboarding(root: HTMLElement, current: { name: string; look: Look }, onDone: (name: string, look: Look) => void): void {
  const screen = h('div', 'screen onb');
  root.replaceChildren(screen);
  const look: Look = { ...current.look };
  let stopPreview: (() => void) | null = null;

  const go = (fn: () => HTMLElement) => {
    stopPreview?.();
    stopPreview = null;
    screen.replaceChildren(stageBg(), fn());
  };

  // 1) título
  const title = (): HTMLElement => {
    const cloud = h('img', 'onb-cloud px-img');
    cloud.src = cloudSprite(5, 0x8a7ad8).toDataURL();
    const guard = h('img', 'onb-guard px-img');
    guard.src = guardianFrame(look, 'down', -1, false).toDataURL();
    const sheep = h('img', 'onb-sheep px-img');
    sheep.src = unitFrame('carneirinho', 'player', 'walk', 1, false, INK).toDataURL();
    const wrap = h('div', 'onb-title', [
      h('div', 'onb-logo', [h('b', '', 'SONHADORES'), h('small', '', 'cartas, sonhos e pesadelos')]),
      h('div', 'onb-scene', [cloud, guard, h('span', 'onb-z', 'z'), sheep]),
      h('p', 'onb-tap', 'Toque para começar'),
      h('small', 'onb-ver', 'versão de teste'),
    ]);
    wrap.addEventListener('click', () => go(login), { once: true });
    return wrap;
  };

  // 2) entrar
  const login = (): HTMLElement => {
    const guest = h('button', 'btn primary onb-btn', 'Jogar como convidado');
    const mail = h('button', 'btn onb-btn disabled', [h('span', '', 'Entrar com e-mail'), h('i', 'soon', 'em breve')]);
    guest.addEventListener('click', () => go(create));
    return h('div', 'onb-panel-wrap', [
      h('div', 'onb-logo small', [h('b', '', 'SONHADORES')]),
      h('div', 'pp onb-panel', [
        h('div', 'ribbon', 'Entrar'),
        h('p', 'modal-text', 'Bem-vindo, sonhador. Como você quer entrar?'),
        guest,
        mail,
        h('p', 'onb-note', 'Como convidado, seu progresso fica salvo só neste aparelho. Contas chegam junto com o modo online.'),
      ]),
    ]);
  };

  // 3) criar o Guardião
  const create = (): HTMLElement => {
    const preview = guardianPreview(() => look, 7);
    stopPreview = preview.stop;
    const input = h('input', 'onb-name');
    input.maxLength = 14;
    input.placeholder = 'Seu nome';
    input.value = current.name === 'Guardião' ? '' : current.name;
    input.autocomplete = 'off';
    input.spellcheck = false;
    const err = h('small', 'onb-err', '');
    const done = h('button', 'btn primary onb-btn', 'Começar a sonhar');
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
      onDone(name, look);
    });
    return h('div', 'onb-create', [
      h('div', 'pp onb-panel wide', [
        h('div', 'ribbon', 'Crie seu Guardião'),
        h('div', 'onb-stage', [preview.el]),
        h('label', 'onb-label', 'Como você quer ser chamado?'),
        input,
        err,
        lookEditor(look, () => {}),
        done,
      ]),
    ]);
  };

  go(title);
}
