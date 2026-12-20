// Som do jogo, todo sintetizado (Web Audio): efeitos, vozes dos bonecos e música de caixinha.
// O áudio só liga depois do primeiro toque (regra dos navegadores).

type Wave = OscillatorType;

const PREF_KEY = 'sonhadores.audio';
interface Prefs {
  music: boolean;
  sfx: boolean;
}
let prefs: Prefs = { music: true, sfx: true };
try {
  prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') };
} catch {
  /* padrão */
}

let ctx: AudioContext | null = null;
let master: GainNode;
let sfxBus: GainNode;
let musicBus: GainNode;
let noiseBuf: AudioBuffer;

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.7;
  master.connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = prefs.sfx ? 0.55 : 0;
  sfxBus.connect(master);
  musicBus = ctx.createGain();
  musicBus.gain.value = prefs.music ? 0.32 : 0;
  musicBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** liga o áudio no primeiro toque em qualquer lugar */
export function installAudioUnlock(): void {
  const unlock = () => {
    const c = ensure();
    if (c && c.state === 'suspended') void c.resume();
    if (pendingMusic) playMusic(pendingMusic);
  };
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  // clique dos botões da interface
  window.addEventListener(
    'click',
    (e) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest('button')) sfx('click');
    },
    { capture: true },
  );
}

export function getPrefs(): Prefs {
  return { ...prefs };
}
export function setPrefs(p: Partial<Prefs>): void {
  prefs = { ...prefs, ...p };
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {
    /* sem armazenamento */
  }
  if (!ctx) return;
  sfxBus.gain.setTargetAtTime(prefs.sfx ? 0.55 : 0, ctx.currentTime, 0.05);
  musicBus.gain.setTargetAtTime(prefs.music ? 0.32 : 0, ctx.currentTime, 0.05);
}

// ---------------- síntese ----------------

