// Valores iniciais do GDD (seção 3). Todos a ajustar em playtest.

/** colunas do campo (era 9; 11 dá espaço para atacar pelos lados sem embolar) */
export const BOARD_W = 11;
export const BOARD_H = 16;
export const MID = BOARD_H / 2;

/** duração de cada rodada (Sonho, depois Pesadelo) */
export const ROUND_TIME = 90;
export const DOUBLE_ENERGY_AT = ROUND_TIME - 45;
/** bônus de Apagão: pontos extras por apagar a Lamparina inimiga */
export const KO_BONUS = 1000;

export const ENERGY_MAX = 10;
export const ENERGY_START = 7;
export const ENERGY_REGEN = 1 / 2.4;

export const LAMP_HP = 3000;
export const LAMP_RADIUS = 1.1;
export const LAMP_RANGE = 6;
export const LAMP_DAMAGE = 70;
export const LAMP_INTERVAL = 1;
export const LAMP_Y = { player: BOARD_H - 2, enemy: 2 } as const;

/** distância em que uma tropa se distrai com um inimigo (menor = as colunas não se misturam tanto) */
export const AGGRO_RANGE = 3.6;
export const DEPLOY_TIME = 1;
export const SPELL_LAMP_FACTOR = 0.4;
/** tempo de voo do feitiço arremessado até cair no alvo */
export const SPELL_TRAVEL = 0.5;
export const BLINK_DISTANCE = 2;

export const SPEED = {
  lenta: 0.7,
  media: 1.0,
  rapida: 1.4,
  muitoRapida: 2.0,
} as const;

export const HAND_SIZE = 4;
export const DECK_SIZE = 6;

/** Pesadelo: as luzes apagam de tempos em tempos (as Lamparinas param de atirar no escuro) */
export const DARK_FIRST = 20;
export const DARK_EVERY = 22;
export const DARK_WARN = 1.6;
export const DARK_LEN = 3.5;
