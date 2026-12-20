import { G_FEET, guardianFrame, type Facing, type Look } from '../pixel/guardian';
import {
  BUSHES,
  GARDEN,
  LAMPS,
  PLACES,
  POND,
  SHEEP_AREAS,
  SIGN,
  START,
  TREES,
  WH,
  WW,
  balloonSprite,
  boardSprite,
  bushSprite,
  cloudSprite,
  fenceSprite,
  houseSprite,
  lampSprite,
  libSprite,
  lightSprite,
  mailboxSprite,
  portalSprite,
  portalDecor,
  PORTAL_DECOR,
  renderIslandBase,
  riftSprite,
  shopSprite,
  signSprite,
  stumpSprite,
  skyCanvas,
  swirlFrames,
  treeSprite,
  wellSprite,
  xmasTreeSprite,
  NATAL,
  type PlaceDef,
  type PlaceId,
  type Sprite,
} from '../pixel/island';
import { INK } from '../pixel/pixel';
import { unitFrame } from '../pixel/units';
import { h } from './dom';
import { findPath } from './pathfind';
import { getPrefs, setPrefs, sfx, voice } from '../audio/sound';

// A Ilha do Guardião: tocar no chão = andar; tocar num lugar = entrar; arrastar = olhar; pinça/roda = zoom.

export interface IslandLabel {
  text: string;
  sub?: string;
  alert?: boolean;
  dim?: boolean;
}

export interface IslandOpts {
  look: Look;
  spawn?: PlaceId;
  intro?: boolean;
  labels: Partial<Record<PlaceId, IslandLabel>>;
  mailFlag: boolean;
  boardAlert: boolean;
  lockedArenas: number[];
  onEnter: (id: PlaceId) => void;
  onGuardian: () => void;
  /** árvores cortadas (índices em TREES) que ainda são toco */
  stumps?: number[];
  /** quando dá para pescar de novo (ms); 0 = já */
  fishReadyAt?: number;
  /** pesca e lenha ainda travadas: a mensagem que aparece */
  lockedFishing?: string;
  /** fisgou um peixe: o app sorteia o prêmio */
  onFish?: () => void;
  /** cortou a árvore i: devolve o XP ganho, ou null se cansou por hoje */
  onChop?: (i: number) => number | null;
}

// ---------------- arte (criada uma vez) ----------------
const SONHO_PAL = [0xc8b6ff, 0x9a88f0, 0x7a6ae0, 0xe6dcff, 0xb0a0ff];
const PESA_PAL = [0xff7a9a, 0xb0305a, 0x6a1a4a, 0xff9fb0, 0x8a2050];
const SOTAO_PAL = [0xffd8a0, 0xc89060, 0x8a5a3c, 0xfff0c8, 0xe0a870];
const BIBLIO_PAL = [0x7ae0c8, 0x2aa08a, 0x1a5a50, 0xc8fff0, 0x4ac0a8];
const CASTELO_PAL = [0xfff0b0, 0xffd870, 0xffb0d0, 0xffffff, 0xffc890];
/** número da arena, cor das runas e redemoinho (uma paleta, ou duas com o rasgo no meio) */
const PORTALS: [number, number, number[][]][] = [
  [1, 0xc8b6ff, [SONHO_PAL]],
  [2, 0xff7a9a, [SONHO_PAL, PESA_PAL]],
  [3, 0xffb84a, [SOTAO_PAL, PESA_PAL]],
  [4, 0x4ae0c8, [PESA_PAL, BIBLIO_PAL]],
  [5, 0xffd870, [CASTELO_PAL, PESA_PAL]],
];

function makeArt() {
  return {
    base: renderIslandBase(),
    house: houseSprite(),
    lib: libSprite(),
    shop: shopSprite(),
    board: [boardSprite(false), boardSprite(true)] as [Sprite, Sprite],
    well: wellSprite(),
    balloon: balloonSprite(),
    rift: riftSprite(),
    lamp: lampSprite(),
    sign: signSprite(),
    fence: fenceSprite(GARDEN.w, GARDEN.h),
    trees: TREES.map(([, , seed]) => treeSprite(seed)),
    bushes: BUSHES.map((_, i) => bushSprite(i)),
    mail: [mailboxSprite(false), mailboxSprite(true)] as [Sprite, Sprite],
    portal: Object.fromEntries(PORTALS.flatMap(([n, rune]) => [[`${n}`, portalSprite(n, rune, false)], [`${n}L`, portalSprite(n, rune, true)]])) as Record<string, Sprite>,
    decor: PORTAL_DECOR.map((d) => portalDecor(d.n, d.right)),
    swirl: Object.fromEntries(
      PORTALS.flatMap(([n, , pals]) => [
        [`${n}`, swirlFrames(pals, pals.length > 1, false)],
        [`${n}L`, swirlFrames(pals, pals.length > 1, true)],
      ]),
    ) as Record<string, HTMLCanvasElement[]>,
    xmasTree: xmasTreeSprite(),
    stump: stumpSprite(),
    none: { canvas: document.createElement('canvas'), ax: 0, ay: 14 } as Sprite,
    clouds: [cloudSprite(3, 0x2a2268), cloudSprite(8, 0x2e2672), cloudSprite(13, 0x3a2e80), cloudSprite(21, 0x40348c)],
    lightWarm: lightSprite(20, 0x3a2c12),
    lightLamp: lightSprite(15, 0x302208),
    lightPortal: [lightSprite(18, 0x221a48), lightSprite(18, 0x381626)] as [HTMLCanvasElement, HTMLCanvasElement],
  };
}
type Art = ReturnType<typeof makeArt>;
let art: Art | null = null;
const getArt = () => (art ??= makeArt());

