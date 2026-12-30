/**
 * YILDIZ YILANI — pure game logic. No DOM, no rendering, no audio.
 * The renderer and the audio engine only listen to `state.events`.
 */
import {
  GRID_W,
  GRID_H,
  ATTRACT_TICK,
  COMBO_WINDOW,
  COMET_EVERY,
  COMET_TTL,
  DEATH_DUR,
  LEVEL_SPEED,
  BASE_TICK,
  MAX_COMBO,
  MAX_VOIDS,
  START_DELAY,
  STARS_PER_LEVEL,
  type Vec,
} from './config';

export type Phase = 'title' | 'playing' | 'dying' | 'gameover' | 'paused';
export type DeathReason = 'wall' | 'self' | 'void' | 'win';

export const DIR = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
} as const;

export interface VoidCell {
  pos: Vec;
  age: number;
}

export interface Comet {
  pos: Vec;
  ttl: number;
  max: number;
}

export type GameEventType =
  | 'start'
  | 'eat'
  | 'cometSpawn'
  | 'cometEat'
  | 'cometGone'
  | 'levelup'
  | 'voidSpawn'
  | 'death'
  | 'gameover'
  | 'comboEnd'
  | 'attractEat';

export interface GameEvent {
  type: GameEventType;
  pos?: Vec;
  points?: number;
  combo?: number;
  level?: number;
  reason?: DeathReason;
}

export interface GameState {
  phase: Phase;
  /** Logical snake cells, head first. */
  cells: Vec[];
  /** Snapshot used only to interpolate the drawing between two ticks. */
  oldCells: Vec[];
  dir: Vec;
  queue: Vec[];
  grow: number;
  food: Vec | null;
  comet: Comet | null;
  voids: VoidCell[];
  /** One point per eaten star — the constellation the player draws in the sky. */
  trace: Vec[];
  eaten: number;
  cometsEaten: number;
  combo: number;
  comboTimer: number;
  level: number;
  score: number;
  best: number;
  newRecord: boolean;
  tickInterval: number;
  acc: number;
  time: number;
  elapsed: number;
  starsSinceComet: number;
  shake: number;
  deathReason: DeathReason | null;
  deathTimer: number;
  gameoverAge: number;
  events: GameEvent[];
}

const cx = Math.floor(GRID_W / 2);
const cy = Math.floor(GRID_H / 2);

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export function starsToNext(s: GameState): number {
  const rem = s.eaten % STARS_PER_LEVEL;
  return rem === 0 ? STARS_PER_LEVEL : STARS_PER_LEVEL - rem;
}

/* ── lower-level helpers ────────────────────────────────────────────────── */

function idx(x: number, y: number): number {
  return y * GRID_W + x;
}

function occupancy(s: GameState, includeFood = true): Uint8Array {
  const g = new Uint8Array(GRID_W * GRID_H);
  for (const c of s.cells) g[idx(c.x, c.y)] = 1;
  for (const v of s.voids) g[idx(v.pos.x, v.pos.y)] = 1;
  if (includeFood && s.food) g[idx(s.food.x, s.food.y)] = 1;
  if (s.comet) g[idx(s.comet.pos.x, s.comet.pos.y)] = 1;
  return g;
}

type CellFilter = (x: number, y: number) => boolean;

function pickFreeCell(s: GameState, filter?: CellFilter): Vec | null {
  const g = occupancy(s);
  const free: Vec[] = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (g[idx(x, y)]) continue;
      if (filter && !filter(x, y)) continue;
      free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[(Math.random() * free.length) | 0];
}

function placeSnake(s: GameState, x: number, y: number, dir: Vec): void {
  s.dir = { x: dir.x, y: dir.y };
  s.queue = [];
  s.cells = [];
  for (let i = 0; i < 4; i++) s.cells.push({ x: x - dir.x * i, y: y - dir.y * i });
  s.oldCells = s.cells.map((c) => ({ ...c }));
  s.grow = 0;
}

function markDeath(s: GameState): void {
  if (s.score > s.best) {
    s.best = s.score;
    s.newRecord = true;
  }
}

/* ── lifecycle ──────────────────────────────────────────────────────────── */

function resetCommon(s: GameState): void {
  s.score = 0;
  s.eaten = 0;
  s.cometsEaten = 0;
  s.level = 1;
  s.combo = 1;
  s.comboTimer = 0;
  s.grow = 0;
  s.voids = [];
  s.comet = null;
  s.trace = [];
  s.starsSinceComet = 0;
  s.deathReason = null;
  s.deathTimer = 0;
  s.gameoverAge = 0;
  s.newRecord = false;
  s.shake = 0;
  s.time = 0;
  s.elapsed = 0;
  s.acc = 0;
  s.food = null;
}

