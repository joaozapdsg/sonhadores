import type { PlaceId } from '../pixel/island';
import { guardianPortrait, type Look } from '../pixel/guardian';
import { sfx } from '../audio/sound';
import { h } from './dom';
import type { IslandView } from './island';

// Tour guiado pela Ilha: a câmera vai de lugar em lugar, um anel destaca o que importa
// e o Guardião explica em uma ou duas linhas. Toque para avançar; "Pular" encerra.

export interface TourStep {
  text: string;
  /** um lugar da ilha para a câmera ir e o anel destacar */
  place?: PlaceId;
  /** ou um elemento da interface (botão JOGAR, chip da noite…) */
  el?: () => HTMLElement | null;
  /** título curto em cima do texto */
  title?: string;
}

export function runTour(host: HTMLElement, island: IslandView, look: Look, steps: TourStep[], onDone: () => void): void {
  if (!steps.length) return onDone();
  const ring = h('div', 'itour-ring');
  const face = h('img', 'tut-face px-img');
  face.src = guardianPortrait(look);
  const title = h('b', 'itour-title');
  const text = h('p', 'tut-text');
  const count = h('small', 'itour-count');
  const bubble = h('div', 'tut-bubble itour-bubble', [face, h('div', 'tut-body', [title, text, h('div', 'itour-foot', [h('small', 'tut-tap', 'toque para continuar'), count])])]);
  const skip = h('button', 'itour-skip', 'Pular');
  const layer = h('div', 'itour', [h('div', 'itour-veil'), ring, bubble, skip]);
  host.appendChild(layer);

  let i = -1;
  let busy = false;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    layer.classList.add('closing');
    setTimeout(() => layer.remove(), 220);
    onDone();
  };

  const place = (st: TourStep) => {
    const hostR = host.getBoundingClientRect();
    let r: { left: number; top: number; width: number; height: number } | null = null;
    if (st.place) r = island.placeRect(st.place);
    else if (st.el) r = st.el()?.getBoundingClientRect() ?? null;
    if (!r) {
      ring.style.display = 'none';
      bubble.classList.remove('top');
      return;
    }
    const pad = 8;
    ring.style.display = 'block';
    ring.style.left = `${r.left - hostR.left - pad}px`;
    ring.style.top = `${r.top - hostR.top - pad}px`;
    ring.style.width = `${r.width + pad * 2}px`;
    ring.style.height = `${r.height + pad * 2}px`;
    // balão do lado oposto ao destaque
    const mid = r.top + r.height / 2 - hostR.top;
    bubble.classList.toggle('top', mid > hostR.height * 0.5);
  };

  const next = () => {
    if (busy || done) return;
    i++;
    if (i >= steps.length) return finish();
    const st = steps[i];
    busy = true;
    sfx('pop');
    ring.style.display = 'none';
    bubble.classList.add('hide');
    if (st.place) island.focusPlace(st.place);
    else if (!st.el) island.focusGuardian();
    // espera a câmera chegar antes de desenhar o anel
    setTimeout(
      () => {
        title.textContent = st.title ?? '';
        title.style.display = st.title ? '' : 'none';
        text.textContent = st.text;
        count.textContent = `${i + 1}/${steps.length}`;
        place(st);
        bubble.classList.remove('hide');
        bubble.classList.remove('pop');
        void bubble.offsetWidth;
        bubble.classList.add('pop');
        busy = false;
      },
      st.el ? 150 : 720,
    );
  };

  layer.addEventListener('click', (e) => {
    if (e.target === skip) return;
    next();
  });
  skip.addEventListener('click', (e) => {
    e.stopPropagation();
    finish();
  });
  next();
}