interface Walker {
  x: number;
  y: number;
  dir: Facing;
  flip: boolean;
  path: [number, number][];
  walkT: number;
}

const SPEED = 46;
const Z_REST = 3;
const Z_MAX = 5;
let lastSpot: [number, number] | null = null;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class IslandView {
  readonly el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private world: HTMLCanvasElement;
  private wg: CanvasRenderingContext2D;
  private tagLayer: HTMLElement;
  private fxLayer: HTMLElement;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;
  private z = Z_REST;
  private zMin = 1.5;
  private cam: { x: number; y: number };
  private zoomAnim: { from: number; to: number; fx: number; fy: number; tx: number; ty: number; t: number; dur: number } | null = null;
  private sky: HTMLCanvasElement | null = null;
  private guard: Walker;
  private target: PlaceId | null = null;
  private entering = 0;
  private enterId: PlaceId | null = null;
  private fade = 1;
  private sheep: (Walker & { area: number; wait: number })[];
  private tags = new Map<PlaceId, { el: HTMLElement; bang: HTMLElement | null }>();
  private tapped = new Map<PlaceId, number>();
  private marker: { x: number; y: number; t: number } | null = null;
  private smoke: { x: number; y: number; t: number }[] = [];
  private flies = Array.from({ length: 26 }, (_, i) => ({ x: 20 + ((i * 37) % 180), y: 50 + ((i * 53) % 230), ph: i * 1.7 }));
  private raf = 0;
  private last = 0;
  private t = 0;
  private ro: ResizeObserver;
  private pointers = new Map<number, { x: number; y: number }>();
  private drag: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
  private pinch: { d: number; z: number; wx: number; wy: number } | null = null;
  private manual = false;
  private introPending: boolean;
  private wheelT = 0;
  /** pescaria em andamento */
  private fish: { phase: 'cast' | 'wait' | 'bite'; t: number; biteAt: number; bx: number; by: number } | null = null;
  private fishBang: HTMLElement | null = null;
  /** árvore sendo cortada / caindo */
  private chop: { i: number; t: number } | null = null;
  private felled: { i: number; t: number }[] = [];
  private chips: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
  private treeTarget: number | null = null;

  constructor(private opts: IslandOpts) {
    getArt();
    this.canvas = h('canvas', 'isle-canvas');
    this.g = this.canvas.getContext('2d')!;
    this.world = document.createElement('canvas');
    this.world.width = WW;
    this.world.height = WH;
    this.wg = this.world.getContext('2d')!;
    this.tagLayer = h('div', 'isle-tags');
    this.fxLayer = h('div', 'isle-fx');
    const zin = h('button', 'isle-zoom', '+');
    const zout = h('button', 'isle-zoom', '−');
    const snd = h('button', `isle-zoom snd ${getPrefs().music || getPrefs().sfx ? '' : 'off'}`, '♪');
    snd.addEventListener('click', () => {
      const on = !(getPrefs().music || getPrefs().sfx);
      setPrefs({ music: on, sfx: on });
      snd.classList.toggle('off', !on);
    });
    zin.addEventListener('click', () => this.zoomTo(Math.min(Z_MAX, this.z * 1.5)));
    zout.addEventListener('click', () => this.zoomTo(Math.max(this.zMin, this.z / 1.5)));
    this.el = h('div', 'isle', [this.canvas, this.tagLayer, this.fxLayer, h('div', 'isle-zooms', [zin, zout, snd])]);

    const spawnPlace = PLACES.find((p) => p.id === opts.spawn);
    const [sx, sy] = spawnPlace ? spawnPlace.door : lastSpot ?? START;
    this.guard = { x: sx, y: sy + (spawnPlace ? 2 : 0), dir: 'down', flip: false, path: [], walkT: 0 };
    this.cam = { x: this.guard.x, y: this.guard.y - 10 };
    this.sheep = SHEEP_AREAS.map((ar, i) => ({ x: ar.x + ar.w / 2, y: ar.y + ar.h / 2, area: i, dir: 'side' as Facing, flip: i === 1, path: [], walkT: 0, wait: 1 + i * 2 }));
    this.introPending = !!opts.intro;
    this.buildTags();
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.el);
    this.raf = requestAnimationFrame((t) => this.frame(t));
    if (location.search.includes('debug')) (window as unknown as { __isle: IslandView }).__isle = this;
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    lastSpot = [this.guard.x, this.guard.y];
  }

  update(opts: Partial<IslandOpts>): void {
    Object.assign(this.opts, opts);
    this.buildTags();
  }

  /** o Guardião é levado ao portal e sugado (botão JOGAR) */
  enterNow(id: PlaceId): void {
    const pl = PLACES.find((p) => p.id === id);
    if (!pl) return;
    this.guard.x = pl.door[0];
    this.guard.y = pl.door[1];
    this.guard.path = [];
    this.guard.dir = 'up';
    this.manual = false;
    this.zoomTo(Z_REST, pl.door[0], pl.door[1] - 14, 0.35);
    this.startEnter(id);
  }

  // ---------------- tour guiado ----------------
  /** leva a câmera até um lugar (e para de seguir o Guardião) */
  focusPlace(id: PlaceId, z = Z_REST): void {
    const pl = PLACES.find((p) => p.id === id);
    if (!pl) return;
    this.manual = true;
    this.zoomTo(z, pl.ax, pl.ay - 16, 0.7);
  }

  /** mostra o Guardião (passo sem lugar) */
  focusGuardian(): void {
    this.manual = true;
    this.zoomTo(Z_REST, this.guard.x, this.guard.y - 10, 0.6);
  }

  /** a câmera volta a seguir o Guardião */
  release(): void {
    this.manual = false;
    this.zoomTo(Z_REST, this.guard.x, this.guard.y - 10, 0.6);
  }

  /** retângulo de um lugar na tela (coordenadas da janela) */
  placeRect(id: PlaceId): { left: number; top: number; width: number; height: number } | null {
    const pl = PLACES.find((p) => p.id === id);
    if (!pl) return null;
    const r = this.canvas.getBoundingClientRect();
    const [x0, y0] = this.toScreen(pl.hit.x, pl.hit.y);
    const [x1, y1] = this.toScreen(pl.hit.x + pl.hit.w, pl.hit.y + pl.hit.h);
    return { left: r.left + x0, top: r.top + y0, width: x1 - x0, height: y1 - y0 };
  }

  comeBack(): void {
    this.entering = 0;
    this.enterId = null;
    this.fade = 1;
    this.guard.dir = 'down';
    this.guard.y += 3;
  }

  // ---------------- tamanho, câmera e zoom ----------------
  private resize(): void {
    const w = this.el.clientWidth;
    const hh = this.el.clientHeight;
    if (!w || !hh) return;
    this.cssW = w;
    this.cssH = hh;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(hh * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${hh}px`;
    this.sky = skyCanvas(Math.ceil(w / 3), Math.ceil(hh / 3));
    // zoom mínimo: a ilha inteira cabe na tela
    this.zMin = Math.max(1, Math.min(w / (WW - 10), (hh - 60) / (WH - 70)));
    this.z = Math.max(this.zMin, Math.min(Z_MAX, this.z));
    if (this.introPending) {
      this.introPending = false;
      this.z = this.zMin;
      this.cam = { x: WW / 2, y: WH / 2 - 10 };
      this.manual = true;
      window.setTimeout(() => {
        this.manual = false;
        this.zoomTo(Z_REST, this.guard.x, this.guard.y - 10, 1.8);
      }, 500);
    }
    this.clampCam();
  }

  /** zoom "nítido": cada pixel do mundo vira um número inteiro de pixels da tela */
  private crisp(z: number): number {
    return Math.round(z * this.dpr) / this.dpr;
  }

  private zoomTo(z: number, fx = this.cam.x, fy = this.cam.y, dur = 0.3): void {
    this.zoomAnim = { from: this.z, to: this.crisp(Math.max(this.zMin, Math.min(Z_MAX, z))), fx: this.cam.x, fy: this.cam.y, tx: fx, ty: fy, t: 0, dur };
  }

  private clampCam(): void {
    const vw = this.cssW / this.z;
    const vh = this.cssH / this.z;
    const pad = 20;
    this.cam.x = vw >= WW + pad * 2 ? WW / 2 : Math.max(vw / 2 - pad, Math.min(WW - vw / 2 + pad, this.cam.x));
    this.cam.y = vh >= WH ? WH / 2 - 10 : Math.max(vh / 2 - pad, Math.min(WH - vh / 2, this.cam.y));
  }

  private toWorld(cx: number, cy: number): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [this.cam.x + (cx - r.left - this.cssW / 2) / this.z, this.cam.y + (cy - r.top - this.cssH / 2) / this.z];
  }
  private toScreen(wx: number, wy: number): [number, number] {
    return [(wx - this.cam.x) * this.z + this.cssW / 2, (wy - this.cam.y) * this.z + this.cssH / 2];
  }

  // ---------------- entrada ----------------
  private bindInput(): void {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.zoomAnim = null;
      if (this.pointers.size === 1) this.drag = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false };
      else if (this.pointers.size === 2) {
        const [p1, p2] = [...this.pointers.values()];
        const [wx, wy] = this.toWorld((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
        this.pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y), z: this.z, wx, wy };
        if (this.drag) this.drag.moved = true;
      }
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinch && this.pointers.size >= 2) {
        const [p1, p2] = [...this.pointers.values()];
        const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        this.z = Math.max(this.zMin, Math.min(Z_MAX, (this.pinch.z * d) / Math.max(1, this.pinch.d)));
        // mantém parado o ponto entre os dedos
        const r = c.getBoundingClientRect();
        this.cam.x = this.pinch.wx - ((p1.x + p2.x) / 2 - r.left - this.cssW / 2) / this.z;
        this.cam.y = this.pinch.wy - ((p1.y + p2.y) / 2 - r.top - this.cssH / 2) / this.z;
        this.manual = true;
        this.clampCam();
        return;
      }
      const d = this.drag;
      if (!d) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) > 8) d.moved = true;
      if (!d.moved) return;
      this.manual = true;
      this.cam.x = d.cx - dx / this.z;
      this.cam.y = d.cy - dy / this.z;
      this.clampCam();
    });
    const up = (e: PointerEvent) => {
      const wasTap = this.pointers.size === 1 && this.drag !== null && !this.drag.moved;
      this.pointers.delete(e.pointerId);
      if (wasTap) this.onTap(e.clientX, e.clientY);
      if (this.pointers.size < 2 && this.pinch) {
        this.pinch = null;
        this.zoomTo(this.z, this.cam.x, this.cam.y, 0.12);
      }
      if (this.pointers.size === 0) this.drag = null;
      else {
        const [p] = [...this.pointers.values()];
        this.drag = { x: p.x, y: p.y, cx: this.cam.x, cy: this.cam.y, moved: true };
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const [wx, wy] = this.toWorld(e.clientX, e.clientY);
        const nz = Math.max(this.zMin, Math.min(Z_MAX, this.z * Math.exp(-e.deltaY * 0.0016)));
        const r = c.getBoundingClientRect();
        this.zoomAnim = null;
        this.z = nz;
        this.cam.x = wx - (e.clientX - r.left - this.cssW / 2) / nz;
        this.cam.y = wy - (e.clientY - r.top - this.cssH / 2) / nz;
        this.manual = true;
        this.clampCam();
        window.clearTimeout(this.wheelT);
        this.wheelT = window.setTimeout(() => this.zoomTo(this.z, this.cam.x, this.cam.y, 0.12), 160);
      },
      { passive: false },
    );
  }

  private onTap(cx: number, cy: number): void {
    if (this.entering) return;
    // pescando: o toque é a fisgada
    if (this.fish) {
      if (this.fish.phase === 'bite') this.endFish(true);
      else if (this.fish.phase === 'wait') this.endFish(false, 'Cedo demais! O peixe fugiu');
      return;
    }
    if (this.chop) return;
    const [wx, wy] = this.toWorld(cx, cy);
    // árvore: vai até ela e corta
    const stumps = this.opts.stumps ?? [];
    const ti = TREES.findIndex(([x, y], i) => !stumps.includes(i) && Math.abs(wx - x) < 9 && wy > y - 30 && wy < y + 1);
    if (ti >= 0 && this.opts.onChop) {
      const [x, y] = TREES[ti];
      if (this.opts.lockedFishing) {
        this.floatText(x, y - 32, this.opts.lockedFishing);
        return;
      }
      this.treeTarget = ti;
      this.walkTo([x + (this.guard.x < x ? -6 : 6), y + 3], null);
      return;
    }
    const gd = this.guard;
    if (Math.abs(wx - gd.x) < 7 && wy > gd.y - 22 && wy < gd.y + 3) {
      this.floatText(gd.x, gd.y - 24, 'Perfil');
      this.opts.onGuardian();
      return;
    }
    for (const s of this.sheep)
      if (Math.abs(wx - s.x) < 9 && wy > s.y - 16 && wy < s.y + 3) {
        this.floatText(s.x, s.y - 18, 'Béé!');
        voice('carneirinho');
        s.wait = 1.2;
        s.path = [];
        return;
      }
    const hits = PLACES.filter((p) => wx >= p.hit.x && wx < p.hit.x + p.hit.w && wy >= p.hit.y && wy < p.hit.y + p.hit.h).sort((a, b) => a.hit.w * a.hit.h - b.hit.w * b.hit.h);
    this.treeTarget = null;
    if (hits.length) {
      const pl = hits[0];
      this.tapped.set(pl.id, this.t);
      this.walkTo(pl.door, pl.id);
      return;
    }
    this.walkTo([wx, wy], null);
  }

  private walkTo(to: [number, number], place: PlaceId | null): void {
    const path = findPath(getArt().base, [this.guard.x, this.guard.y], to);
    if (!path) return;
    this.manual = false;
    this.guard.path = path;
    this.target = place;
    const end = path[path.length - 1];
    this.marker = { x: end[0], y: end[1], t: 0 };
  }

  private floatText(wx: number, wy: number, text: string): void {
    const [x, y] = this.toScreen(wx, wy);
    const el = h('div', 'isle-float', text);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  // ---------------- pescar ----------------
  private startFish(): void {
    if (this.opts.lockedFishing) {
      this.floatText(POND.x, POND.y - 12, this.opts.lockedFishing);
      return;
    }
    const ready = this.opts.fishReadyAt ?? 0;
    if (Date.now() < ready) {
      const min = Math.ceil((ready - Date.now()) / 60000);
      this.floatText(POND.x, POND.y - 12, `Os peixes voltam em ${min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` : `${min}min`}`);
      return;
    }
    // vira de frente para a água, de onde quer que tenha chegado
    const gd = this.guard;
    const dx = POND.x - gd.x;
    const dy = POND.y - gd.y;
    if (Math.abs(dx) > Math.abs(dy) * 1.6) {
      gd.dir = 'side';
      gd.flip = dx < 0;
    } else gd.dir = dy < 0 ? 'up' : 'down';
    // a boia cai na água, no lado mais perto do Guardião
    const bx = Math.max(POND.x - POND.rx + 5, Math.min(POND.x + POND.rx - 5, gd.x + (Math.random() - 0.5) * 8));
    const by = POND.y + Math.sign(gd.y - POND.y || 1) * (POND.ry - 4);
    this.fish = { phase: 'cast', t: 0, biteAt: 1.6 + Math.random() * 3, bx, by };
    sfx('shot');
  }

  private tickFish(dt: number): void {
    const f = this.fish;
    if (!f) return;
    f.t += dt;
    if (f.phase === 'cast' && f.t > 0.5) {
      f.phase = 'wait';
      f.t = 0;
      sfx('pop');
    } else if (f.phase === 'wait' && f.t > f.biteAt) {
      f.phase = 'bite';
      f.t = 0;
      sfx('blink');
      const [x, y] = this.toScreen(this.guard.x, this.guard.y - 26);
      this.fishBang = h('div', 'isle-fishbang', '!');
      this.fishBang.style.left = `${x}px`;
      this.fishBang.style.top = `${y}px`;
      this.fxLayer.appendChild(this.fishBang);
    } else if (f.phase === 'bite' && f.t > 0.85) this.endFish(false, 'Escapou... tente de novo');
  }

  private endFish(caught: boolean, msg?: string): void {
    const f = this.fish;
    this.fish = null;
    this.fishBang?.remove();
    this.fishBang = null;
    if (!f) return;
    if (caught) {
      sfx('levelup');
      this.floatText(f.bx, f.by - 8, 'Fisgou!');
      this.splash(f.bx, f.by);
      setTimeout(() => this.opts.onFish?.(), 450);
    } else {
      sfx('poof');
      if (msg) this.floatText(POND.x, POND.y - 12, msg);
    }
  }

  private splash(x: number, y: number): void {
    for (let k = 0; k < 10; k++) this.chips.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 25, t: -1 });
  }

  // ---------------- cortar árvore ----------------
  private tickChop(dt: number): void {
    for (const fl of this.felled) fl.t += dt;
    this.felled = this.felled.filter((fl) => fl.t < 0.9);
    for (const c of this.chips) {
      c.vy += 90 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.t = c.t < 0 ? c.t - dt : c.t + dt;
    }
    this.chips = this.chips.filter((c) => Math.abs(c.t) < 0.6);
    const ch = this.chop;
    if (!ch) return;
    const before = Math.floor(ch.t / 0.42);
    ch.t += dt;
    const after = Math.floor(ch.t / 0.42);
    if (after !== before && after <= 3) {
      sfx('hit');
      const [x, y] = TREES[ch.i];
      for (let k = 0; k < 5; k++) this.chips.push({ x: x + (this.guard.x < x ? -2 : 2), y: y - 6, vx: (Math.random() - 0.5) * 40, vy: -25 - Math.random() * 20, t: 0 });
    }
    if (ch.t >= 1.35) {
      this.chop = null;
      const [x, y] = TREES[ch.i];
      const xp = this.opts.onChop?.(ch.i);
      if (xp === null || xp === undefined) {
        this.floatText(x, y - 32, 'Cansado... volte amanhã');
        return;
      }
      sfx('boom');
      this.felled.push({ i: ch.i, t: 0 });
      this.opts.stumps = [...(this.opts.stumps ?? []), ch.i];
      this.floatText(x, y - 30, `+${xp} XP`);
    }
  }

  private startEnter(id: PlaceId): void {
    sfx(id.startsWith('arena') ? 'portal' : 'pop');
    this.entering = 0.001;
    this.enterId = id;
  }

  // ---------------- plaquinhas: só aparecem quando importam ----------------
  private buildTags(): void {
    this.tagLayer.replaceChildren();
    this.tags.clear();
    for (const pl of PLACES) {
      const lb = this.opts.labels[pl.id];
      if (!lb) continue;
      const kids: HTMLElement[] = [h('b', '', lb.text)];
      if (lb.sub) kids.push(h('small', '', lb.sub));
      const el = h('div', `isle-tag ${lb.dim ? 'dim' : ''} ${pl.id.startsWith('arena') ? 'arena' : ''}`, kids);
      const bang = lb.alert ? h('div', 'isle-bang', '!') : null;
      this.tagLayer.appendChild(el);
      if (bang) this.tagLayer.appendChild(bang);
      this.tags.set(pl.id, { el, bang });
    }
  }

  private placeTags(): void {
    const a = getArt();
    // zoom bem aberto = "modo mapa": todos os nomes aparecem
    const mapMode = this.z < Math.max(this.zMin * 1.3, 2.2);
    for (const pl of PLACES) {
      const tg = this.tags.get(pl.id);
      if (!tg) continue;
      const sp = this.spriteOf(pl, a);
      const top = pl.ay - sp.ay + (pl.id.startsWith('arena') ? 6 : 0);
      const [x, y] = this.toScreen(pl.ax, top);
      const near = Math.hypot(this.guard.x - pl.door[0], this.guard.y - pl.door[1]) < 26;
      const tappedAt = this.tapped.get(pl.id);
      const recent = tappedAt !== undefined && this.t - tappedAt < 3;
      // pescando: a placa do lago sai da frente do Guardião
      const fishing = pl.id === 'lago' && (this.fish !== null || near);
      const show = !fishing && (mapMode || near || recent || this.target === pl.id);
      tg.el.classList.toggle('show', show);
      if (tg.bang) tg.bang.style.visibility = fishing ? 'hidden' : '';
      tg.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
      if (tg.bang) {
        const by = show ? y - 36 : y - 2;
        tg.bang.style.transform = `translate(${Math.round(x)}px, ${Math.round(by)}px) translate(-50%, -100%)`;
      }
    }
  }

  private spriteOf(pl: PlaceDef, a: Art): Sprite {
    switch (pl.id) {
      case 'casa':
        return a.house;
      case 'correio':
        return a.mail[this.opts.mailFlag ? 1 : 0];
      case 'cartas':
        return a.lib;
      case 'missoes':
        return a.board[this.opts.boardAlert ? 1 : 0];
      case 'loja':
        return a.shop;
      case 'poco':
        return a.well;
      case 'expedicao':
        return a.balloon;
      case 'chefao':
        return a.rift;
      case 'arvore':
        return a.xmasTree;
      case 'lago':
        return a.none;
      default:
        return a.portal[this.portalKey(pl.id)];
    }
  }

  private portalKey(id: PlaceId): string {
    const n = Number(id.split('-')[1]);
    return `${n}${this.opts.lockedArenas.includes(n) ? 'L' : ''}`;
  }

  // ---------------- simulação ----------------
  private step(w: Walker, dt: number, speed: number): boolean {
    if (!w.path.length) return false;
    const [tx, ty] = w.path[0];
    const dx = tx - w.x;
    const dy = ty - w.y;
    const d = Math.hypot(dx, dy);
    const mv = speed * dt;
    if (d <= mv) {
      w.x = tx;
      w.y = ty;
      w.path.shift();
    } else {
      w.x += (dx / d) * mv;
      w.y += (dy / d) * mv;
    }
    if (Math.abs(dx) > Math.abs(dy) * 1.1) {
      w.dir = 'side';
      w.flip = dx < 0;
    } else w.dir = dy > 0 ? 'down' : 'up';
    w.walkT += dt;
    return true;
  }

  private tick(dt: number): void {
    this.t += dt;
    const gd = this.guard;
    const moving = this.step(gd, dt, SPEED);
    if (!moving) gd.walkT = 0;
    else if (Math.floor(gd.walkT * 4.5) !== Math.floor((gd.walkT - dt) * 4.5)) sfx('step', 0.1);
    if (!moving && this.target && !this.entering) {
      const id = this.target;
      this.target = null;
      gd.dir = 'up';
      if (id === 'poco') this.floatText(110, 156, '✦ um desejo ✦');
      else if (id === 'lago') this.startFish();
      else this.startEnter(id);
    }
    if (!moving && this.treeTarget !== null && !this.chop) {
      const i = this.treeTarget;
      this.treeTarget = null;
      const [x] = TREES[i];
      gd.dir = 'side';
      gd.flip = gd.x > x;
      this.chop = { i, t: 0 };
    }
    this.tickFish(dt);
    this.tickChop(dt);
    if (this.entering) {
      this.entering += dt;
      const dur = this.enterId?.startsWith('arena') ? 0.55 : 0.3;
      this.fade = Math.max(0, 1 - this.entering / dur);
      if (this.entering >= dur && this.enterId) {
        const id = this.enterId;
        this.enterId = null;
        this.opts.onEnter(id);
      }
    }
    for (const s of this.sheep) {
      if (this.step(s, dt, 9)) continue;
      s.walkT = 0;
      s.wait -= dt;
      if (s.wait <= 0) {
        const ar = SHEEP_AREAS[s.area];
        s.path = [[ar.x + Math.random() * ar.w, ar.y + Math.random() * ar.h]];
        s.wait = 2 + Math.random() * 4;
      }
    }
    if (Math.random() < dt * 1.6) this.smoke.push({ x: 123 + Math.random() * 2, y: 48, t: 0 });
    for (const s of this.smoke) {
      s.t += dt;
      s.y -= dt * 7;
      s.x += dt * (3 + Math.sin(s.t * 2) * 2);
    }
    this.smoke = this.smoke.filter((s) => s.t < 3);
    if (this.marker) {
      this.marker.t += dt;
      if (this.marker.t > 0.7) this.marker = null;
    }
    // câmera: animação de zoom, ou segue o Guardião
    const za = this.zoomAnim;
    if (za) {
      za.t += dt;
      const k = ease(Math.min(1, za.t / za.dur));
      this.z = za.from + (za.to - za.from) * k;
      this.cam.x = za.fx + (za.tx - za.fx) * k;
      this.cam.y = za.fy + (za.ty - za.fy) * k;
      if (za.t >= za.dur) {
        this.z = za.to;
        this.zoomAnim = null;
      }
      this.clampCam();
    } else if (!this.manual && !this.drag) {
      const mapMode = this.z <= this.zMin * 1.05;
      const fx = mapMode ? WW / 2 : gd.x;
      const fy = mapMode ? WH / 2 - 10 : gd.y - 10;
      this.cam.x += (fx - this.cam.x) * Math.min(1, dt * 4);
      this.cam.y += (fy - this.cam.y) * Math.min(1, dt * 4);
      this.clampCam();
    }
  }

  // ---------------- desenho ----------------
  private frame(now: number): void {
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    if (!this.cssW) this.resize();
    if (!this.cssW) return;
    this.tick(dt);
    this.drawWorld();
    this.present();
    this.placeTags();
  }

  /** céu (fixo na tela) + mundo ampliado pelo zoom */
  private present(): void {
    const g = this.g;
    g.imageSmoothingEnabled = false;
    if (this.sky) g.drawImage(this.sky, 0, 0, this.sky.width * 3 * this.dpr, this.sky.height * 3 * this.dpr);
    const s = 3 * this.dpr;
    for (let i = 0; i < 22; i++) {
      if (Math.sin(this.t * (1.3 + (i % 5) * 0.4) + i * 2.1) < 0.75) continue;
      g.fillStyle = i % 3 ? '#e6dcff' : '#fff6c2';
      g.fillRect(Math.floor(((i * 53) % Math.ceil(this.cssW / 3)) * s), Math.floor(((i * 97) % Math.ceil(this.cssH / 3)) * s), s, s);
    }
    const k = this.z * this.dpr;
    const ox = Math.round((this.cssW / 2 - this.cam.x * this.z) * this.dpr);
    const oy = Math.round((this.cssH / 2 - this.cam.y * this.z) * this.dpr);
    g.drawImage(this.world, ox, oy, Math.round(WW * k), Math.round(WH * k));
  }

  private drawWorld(): void {
    const g = this.wg;
    const a = getArt();
    const t = this.t;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, WW, WH);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const span = WW + 90;
    for (let i = 0; i < 3; i++) {
      const x = ((((t * (3 + i) + i * 90) % span) + span) % span) - 45;
      g.drawImage(a.clouds[i], Math.round(x), Math.round(WH - 150 + i * 44));
    }
    g.drawImage(a.base.canvas, 0, 0);

    const items: { y: number; fn: () => void }[] = [];
    const put = (sp: Sprite, x: number, y: number) => g.drawImage(sp.canvas, Math.round(x - sp.ax), Math.round(y - sp.ay));
    for (const pl of PLACES) {
      if (pl.id === 'lago') continue;
      const sp = this.spriteOf(pl, a);
      if (pl.id === 'expedicao') {
        items.push({ y: pl.ay, fn: () => put(sp, pl.ax, pl.ay + Math.round(Math.sin(t * 1.6) * 1.2) - 1) });
        continue;
      }
      if (pl.id.startsWith('arena')) {
        const key = this.portalKey(pl.id);
        items.push({
          y: pl.ay,
          fn: () => {
            g.drawImage(a.swirl[key][Math.floor(t * 9) % 8], Math.round(pl.ax - sp.ax), Math.round(pl.ay - sp.ay));
            put(sp, pl.ax, pl.ay);
          },
        });
      } else items.push({ y: pl.ay, fn: () => put(sp, pl.ax, pl.ay) });
    }
    for (const [x, y] of LAMPS) items.push({ y, fn: () => put(a.lamp, x, y) });
    PORTAL_DECOR.forEach((d, i) => items.push({ y: d.y, fn: () => put(a.decor[i], d.x, d.y) }));
    const stumps = this.opts.stumps ?? [];
    TREES.forEach(([x, y], i) => {
      const fl = this.felled.find((f) => f.i === i);
      if (fl) {
        // tomba para o lado oposto do Guardião
        const dir = this.guard.x < x ? 1 : -1;
        items.push({ y, fn: () => put(a.stump, x, y) });
        items.push({
          y: y + 0.1,
          fn: () => {
            const k = Math.min(1, fl.t / 0.55);
            g.save();
            g.globalAlpha = fl.t > 0.6 ? Math.max(0, 1 - (fl.t - 0.6) / 0.3) : 1;
            g.translate(Math.round(x), Math.round(y - 3));
            g.rotate(dir * k * k * 1.45);
            g.drawImage(a.trees[i].canvas, -a.trees[i].ax, -a.trees[i].ay + 3);
            g.restore();
          },
        });
        return;
      }
      if (stumps.includes(i)) return items.push({ y, fn: () => put(a.stump, x, y) });
      const shake = this.chop?.i === i ? Math.round(Math.sin(this.chop.t * 40) * (this.chop.t % 0.42 < 0.15 ? 1.4 : 0)) : 0;
      items.push({ y, fn: () => put(a.trees[i], x + shake, y) });
    });
    BUSHES.forEach(([x, y], i) => items.push({ y, fn: () => put(a.bushes[i], x, y) }));
    items.push({ y: SIGN[1], fn: () => put(a.sign, SIGN[0], SIGN[1]) });
    items.push({ y: GARDEN.y + GARDEN.h, fn: () => g.drawImage(a.fence.canvas, GARDEN.x - 1, GARDEN.y - 1) });
    for (const s of this.sheep) {
      const f = s.walkT > 0 ? Math.floor(s.walkT * 6) % 4 : 0;
      const img = unitFrame('carneirinho', 'player', s.walkT > 0 ? 'walk' : 'idle', f, s.flip, INK);
      items.push({ y: s.y, fn: () => g.drawImage(img, Math.round(s.x - img.width / 2), Math.round(s.y - img.height + 3)) });
    }
    const gd = this.guard;
    const gf = gd.walkT > 0 ? Math.floor(gd.walkT * 9) % 4 : -1;
    const gimg = guardianFrame(this.opts.look, gd.dir, gf, gd.flip);
    items.push({
      y: gd.y,
      fn: () => {
        if (this.fade <= 0) return;
        const portal = this.enterId?.startsWith('arena') && this.entering > 0;
        g.save();
        g.globalAlpha = this.fade;
        if (portal) {
          const k = Math.max(0.1, this.fade);
          const w = Math.round(gimg.width * k);
          const hh = Math.round(gimg.height * k);
          g.drawImage(gimg, Math.round(gd.x - w / 2), Math.round(gd.y - 8 - hh / 2 - (1 - k) * 6), w, hh);
        } else {
          g.fillStyle = 'rgba(8,5,20,0.35)';
          g.fillRect(Math.round(gd.x - 4), Math.round(gd.y), 9, 2);
          g.drawImage(gimg, Math.round(gd.x - G_FEET[0]), Math.round(gd.y - G_FEET[1]));
        }
        g.restore();
      },
    });
    // machadinho na mão enquanto corta
    if (this.chop) {
      const sw = this.chop.t % 0.42 < 0.15;
      const side = gd.flip ? -1 : 1;
      items.push({
        y: gd.y + 0.2,
        fn: () => {
          const hx = Math.round(gd.x + side * 4);
          const hy = Math.round(gd.y - 9);
          const tx = hx + side * (sw ? 5 : 2);
          const ty = hy + (sw ? 1 : -5);
          g.fillStyle = '#8a5a3c';
          for (let k = 0; k <= 4; k++) g.fillRect(Math.round(hx + ((tx - hx) * k) / 4), Math.round(hy + ((ty - hy) * k) / 4), 1, 1);
          g.fillStyle = '#d8e0f0';
          g.fillRect(tx - 1, ty - 1, 3, 2);
          g.fillStyle = '#140c22';
          g.fillRect(tx - 1, ty + 1, 3, 1);
        },
      });
    }
    items.sort((p, q) => p.y - q.y);
    for (const it of items) it.fn();
    // vara, linha e boia
    const fs = this.fish;
    if (fs) {
      const rx = Math.round(gd.x + 5);
      const ry = Math.round(gd.y - 20);
      g.fillStyle = '#8a5a3c';
      for (let k = 0; k < 6; k++) g.fillRect(Math.round(gd.x + 2 + k * 0.5), Math.round(gd.y - 10 - k * 1.7), 1, 1);
      const k = fs.phase === 'cast' ? Math.min(1, fs.t / 0.5) : 1;
      const bob = fs.phase === 'bite' ? 2 : Math.round(Math.sin(this.t * 3) * 0.6);
      const bx = Math.round(rx + (fs.bx - rx) * k);
      const by = Math.round(ry + (fs.by - ry) * k - Math.sin(k * Math.PI) * 12 + (k >= 1 ? bob : 0));
      g.fillStyle = 'rgba(230,220,255,0.7)';
      const n = 14;
      for (let q = 1; q < n; q++) {
        const u = q / n;
        const sag = k >= 1 ? Math.sin(u * Math.PI) * 3 : 0;
        g.fillRect(Math.round(rx + (bx - rx) * u), Math.round(ry + (by - ry) * u + sag), 1, 1);
      }
      g.fillStyle = '#ff4a5a';
      g.fillRect(bx - 1, by - 1, 2, 1);
      g.fillStyle = '#ffffff';
      g.fillRect(bx - 1, by, 2, 1);
      if (k >= 1) {
        // ondinhas
        const r = fs.phase === 'bite' ? 3 + ((this.t * 12) % 3) : 2 + Math.sin(this.t * 2);
        g.fillStyle = 'rgba(200,216,255,0.8)';
        g.fillRect(Math.round(bx - r - 1), by + 1, 1, 1);
        g.fillRect(Math.round(bx + r), by + 1, 1, 1);
      }
    }
    for (const c of this.chips) {
      g.fillStyle = c.t < 0 ? '#c8d8ff' : '#c8a27a';
      g.fillRect(Math.round(c.x), Math.round(c.y), 1, 1);
    }

    for (const s of this.smoke) {
      g.globalAlpha = Math.max(0, 0.7 - s.t * 0.23);
      g.fillStyle = '#8a7ab8';
      const r = s.t < 1 ? 1 : 2;
      g.fillRect(Math.round(s.x - r / 2), Math.round(s.y - r / 2), r + 1, r + 1);
    }
    g.globalAlpha = 1;
    if (this.marker) {
      const m = this.marker;
      const r = Math.round(2 + m.t * 6);
      g.fillStyle = '#ffe27a';
      g.globalAlpha = 1 - m.t / 0.7;
      for (const [dx, dy] of [[-r, 0], [r, 0], [0, -r * 0.6], [0, r * 0.6]]) g.fillRect(Math.round(m.x + dx), Math.round(m.y + dy), 1, 1);
      g.globalAlpha = 1;
    }
    if (NATAL) {
      // pisca-pisca no beiral da casa e neve caindo
      const LIGHTS = ['#ff4a5a', '#ffe27a', '#7ae0ff', '#9aff8a'];
      for (let i = 0; i < 14; i++) {
        const on = Math.floor(t * 2.5 + i) % 3 !== 0;
        g.fillStyle = on ? LIGHTS[i % 4] : '#3a2a48';
        g.fillRect(86 + i * 3.5, 74 + (i % 2), 1, 1);
      }
      g.fillStyle = '#f4f8ff';
      for (let i = 0; i < 70; i++) {
        const sx = (i * 47.3 + Math.sin(t * 0.8 + i) * 6 + t * 4) % WW;
        const sy = (i * 31.7 + t * (10 + (i % 5) * 3)) % WH;
        g.fillRect(Math.round(sx), Math.round(sy), i % 7 === 0 ? 2 : 1, 1);
      }
    }
    if (Math.sin(t * 2.3) > 0.4) {
      g.fillStyle = '#c8d8ff';
      g.fillRect(POND.x - 8 + Math.round(Math.sin(t) * 4), POND.y + 3, 2, 1);
    }
    for (const f of this.flies) {
      const x = f.x + Math.sin(t * 0.7 + f.ph) * 8;
      const y = f.y + Math.cos(t * 0.5 + f.ph * 1.3) * 6;
      if (Math.sin(t * 2 + f.ph * 3) < -0.3) continue;
      g.fillStyle = '#d8ff8a';
      g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }

    g.globalCompositeOperation = 'lighter';
    const flick = 0.85 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.04;
    g.globalAlpha = flick;
    for (const [x, y] of LAMPS) g.drawImage(a.lightLamp, Math.round(x - 15), Math.round(y - 19));
    g.globalAlpha = 0.8 + Math.sin(t * 3) * 0.15;
    for (const pl of PLACES) if (pl.id.startsWith('arena')) g.drawImage(a.lightPortal[pl.id === 'arena-1' ? 0 : 1], pl.ax - 18, pl.ay - 30);
    g.globalAlpha = 0.6 + Math.sin(t * 5) * 0.25;
    g.drawImage(a.lightPortal[1], 110 - 18, 246 - 18);
    if (this.fade > 0) {
      g.globalAlpha = flick * this.fade;
      g.drawImage(a.lightWarm, Math.round(gd.x - 20), Math.round(gd.y - 26));
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 0.92;
    g.drawImage(a.clouds[3], Math.round(((t * 6 + 30) % span) - 45), WH - 22);
    g.drawImage(a.clouds[2], Math.round(((t * 4.5 + 120) % span) - 45), WH - 10);
    g.globalAlpha = 1;
  }
}
