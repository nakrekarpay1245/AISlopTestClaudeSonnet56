export const GRID = 21;

export type Point = { x: number; y: number };
export type Dir = 'up' | 'down' | 'left' | 'right';
export type GameState = 'menu' | 'playing' | 'paused' | 'dead';
export type FoodKind = 'star' | 'supernova';

export const DIRS: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const OPPOSITE: Record<Dir, Dir> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export interface Food {
  x: number;
  y: number;
  kind: FoodKind;
  spawnTime: number;
  ttl: number; // seconds remaining for supernova, Infinity for star
}

export interface Particle {
  x: number; // grid units
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number; // grid units
  color: string;
  drag: number;
  glow: boolean;
}

export interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
  scale: number;
}

export interface HudSnapshot {
  state: GameState;
  score: number;
  best: number;
  stars: number;
  combo: number;
  stage: number;
  stageName: string;
  length: number;
  elapsed: number;
  bestCombo: number;
  isNewRecord: boolean;
  muted: boolean;
  banner: string;
}

export interface Layout {
  width: number;
  height: number;
  boardPx: number;
  cell: number;
  boardLeft: number;
  boardTop: number;
  cx: number;
  cy: number;
  ringRadius: number;
  compact: boolean;
}

export const STAGE_NAMES = [
  'ŞAFAK ÖNCESİ',
  'YILDIZ DOĞUŞU',
  'GÖK KUBBESİ',
  'KIZIL TUTULMA',
  'SONSUZLUK',
];

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function stageForStars(stars: number): number {
  return Math.min(Math.floor(stars / 5), 6);
}

export function stageName(stage: number): string {
  return STAGE_NAMES[Math.min(stage, STAGE_NAMES.length - 1)];
}

export function tickForStage(stage: number): number {
  // ms per grid step; smooth gentle acceleration
  return Math.max(80, 150 - stage * 10);
}