/** Attract mode: a calm, self-playing serpent weaves behind the title. */
export function resetAttract(s: GameState): void {
  resetCommon(s);
  s.phase = 'title';
  s.tickInterval = ATTRACT_TICK;
  const corners: [number, number, Vec][] = [
    [9, 4, DIR.right],
    [25, 4, DIR.left],
    [9, 14, DIR.right],
    [25, 14, DIR.left],
    [6, 9, DIR.right],
    [28, 9, DIR.left],
  ];
  const pick = corners[(Math.random() * corners.length) | 0];
  placeSnake(s, pick[0], pick[1], pick[2]);
  s.food = attractFood(s, pick[0], pick[1]) ?? { x: cx, y: cy };
}

/**
 * Title-screen food: kept away from the spawn and biased toward the rim of
 * the sky, so the self-playing serpent stays out of the middle of the
 * screen where the title sits.
 */
function attractFood(s: GameState, fromX = -99, fromY = -99): Vec | null {
  const far = (x: number, y: number): boolean =>
    Math.abs(x - cx) + Math.abs(y - cy) > 7 &&
    (Math.abs(x - fromX) + Math.abs(y - fromY) > 5 || fromX < 0);
  const rim = (x: number, y: number): boolean => Math.abs(x - cx) > 9 || Math.abs(y - cy) > 5;
  return pickFreeCell(s, (x, y) => far(x, y) && rim(x, y)) ?? pickFreeCell(s, far);
}

export function createGame(best = 0): GameState {
  const s: GameState = {
    phase: 'title',
    cells: [],
    oldCells: [],
    dir: { ...DIR.right },
    queue: [],
    grow: 0,
    food: null,
    comet: null,
    voids: [],
    trace: [],
    eaten: 0,
    cometsEaten: 0,
    combo: 1,
    comboTimer: 0,
    level: 1,
    score: 0,
    best,
    newRecord: false,
    tickInterval: ATTRACT_TICK,
    acc: 0,
    time: 0,
    elapsed: 0,
    starsSinceComet: 0,
    shake: 0,
    deathReason: null,
    deathTimer: 0,
    gameoverAge: 0,
    events: [],
  };
  resetAttract(s);
  return s;
}

export function startGame(s: GameState, dir?: Vec): void {
  s.events.length = 0;
  resetCommon(s);
  s.phase = 'playing';
  s.tickInterval = BASE_TICK;
  s.acc = -START_DELAY;
  placeSnake(s, cx, cy, dir ?? DIR.right);
  s.food = pickFreeCell(s) ?? { x: 0, y: 0 };
  s.events.push({ type: 'start' });
}

/* ── input ──────────────────────────────────────────────────────────────── */

export function queueDir(s: GameState, d: Vec): boolean {
  if (s.phase !== 'playing') return false;
  const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
  if (d.x === last.x && d.y === last.y) return false;
  if (d.x === -last.x && d.y === -last.y) return false;
  if (s.queue.length >= 2) return false;
  s.queue.push({ x: d.x, y: d.y });
  return true;
}

/* ── spawns ─────────────────────────────────────────────────────────────── */

function spawnComet(s: GameState): void {
  const pos = pickFreeCell(s, (x, y) => {
    const h = s.cells[0];
    return Math.abs(x - h.x) + Math.abs(y - h.y) > 4;
  });
  if (!pos) return;
  s.comet = { pos, ttl: COMET_TTL, max: COMET_TTL };
  s.events.push({ type: 'cometSpawn', pos: { ...pos } });
}

function addVoid(s: GameState): void {
  if (s.voids.length >= MAX_VOIDS) return;
  const head = s.cells[0];
  const dir = s.dir;
  const v = pickFreeCell(s, (x, y) => {
    if (x === 0 || y === 0 || x === GRID_W - 1 || y === GRID_H - 1) return false;
    if (Math.abs(x - head.x) + Math.abs(y - head.y) < 7) return false;
    const fx = x - head.x;
    const fy = y - head.y;
    const ahead = fx * dir.x + fy * dir.y;
    const side = Math.abs(fx * dir.y - fy * dir.x);
    if (ahead > 0 && side <= 2) return false;
    for (const o of s.voids) {
      if (Math.abs(o.pos.x - x) + Math.abs(o.pos.y - y) < 4) return false;
    }
    for (const c of s.trace) {
      if (c.x === x && c.y === y) return false;
    }
    // never block a choke point: keep at least 3 free neighbours
    let freeN = 0;
    const g = occupancy(s);
    if (x > 0 && !g[idx(x - 1, y)]) freeN++;
    if (x < GRID_W - 1 && !g[idx(x + 1, y)]) freeN++;
    if (y > 0 && !g[idx(x, y - 1)]) freeN++;
    if (y < GRID_H - 1 && !g[idx(x, y + 1)]) freeN++;
    return freeN >= 3;
  });
  if (!v) return;
  s.voids.push({ pos: v, age: 0 });
  s.events.push({ type: 'voidSpawn', pos: { ...v } });
}

