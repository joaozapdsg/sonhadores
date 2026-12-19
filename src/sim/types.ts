export type Layer = 'sonho' | 'pesadelo';
export type Side = 'player' | 'enemy';
export type CardLayer = Layer | 'lucida';
export type Rarity = 'comum' | 'rara' | 'epica' | 'lendaria';

export type Ability =
  | 'energyOnKill' // +1 Sono ao abater uma tropa
  | 'blinkOnFirstHit' // ignora o 1º golpe e salta 2 casas à frente
  | 'deployAnywhere' // pode ser solto em qualquer ponto do campo
  | 'stealth' // invisível até o primeiro ataque
  | 'slowImmune'; // imune a lentidão e sono

export interface TroopStats {
  count: number;
  hp: number;
  damage: number;
  /** casas por segundo (0 = construção parada) */
  speed: number;
  /** alcance de ataque, em casas, medido de borda a borda */
  range: number;
  attackInterval: number;
  radius: number;
  flying: boolean;
  targetsAir: boolean;
  lampOnly?: boolean;
  splashRadius?: number;
  kamikaze?: boolean;
  /** construções: perdem vida até sumir após N segundos */
  lifetime?: number;
  /** cada golpe deixa o alvo mais lento */
  slowOnHit?: { mul: number; dur: number };
  /** vida recuperada por segundo */
  regen?: number;
}

export interface SpellStats {
  damage: number;
  radius: number;
  /** empurra os inimigos atingidos em direção à própria Lamparina deles */
  knockback?: number;
  slow?: { mul: number; dur: number };
  /** adormece (não anda nem ataca) por N segundos */
  sleep?: number;
}

/** Lúcidas: o que muda dependendo da rodada em que a carta está */
export interface LayerMod {
  text: string;
  abilities?: Ability[];
  troop?: Partial<TroopStats>;
  spell?: Partial<SpellStats>;
}

export interface CardDef {
  id: string;
  name: string;
  layer: CardLayer;
  rarity: Rarity;
  cost: number;
  color: number;
  description: string;
  /** frase de ambientação no verso da carta */
  flavor?: string;
  troop?: TroopStats;
  spell?: SpellStats;
  abilities?: Ability[];
  layerMods?: Partial<Record<Layer, LayerMod>>;
}

export interface ArenaDef {
  id: number;
  name: string;
  rule: string;
  /** rodadas da partida, em ordem */
  rounds: Layer[];
  trophies: number;
}

export interface Unit {
  kind: 'unit';
  id: number;
  side: Side;
  layer: Layer;
  card: CardDef;
  troop: TroopStats;
  abilities: Ability[];
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  flying: boolean;
  deploy: number;
  cooldown: number;
  blinked: boolean;
  hidden: boolean;
  slowT: number;
  slowMul: number;
  sleepT: number;
  age: number;
}

export interface Lamp {
  kind: 'lamp';
  side: Side;
  layer: Layer;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  cooldown: number;
}

export type EffectKind = 'cast' | 'spell' | 'shot' | 'boom' | 'blink' | 'web' | 'zzz';

export interface Effect {
  kind: EffectKind;
  layer: Layer;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  ttl: number;
  maxTtl: number;
  color: number;
  /** carta que gerou o efeito (feitiços têm animação própria) */
  cardId?: string;
}

export type Winner = Side | 'draw';
