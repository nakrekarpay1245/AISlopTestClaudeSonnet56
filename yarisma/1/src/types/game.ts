export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type GamePhase = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAMEOVER';

export type GameMode = 'KILN' | 'CLASSIC';

export interface GridPoint {
  x: number;
  y: number;
}

export interface Fruit {
  x: number;
  y: number;
  kind: 'PERSIMMON' | 'LOTUS';
  spawnedAt: number; // ms elapsed in game time
  expiresAt: number | null; // null for persimmon, ms timestamp for lotus
  pulsePhase: number;
}

export interface Monolith {
  x: number;
  y: number;
  spawnedAt: number;
  activeAt: number; // telegraph ends and becomes solid
  runeSeed: number;
}

export interface DigestPulse {
  progress: number; // 0 (head) -> 1 (tail)
  speed: number;
  intensity: number;
}

export interface GoldVein {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
  alpha: number;
  targetAlpha: number;
  width: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  glow: boolean;
  drag: number;
}

export interface PorcelainShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  size: number;
  vertices: { x: number; y: number }[];
  fill: string;
  goldEdge: boolean;
  life: number;
  maxLife: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface DustMote {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

export interface StageConfig {
  index: number;
  roman: string;
  name: string;
  minFruits: number;
  tickMs: number;
  monolithPairs: number; // number of symmetric monolith pairs (total = pairs * 2)
  boardBase: string;
  boardAccent: string;
  tileStroke: string;
  veinTint: string;
  porcelainBody: string;
  porcelainHighlight: string;
}

export interface GameState {
  phase: GamePhase;
  mode: GameMode;
  cols: number;
  rows: number;

  // Snake grid state
  snake: GridPoint[];
  prevSnake: GridPoint[];
  dir: Direction;
  dirQueue: Direction[];
  pendingGrowth: number;

  // Timing & speed
  elapsedMs: number;
  tickAccumulatorMs: number;
  currentTickMs: number;
  isSurging: boolean;
  gameOverAtMs: number;

  // Scoring & combo
  score: number;
  bestScore: number;
  isNewBest: boolean;
  fruitsEaten: number;
  combo: number; // 1..5
  comboTimerMs: number;
  comboWindowMs: number;
  stageIndex: number;

  // Entities
  persimmon: Fruit;
  lotus: Fruit | null;
  monoliths: Monolith[];
  nextLotusAtMs: number;

  // Visual FX
  digestPulses: DigestPulse[];
  veins: GoldVein[];
  particles: Particle[];
  shards: PorcelainShard[];
  shockwaves: Shockwave[];
  floatingTexts: FloatingText[];
  cracklePaths: { points: { x: number; y: number }[] }[];
  shakeMagnitude: number;
  deathImpactPos: GridPoint | null;
  tongueTimer: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  length: number;
  fruitsEaten: number;
  combo: number;
  comboProgress: number; // 0..1
  stageIndex: number;
  stageRoman: string;
  stageName: string;
  isSurging: boolean;
}