function levelUp(s: GameState): void {
  s.level += 1;
  s.tickInterval = Math.max(0.068, BASE_TICK - (s.level - 1) * LEVEL_SPEED);
  s.events.push({ type: 'levelup', level: s.level });
  const count = s.level >= 9 ? 2 : 1;
  for (let i = 0; i < count; i++) addVoid(s);
}

function eatFood(s: GameState, at: Vec): void {
  const points = 10 * s.combo;
  s.score += points;
  s.eaten += 1;
  s.combo = clamp(s.combo + 1, 1, MAX_COMBO);
  s.comboTimer = COMBO_WINDOW;
  s.grow += 1;
  s.trace.push({ x: at.x, y: at.y });
  s.events.push({ type: 'eat', pos: { x: at.x, y: at.y }, points, combo: s.combo });
  s.food = null;
  const full = s.cells.length + s.grow >= GRID_W * GRID_H;
  s.food = full ? null : pickFreeCell(s);
  if (!s.food) {
    // The whole sky is woven — a flawless win.
    s.deathReason = 'win';
    s.phase = 'dying';
    s.deathTimer = DEATH_DUR * 0.75;
    s.oldCells = s.cells.map((c) => ({ ...c }));
    markDeath(s);
    s.events.push({ type: 'death', reason: 'win', pos: { x: at.x, y: at.y } });
    return;
  }
  if (s.eaten % STARS_PER_LEVEL === 0) levelUp(s);
  s.starsSinceComet += 1;
  if (s.starsSinceComet >= COMET_EVERY && !s.comet) {
    s.starsSinceComet = 0;
    spawnComet(s);
  }
}

function eatComet(s: GameState, at: Vec): void {
  const points = 50 * s.combo;
  s.score += points;
  s.cometsEaten += 1;
  s.combo = clamp(s.combo + 1, 1, MAX_COMBO);
  s.comboTimer = COMBO_WINDOW;
  s.grow += 2;
  s.comet = null;
  s.trace.push({ x: at.x, y: at.y });
  s.events.push({ type: 'cometEat', pos: { x: at.x, y: at.y }, points, combo: s.combo });
}

function die(s: GameState, reason: DeathReason, at: Vec): void {
  if (s.phase !== 'playing') return;
  s.phase = 'dying';
  s.deathReason = reason;
  s.deathTimer = 0;
  s.oldCells = s.cells.map((c) => ({ ...c }));
  s.shake = 1;
  markDeath(s);
  s.events.push({ type: 'death', reason, pos: { x: at.x, y: at.y } });
}

/* ── the tick ───────────────────────────────────────────────────────────── */

function tick(s: GameState): void {
  if (s.queue.length) s.dir = s.queue.shift() as Vec;
  const head = s.cells[0];
  const nx = head.x + s.dir.x;
  const ny = head.y + s.dir.y;

  if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) {
    die(s, 'wall', { x: nx, y: ny });
    return;
  }
  for (const v of s.voids) {
    if (v.pos.x === nx && v.pos.y === ny) {
      die(s, 'void', { x: nx, y: ny });
      return;
    }
  }
  const limit = s.grow > 0 ? s.cells.length : s.cells.length - 1;
  for (let i = 0; i < limit; i++) {
    if (s.cells[i].x === nx && s.cells[i].y === ny) {
      die(s, 'self', { x: nx, y: ny });
      return;
    }
  }

  s.oldCells = s.cells.map((c) => ({ ...c }));
  s.cells.unshift({ x: nx, y: ny });
  if (s.grow > 0) s.grow -= 1;
  else s.cells.pop();

  if (s.food && s.food.x === nx && s.food.y === ny) {
    eatFood(s, { x: nx, y: ny });
    if (s.phase !== 'playing') return;
  }
  if (s.comet && s.comet.pos.x === nx && s.comet.pos.y === ny) {
    eatComet(s, { x: nx, y: ny });
  }
}

/* ── attract-mode autopilot ─────────────────────────────────────────────── */

const rotL = (d: Vec): Vec => ({ x: d.y, y: -d.x });
const rotR = (d: Vec): Vec => ({ x: -d.y, y: d.x });

