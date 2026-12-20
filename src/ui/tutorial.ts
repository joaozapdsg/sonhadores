import { guardianPortrait, type Look } from '../pixel/guardian';
import type { Battle } from '../sim/battle';
import { h } from './dom';

// Primeira batalha guiada: um balão com o Guardião explica uma coisa por vez,
// destacando o que importa e esperando o jogador fazer.

export interface TutorialApi {
  screen: HTMLElement;
  look: Look;
  battle: () => Battle;
  pause: (v: boolean) => void;
  /** retângulos (tela) do que pode ser destacado */
  rect: (what: 'enemyLamp' | 'sheep' | 'hand' | 'ownHalf') => DOMRect;
  /** o bot joga uma carta específica (o tutorial manda nele) */
  botPlay: (cardId: string, x: number, y: number) => void;
  /** liga o bot "de verdade" (bem bonzinho) depois que o jogador aprendeu */
  wakeBot: () => void;
  /** garante energia e uma carta na mão do jogador */
  give: (cardId: string, energy: number) => void;
}

type Wait = 'tap' | 'info' | 'play' | number;
interface Step {
  text: string;
  target?: 'enemyLamp' | 'sheep' | 'hand' | 'ownHalf';
  wait: Wait;
  pause?: boolean;
  enter?: (api: TutorialApi) => void;
}

const STEPS: Step[] = [
  { text: 'Bem-vindo ao Sonho! Para vencer, apague a Lamparina do inimigo.', target: 'enemyLamp', wait: 'tap', pause: true },
  { text: 'Estes carneirinhos são o seu Sono. Cada carta gasta Sono.', target: 'sheep', wait: 'tap', pause: true },
  { text: 'Toque numa carta para ver o que ela faz.', target: 'hand', wait: 'info', pause: true },
  {
    text: 'Agora arraste o Cavaleiro para o seu lado da cama.',
    target: 'hand',
    wait: 'play',
    enter: (api) => api.give('cavaleiro', 6),
  },
  {
    text: 'Ovelhas inimigas! O Cavaleiro provoca: elas são obrigadas a atacar ele.',
    wait: 5.5,
    enter: (api) => {
      api.botPlay('carneirinho', 5.5, 5.5);
    },
  },
  {
    text: 'Hora de atacar! O Avião de Papel voa direto na Lamparina.',
    target: 'hand',
    wait: 'play',
    enter: (api) => api.give('aviao', 4),
  },
  {
    text: 'Isso! Continue jogando. Apagar a Lamparina vale +1000 pontos.',
    wait: 5,
    enter: (api) => api.wakeBot(),
  },
  { text: 'Nas partidas normais são 2 rodadas: Sonho, depois Pesadelo. Os pontos somam.', wait: 6 },
];

export function runTutorial(api: TutorialApi): { update: (dt: number) => void; notify: (ev: 'info' | 'play') => void } {
  const ring = h('div', 'tut-ring');
  const face = h('img', 'tut-face px-img');
  face.src = guardianPortrait(api.look);
  const text = h('p', 'tut-text');
  const tapHint = h('small', 'tut-tap', 'toque para continuar');
  const bubble = h('div', 'tut-bubble', [face, h('div', 'tut-body', [text, tapHint])]);
  const veil = h('div', 'tut-veil');
  const layer = h('div', 'tut', [veil, ring, bubble]);
  api.screen.appendChild(layer);

  let i = -1;
  let timer = 0;
  let done = false;

  const place = () => {
    const st = STEPS[i];
    const host = api.screen.getBoundingClientRect();
    // o balão mora sempre logo acima da bandeja (carneirinhos + cartas): nunca cobre o placar
    // nem a vida da Lamparina inimiga, e não fica pulando de lugar entre um passo e outro
    const tray = Math.min(api.rect('sheep').top, api.rect('hand').top);
    bubble.style.bottom = `${host.bottom - tray + 10}px`;
    if (!st?.target) {
      ring.style.display = 'none';
      return;
    }
    const r = api.rect(st.target);
    ring.style.display = 'block';
    ring.style.left = `${r.left - host.left - 6}px`;
    ring.style.top = `${r.top - host.top - 6}px`;
    ring.style.width = `${r.width + 12}px`;
    ring.style.height = `${r.height + 12}px`;
  };

  const next = () => {
    i++;
    if (i >= STEPS.length) {
      done = true;
      api.pause(false);
      layer.remove();
      return;
    }
    const st = STEPS[i];
    st.enter?.(api);
    api.pause(!!st.pause);
    text.textContent = st.text;
    tapHint.style.display = st.wait === 'tap' ? 'block' : 'none';
    layer.classList.toggle('blocking', st.wait === 'tap');
    veil.style.display = st.pause ? 'block' : 'none';
    timer = typeof st.wait === 'number' ? st.wait : 0;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
    place();
  };

  layer.addEventListener('click', () => {
    if (!done && STEPS[i]?.wait === 'tap') next();
  });
  setTimeout(next, 1900);

  return {
    update: (dt) => {
      if (done || i < 0) return;
      place();
      const st = STEPS[i];
      if (typeof st.wait === 'number') {
        timer -= dt;
        if (timer <= 0) next();
      }
    },
    notify: (ev) => {
      if (!done && i >= 0 && STEPS[i].wait === ev) next();
    },
  };
}