interface ToneOpts {
  type?: Wave;
  vol?: number;
  at?: number;
  attack?: number;
  slide?: number;
  vibrato?: number;
  bus?: GainNode;
  detune?: number;
}
function tone(freq: number, dur: number, o: ToneOpts = {}): void {
  const c = ctx;
  if (!c) return;
  const t = c.currentTime + (o.at ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + dur);
  if (o.detune) osc.detune.value = o.detune;
  if (o.vibrato) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 7;
    lg.gain.value = o.vibrato;
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  const v = o.vol ?? 0.3;
  const a = o.attack ?? 0.008;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(o.bus ?? sfxBus);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur: number, o: { vol?: number; at?: number; freq?: number; q?: number; type?: BiquadFilterType; sweepTo?: number } = {}): void {
  const c = ctx;
  if (!c) return;
  const t = c.currentTime + (o.at ?? 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.frequency.setValueAtTime(o.freq ?? 1200, t);
  if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, t + dur);
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  g.gain.setValueAtTime(o.vol ?? 0.25, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

const N = (semi: number) => 440 * Math.pow(2, (semi - 9) / 12); // 0 = dó central

// ---------------- catálogo de efeitos ----------------

const SFX: Record<string, () => void> = {
  click: () => tone(1400, 0.05, { type: 'square', vol: 0.05 }),
  pick: () => tone(700, 0.08, { type: 'triangle', vol: 0.12, slide: 1100 }),
  play: () => {
    noise(0.12, { freq: 900, vol: 0.12, sweepTo: 300 });
    tone(330, 0.15, { type: 'triangle', vol: 0.15, slide: 160 });
  },
  hit: () => noise(0.06, { freq: 2200, vol: 0.09, q: 2 }),
  slash: () => noise(0.09, { freq: 3000, vol: 0.1, sweepTo: 900, q: 3 }),
  shot: () => tone(1200, 0.08, { type: 'sine', vol: 0.06, slide: 700 }),
  lampHit: () => {
    tone(220, 0.12, { type: 'square', vol: 0.06, slide: 140 });
    noise(0.08, { freq: 600, vol: 0.08 });
  },
  boom: () => {
    noise(0.5, { freq: 400, vol: 0.3, type: 'lowpass', sweepTo: 80 });
    tone(110, 0.4, { type: 'sine', vol: 0.3, slide: 40 });
  },
  poof: () => noise(0.25, { freq: 1500, vol: 0.12, sweepTo: 4000, q: 0.7 }),
  pop: () => tone(520, 0.1, { type: 'sine', vol: 0.12, slide: 900 }),
  heal: () => [0, 4, 7, 12].forEach((s, i) => tone(N(24 + s), 0.25, { type: 'sine', vol: 0.08, at: i * 0.05 })),
  steal: () => tone(600, 0.25, { type: 'sine', vol: 0.12, slide: 150 }),
  blink: () => tone(900, 0.12, { type: 'sine', vol: 0.1, slide: 1800 }),
  web: () => noise(0.15, { freq: 5000, vol: 0.05, q: 5 }),
  apagao: () => {
    noise(1.2, { freq: 300, vol: 0.4, type: 'lowpass', sweepTo: 40 });
    [0, -5, -10].forEach((s, i) => tone(N(-12 + s), 0.9, { type: 'sawtooth', vol: 0.08, at: i * 0.12 }));
  },
  round: () => [0, 7, 12].forEach((s, i) => tone(N(12 + s), 0.6, { type: 'triangle', vol: 0.12, at: i * 0.09 })),
  coin: () => {
    tone(N(31), 0.08, { type: 'square', vol: 0.06 });
    tone(N(36), 0.2, { type: 'square', vol: 0.06, at: 0.07 });
  },
  charge: () => tone(200, 1.05, { type: 'sawtooth', vol: 0.07, slide: 1600, attack: 0.6 }),
  levelup: () => {
    [0, 4, 7, 12, 16].forEach((s, i) => tone(N(19 + s), 0.35, { type: 'square', vol: 0.06, at: i * 0.07 }));
    noise(0.6, { freq: 6000, vol: 0.08, q: 0.5 });
  },
  victory: () => [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(N(12 + s), i === 6 ? 0.8 : 0.18, { type: 'square', vol: 0.07, at: i * 0.12 })),
  defeat: () => [7, 3, 0, -5].forEach((s, i) => tone(N(s), 0.4, { type: 'triangle', vol: 0.1, at: i * 0.22, slide: N(s) * 0.97 })),
  pillowShake: () => noise(0.12, { freq: 700, vol: 0.08, q: 0.8 }),
  pillowBurst: () => {
    noise(0.4, { freq: 2500, vol: 0.18, sweepTo: 600 });
    [0, 7, 12, 19].forEach((s, i) => tone(N(24 + s), 0.3, { type: 'sine', vol: 0.08, at: 0.1 + i * 0.05 }));
  },
  step: () => noise(0.04, { freq: 500, vol: 0.04, q: 1.5 }),
  portal: () => tone(300, 0.6, { type: 'sine', vol: 0.15, slide: 1200, vibrato: 30 }),
  heartbeat: () => {
    tone(60, 0.18, { type: 'sine', vol: 0.4 });
    tone(55, 0.2, { type: 'sine', vol: 0.3, at: 0.22 });
  },
  flicker: () => noise(0.05, { freq: 4000, vol: 0.06, q: 6 }),
  dark: () => tone(80, 1.2, { type: 'sawtooth', vol: 0.06, slide: 50 }),
  rip: () => noise(0.9, { freq: 1800, vol: 0.2, sweepTo: 200, q: 1.5 }),
};

/** vozes dos bonecos ao entrar em campo */
const VOICES: Record<string, () => void> = {
  carneirinho: () => tone(520, 0.35, { type: 'sawtooth', vol: 0.06, vibrato: 25, slide: 470 }),
  cavaleiro: () => {
    tone(330, 0.08, { type: 'square', vol: 0.07 });
    tone(440, 0.14, { type: 'square', vol: 0.07, at: 0.08 });
  },
  fada: () => [0, 4, 7, 12].forEach((s, i) => tone(N(31 + s), 0.15, { type: 'sine', vol: 0.06, at: i * 0.04 })),
  chuva: () => [0, 5, 9, 12, 16].forEach((s, i) => tone(N(28 + s), 0.3, { type: 'sine', vol: 0.06, at: i * 0.06 })),
  caixa: () => [0, 4, 7, 4, 12].forEach((s, i) => tone(N(24 + s), 0.25, { type: 'triangle', vol: 0.07, at: i * 0.1 })),
  aviao: () => noise(0.5, { freq: 800, vol: 0.12, sweepTo: 3000, q: 2 }),
  soldadinho: () => tone(880, 0.05, { type: 'square', vol: 0.04 }),
  dentes: () => [0, 0.06, 0.12].forEach((at) => noise(0.03, { freq: 3500, vol: 0.08, q: 4, at })),
  grito: () => {
    noise(0.8, { freq: 1400, vol: 0.25, sweepTo: 500, q: 3 });
    tone(700, 0.7, { type: 'sawtooth', vol: 0.07, slide: 300, vibrato: 40 });
  },
  monstro: () => {
    tone(70, 0.6, { type: 'sawtooth', vol: 0.12, vibrato: 8, slide: 55 });
    noise(0.5, { freq: 300, vol: 0.12, type: 'lowpass' });
  },
  aranha: () => noise(0.4, { freq: 5000, vol: 0.08, q: 2, sweepTo: 3000 }),
  sombra: () => tone(300, 0.4, { type: 'sine', vol: 0.12, slide: 80 }),
  boneca: () => [0, 1, 0].forEach((s, i) => tone(N(26 + s), 0.3, { type: 'triangle', vol: 0.05, at: i * 0.12, detune: -30 })),
  caquinho: () => tone(2400, 0.05, { type: 'square', vol: 0.03 }),
  gato: () => tone(600, 0.35, { type: 'sine', vol: 0.1, slide: 900, vibrato: 15 }),
  sonambulo: () => tone(260, 0.8, { type: 'sine', vol: 0.1, slide: 140 }),
  areia: () => noise(0.7, { freq: 6000, vol: 0.08, q: 0.6, sweepTo: 2000 }),
  ursinho: () => tone(180, 0.45, { type: 'sine', vol: 0.12, slide: 150, vibrato: 6 }),
  estrela: () => [0, 7, 14].forEach((s, i) => tone(N(31 + s), 0.25, { type: 'sine', vol: 0.07, at: i * 0.05 })),
  pipa: () => noise(0.45, { freq: 1200, vol: 0.09, sweepTo: 2600, q: 1.5 }),
  rena: () => [0, 0.09, 0.18, 0.27].forEach((at, i) => tone(N(36 + (i % 2) * 4), 0.18, { type: 'triangle', vol: 0.05, at })),
  bonecoNeve: () => noise(0.25, { freq: 3500, vol: 0.12, q: 0.8, sweepTo: 1500 }),
  morcego: () => tone(2600, 0.08, { type: 'square', vol: 0.03, slide: 3400 }),
  morceguinho: () => tone(2800, 0.06, { type: 'square', vol: 0.025, slide: 3600 }),
  palhaco: () => {
    tone(200, 0.35, { type: 'square', vol: 0.06, slide: 700, vibrato: 30 });
    tone(330, 0.2, { type: 'sawtooth', vol: 0.05, at: 0.3 });
  },
  fantasma: () => tone(420, 0.9, { type: 'sine', vol: 0.09, vibrato: 18, slide: 300 }),
  lobo: () => tone(300, 1.0, { type: 'sawtooth', vol: 0.05, slide: 620, vibrato: 10, attack: 0.3 }),
  presente: () => [0, 1, 0].forEach((s, i) => tone(N(30 + s), 0.3, { type: 'triangle', vol: 0.05, at: i * 0.15, detune: -40 })),
};

const lastAt = new Map<string, number>();
/** toca um efeito, sem repetir o mesmo em menos de `gap` segundos */
export function sfx(name: string, gap = 0.05): void {
  const c = ensure();
  if (!c || !prefs.sfx || c.state !== 'running') return;
  const now = c.currentTime;
  if ((lastAt.get(name) ?? -1) > now - gap) return;
  lastAt.set(name, now);
  SFX[name]?.();
}
export function voice(cardId: string): void {
  const c = ensure();
  if (!c || !prefs.sfx || c.state !== 'running') return;
  const k = `v:${cardId}`;
  if ((lastAt.get(k) ?? -1) > c.currentTime - 0.25) return;
  lastAt.set(k, c.currentTime);
  (VOICES[cardId] ?? SFX.pop)();
}

// ---------------- música: trilhas CC0 (OpenGameArt) em loop, com transição suave ----------------
// sonho.mp3 = "Ambient Relaxing Loop" (isaiah658, CC0); pesadelo.mp3 = "Insistent Background Loop" (yd, CC0)

export type Track = 'ilha' | 'sonho' | 'pesadelo';
const TRACKS: Record<Track, { file: string; vol: number }> = {
  ilha: { file: 'audio/sonho.mp3', vol: 0.9 },
  sonho: { file: 'audio/sonho.mp3', vol: 0.55 },
  pesadelo: { file: 'audio/pesadelo.mp3', vol: 0.8 },
};
let pendingMusic: Track | null = null;
const buffers = new Map<string, Promise<AudioBuffer>>();
let playing: { file: string; src: AudioBufferSourceNode; gain: GainNode } | null = null;
let wanted: Track | null = null;

function load(file: string): Promise<AudioBuffer> {
  let b = buffers.get(file);
  if (!b) {
    const c = ensure()!;
    b = fetch(`${import.meta.env.BASE_URL}${file}`)
      .then((r) => r.arrayBuffer())
      .then((ab) => c.decodeAudioData(ab));
    buffers.set(file, b);
  }
  return b;
}

function fadeOut(p: { src: AudioBufferSourceNode; gain: GainNode }, sec: number): void {
  const c = ctx!;
  p.gain.gain.cancelScheduledValues(c.currentTime);
  p.gain.gain.setValueAtTime(p.gain.gain.value, c.currentTime);
  p.gain.gain.linearRampToValueAtTime(0, c.currentTime + sec);
  p.src.stop(c.currentTime + sec + 0.05);
}

export function playMusic(track: Track): void {
  pendingMusic = track;
  wanted = track;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = TRACKS[track];
  if (playing && playing.file === t.file) {
    // mesma faixa: só ajusta o volume
    playing.gain.gain.setTargetAtTime(t.vol, c.currentTime, 0.5);
    playing.src.playbackRate.setTargetAtTime(1, c.currentTime, 0.2);
    return;
  }
  void load(t.file).then((buf) => {
    if (wanted !== track) return;
    if (playing) fadeOut(playing, 1.2);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, c.currentTime);
    gain.gain.linearRampToValueAtTime(t.vol, c.currentTime + 1.5);
    src.connect(gain).connect(musicBus);
    src.start();
    playing = { file: t.file, src, gain };
  });
}

export function stopMusic(): void {
  wanted = null;
  pendingMusic = null;
  if (playing && ctx) fadeOut(playing, 0.6);
  playing = null;
}

/** a música "derrete": desacelera, fica grave e some (virada para o Pesadelo) */
export function meltMusic(seconds: number): void {
  const c = ctx;
  if (!c || !playing) return;
  playing.src.playbackRate.cancelScheduledValues(c.currentTime);
  playing.src.playbackRate.setValueAtTime(1, c.currentTime);
  playing.src.playbackRate.linearRampToValueAtTime(0.45, c.currentTime + seconds);
  fadeOut(playing, seconds);
  playing = null;
  wanted = null;
}