function openness(
  g: Uint8Array,
  sx: number,
  sy: number,
  limit: number,
): number {
  // Bounded flood fill: how much room is left around the candidate cell?
  const seen = new Uint8Array(GRID_W * GRID_H);
  const qx = new Int16Array(limit + 4);
  const qy = new Int16Array(limit + 4);
  let qh = 0;
  let qt = 0;
  let count = 0;
  qx[qt] = sx;
  qy[qt] = sy;
  qt++;
  seen[idx(sx, sy)] = 1;
  while (qh < qt && count < limit) {
    const x = qx[qh];
    const y = qy[qh];
    qh++;
    count++;
    for (let k = 0; k < 4; k++) {
      const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
      const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
      const id = idx(nx, ny);
      if (seen[id] || g[id]) continue;
      if (qt >= qx.length) continue;
      seen[id] = 1;
      qx[qt] = nx;
      qy[qt] = ny;
      qt++;
    }
  }
  return count;
}

function tickAttract(s: GameState): void {
  const head = s.cells[0];
  const g = occupancy(s, false);
  for (let i = 0; i < s.cells.length - 1; i++) g[idx(s.cells[i].x, s.cells[i].y)] = 1;
  // the tail will move away, so free it
  const tail = s.cells[s.cells.length - 1];
  if (tail) g[idx(tail.x, tail.y)] = 0;

  const options: Vec[] = [s.dir, rotL(s.dir), rotR(s.dir)];
  let best: Vec | null = null;
  let bestScore = -1e9;
  for (const d of options) {
    const nx = head.x + d.x;
    const ny = head.y + d.y;
    if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
    if (g[idx(nx, ny)]) continue;
    const open = openness(g, nx, ny, 60);
    if (open < 6) continue;
    const dist = s.food ? Math.abs(nx - s.food.x) + Math.abs(ny - s.food.y) : 0;
    const straight = d.x === s.dir.x && d.y === s.dir.y ? 1 : 0;
    const score = open * 1.5 + straight * 1.6 - dist * 0.7 + Math.random() * 0.9;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  if (!best) {
    resetAttract(s);
    return;
  }
  s.dir = { x: best.x, y: best.y };

  s.oldCells = s.cells.map((c) => ({ ...c }));
  const np = { x: head.x + best.x, y: head.y + best.y };
  s.cells.unshift(np);
  if (s.grow > 0) s.grow -= 1;
  else s.cells.pop();

  if (s.food && s.food.x === np.x && s.food.y === np.y) {
    s.grow += 1;
    s.eaten += 1;
    s.trace.push({ x: np.x, y: np.y });
    s.events.push({ type: 'attractEat', pos: { x: np.x, y: np.y } });
    s.food = attractFood(s, np.x, np.y);
    if (!s.food || s.eaten >= 9 || s.cells.length >= 17) resetAttract(s);
  }
}

/* ── frame update ───────────────────────────────────────────────────────── */

export function update(s: GameState, dt: number): void {
  s.time += dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 2.4);
  for (const v of s.voids) {
    if (v.age < 1.2) v.age = Math.min(1.2, v.age + dt);
  }

  if (s.phase === 'paused' || s.phase === 'gameover') {
    if (s.phase === 'gameover') s.gameoverAge += dt;
    return;
  }

  if (s.phase === 'dying') {
    s.deathTimer += dt;
    if (s.deathTimer >= DEATH_DUR) {
      s.phase = 'gameover';
      s.gameoverAge = 0;
      s.events.push({ type: 'gameover' });
    }
    return;
  }

  if (s.phase === 'title') {
    s.acc += dt;
    let guard = 0;
    while (s.acc >= s.tickInterval && guard++ < 4) {
      s.acc -= s.tickInterval;
      tickAttract(s);
    }
    return;
  }

  // playing
  s.elapsed += dt;
  if (s.comboTimer > 0) {
    s.comboTimer -= dt;
    if (s.comboTimer <= 0) {
      s.comboTimer = 0;
      if (s.combo > 1) {
        s.combo = 1;
        s.events.push({ type: 'comboEnd' });
      }
    }
  }
  if (s.comet) {
    s.comet.ttl -= dt;
    if (s.comet.ttl <= 0) {
      const gone = s.comet.pos;
      s.comet = null;
      s.events.push({ type: 'cometGone', pos: { x: gone.x, y: gone.y } });
    }
  }

  s.acc += dt;
  let guard = 0;
  while (s.acc >= s.tickInterval && guard++ < 5) {
    if (s.phase !== 'playing') break;
    s.acc -= s.tickInterval;
    tick(s);
  }
}

export { cx as START_X, cy as START_Y };
