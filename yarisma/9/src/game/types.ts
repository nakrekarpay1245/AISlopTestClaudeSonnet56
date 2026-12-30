export type GameStatus =
  | 'menu'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'upgrade'
  | 'gameover'
  | 'victory';

export type GameMode = 'voyage' | 'endless';
export type Point = { x: number; y: number };
export type SnakePoint = Point & { ox: number; oy: number };
export type Direction = 'up' | 'down' | 'left' | 'right';

export type EnemyKind = 'hunter' | 'mine' | 'turret';
export type Enemy = {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  px: number;
  py: number;
  dir: Direction;
  spawn: number;
  timer: number;
  state: 'idle' | 'armed' | 'blast' | 'aim';
  targetX: number;
  targetY: number;
  trail: Point[];
};

export type Projectile = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  hue: 'red' | 'violet';
};

export type Food = Point & {
  kind: 'lumen' | 'surge';
  born: number;
  ttl: number;
};

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  drag: number;
  kind: 'dot' | 'line' | 'ring';
};

export type Pulse = { x: number; y: number; age: number; duration: number; radius: number };

export type BossPhase =
  | 'intro'
  | 'lineTell'
  | 'lineFire'
  | 'radialTell'
  | 'recover'
  | 'vulnerable'
  | 'stagger';

export type Boss = {
  name: string;
  title: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  phase: BossPhase;
  timer: number;
  cycle: number;
  axis: 'row' | 'col' | 'cross';
  lane: number;
  lane2: number;
  final: boolean;
  hitFlash: number;
};

export type UpgradeId =
  | 'resonance'
  | 'battery'
  | 'membrane'
  | 'metabolism'
  | 'predator'
  | 'afterglow'
  | 'swift'
  | 'harvest';

export type Upgrade = {
  id: UpgradeId;
  name: string;
  description: string;
  detail: string;
  max: number;
};

export type UiSnapshot = {
  status: GameStatus;
  mode: GameMode;
  stage: number;
  depth: number;
  stageName: string;
  stageSubtitle: string;
  score: number;
  best: number;
  newRecord: boolean;
  food: number;
  totalFood: number;
  quota: number;
  combo: number;
  comboTime: number;
  energy: number;
  maxEnergy: number;
  pulseReady: boolean;
  length: number;
  elapsed: number;
  shield: number;
  bossName: string;
  bossTitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossVulnerable: boolean;
  objective: string;
  upgrades: Upgrade[];
  upgradeStacks: Partial<Record<UpgradeId, number>>;
  deathCause: string;
  muted: boolean;
  skin: string;
  unlockedSkins: string[];
  newUnlock: string;
  countdown: number;
  notice: string;
  noticeKey: number;
};

export const GRID_W = 40;
export const GRID_H = 24;

export const DIRS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export const UPGRADES: Upgrade[] = [
  {
    id: 'resonance',
    name: 'Geniş Yankı',
    description: 'Darbe alanı %22 genişler.',
    detail: 'Avcıları ve mermileri daha uzaktan söndürür.',
    max: 3,
  },
  {
    id: 'battery',
    name: 'Derin Akü',
    description: 'Azami yankı yükü +1.',
    detail: 'Art arda daha fazla darbe depolar.',
    max: 2,
  },
  {
    id: 'membrane',
    name: 'Faz Zarı',
    description: 'Her katmanda bir çarpışmayı yutar.',
    detail: 'Kurtarılırken dört segment kaybedersin.',
    max: 2,
  },
  {
    id: 'metabolism',
    name: 'Hızlı Sindirim',
    description: 'Birleşme süresi +1,5 saniye.',
    detail: 'Işıkları art arda toplayıp çarpanı büyütmek kolaylaşır.',
    max: 3,
  },
  {
    id: 'predator',
    name: 'Avcı İçgüdüsü',
    description: 'Avcı söndürme puanı iki katına çıkar.',
    detail: 'Riskli yaklaşmaları yüksek skora dönüştürür.',
    max: 1,
  },
  {
    id: 'afterglow',
    name: 'Art Işık',
    description: 'Darbe kullanınca 1,2 sn korunma.',
    detail: 'Saldırı anını güvenli bir geçişe çevirir.',
    max: 2,
  },
  {
    id: 'swift',
    name: 'Kayan Kas',
    description: 'Temel hız %6 artar, puan kazancı %15 yükselir.',
    detail: 'Daha sert akış, daha değerli ışıklar.',
    max: 2,
  },
  {
    id: 'harvest',
    name: 'Özüt Hasadı',
    description: 'Her dördüncü ışık iki yük verir.',
    detail: 'Normal ışıklardan ek yankı enerjisi üretir.',
    max: 1,
  },
];

export const SKINS = [
  { id: 'abyss', name: 'Abis', requirement: 'Başlangıç zarı' },
  { id: 'ivory', name: 'Fildişi', requirement: '3. katmana ulaş' },
  { id: 'ember', name: 'Kor', requirement: 'Seferi tamamla' },
];
