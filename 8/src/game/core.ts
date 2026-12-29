import { STAGE_STARS, THEMES } from "./themes";

export const CELL = 62;
export const COLS = 26;
export const ROWS = 14;
export const VIEW_W = 1920;
export const VIEW_H = 1080;

/** The playfield is a celestial window inset in the 1920x1080 stage. */
export const FIELD = {
  x: (VIEW_W - COLS * CELL) / 2,
  y: (VIEW_H - ROWS * CELL) / 2,
  w: COLS * CELL,
  h: ROWS * CELL,
};

export const CHAIN_WINDOW = 5200;
export const BONUS_TTL = 7000;

export interface Cell {
  x: number;
  y: number;
}

export interface Food {
  x: number;
  y: number;
  age: number;
}

export interface Bonus extends Food {
  ttl: number;
  max: number;
}

export interface SnakeState {
  cells: Cell[];
  prev: Cell[];
  dir: Cell;
  queue: Cell[];
  food: Food;
  bonus: Bonus | null;
  eaten: number;
  score: number;
  stepMs: number;
  acc: number;
  chain: number;
  chainTimer: number;
  alive: boolean;
  ai: boolean;
  /** Direction that should be used to place the snake on a fresh run. */
  startDir: Cell;
}

export interface Events {
  ate: Cell | null;
  ateBonus: Cell | null;
  gained: number;
  chain: number;
  died: boolean;
  dieAt: Cell | null;
  dieKind: "wall" | "self" | null;
  stageUp: number;
}

export function emptyEvents(): Events {
  return {
    ate: null,
    ateBonus: null,
    gained: 0,
    chain: 1,
    died: false,
    dieAt: null,
    dieKind: null,
    stageUp: 0,
  };
}

export const DIR = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
} as const;

export const stepFor = (eaten: number) => Math.max(70, 176 - eaten * 3.0);

export function stageFor(eaten: number): number {
  let s = 0;
  for (const t of STAGE_STARS) if (eaten >= t) s++;
  return Math.min(s, THEMES.length - 1);
}

export function stageProgress(eaten: number): { stage: number; got: number; need: number } {
  const stage = stageFor(eaten);
  if (stage >= THEMES.length - 1) {
    return { stage, got: STAGE_STARS[STAGE_STARS.length - 1], need: STAGE_STARS[STAGE_STARS.length - 1] };
  }
  const base = stage === 0 ? 0 : STAGE_STARS[stage - 1];
  const next = STAGE_STARS[stage];
  return { stage, got: eaten - base, need: next - base };
}

const key = (x: number, y: number) => y * COLS + x;

function occupiedMap(cells: Cell[], skipTail = 0): Uint8Array {
  const map = new Uint8Array(COLS * ROWS);
  const n = cells.length - skipTail;
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    if (c.x >= 0 && c.y >= 0 && c.x < COLS && c.y < ROWS) map[key(c.x, c.y)] = 1;
  }
  return map;
}

function freeCells(cells: Cell[], extra: (Cell | null)[] = []): Cell[] {
  const map = occupiedMap(cells);
  for (const e of extra) if (e) map[key(e.x, e.y)] = 1;
  const out: Cell[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!map[key(x, y)]) out.push({ x, y });
    }
  }
  return out;
}

function pickFood(state: SnakeState): Food {
  const free = freeCells(state.cells, [state.bonus]);
  if (!free.length) return { x: 0, y: 0, age: 9999 };
  const head = state.cells[0];
  // Prefer a cell that is not glued to the head, so the game stays readable.
  let pick = free[Math.floor(Math.random() * free.length)];
  for (let tries = 0; tries < 6; tries++) {
    const c = free[Math.floor(Math.random() * free.length)];
    const d = Math.abs(c.x - head.x) + Math.abs(c.y - head.y);
    if (d >= 4) {
      pick = c;
      break;
    }
  }
  return { x: pick.x, y: pick.y, age: 0 };
}

function maybeBonus(state: SnakeState): Bonus | null {
  if (state.bonus || state.eaten < 3) return null;
  if (Math.random() > 0.26) return null;
  const free = freeCells(state.cells, [state.food]);
  const head = state.cells[0];
  const far = free.filter((c) => Math.abs(c.x - head.x) + Math.abs(c.y - head.y) >= 6);
  const pool = far.length ? far : free;
  if (!pool.length) return null;
  const c = pool[Math.floor(Math.random() * pool.length)];
  return { x: c.x, y: c.y, age: 0, ttl: BONUS_TTL, max: BONUS_TTL };
}

export function createSnake(ai: boolean, startDir: Cell = DIR.right): SnakeState {
  const dir = { x: startDir.x, y: startDir.y };
  // The body always trails behind the head, so the very first move is legal.
  let hx: number;
  let hy: number;
  if (dir.x !== 0) {
    hx = dir.x > 0 ? 5 : COLS - 6;
    hy = Math.floor(ROWS / 2);
  } else {
    hx = Math.floor(COLS / 2);
    hy = dir.y > 0 ? 5 : ROWS - 6;
  }
  const cells: Cell[] = [];
  for (let i = 0; i < 4; i++) cells.push({ x: hx - dir.x * i, y: hy - dir.y * i });
  const state: SnakeState = {
    cells,
    prev: cells.map((c) => ({ ...c })),
    dir,
    queue: [],
    food: { x: 6, y: 4, age: 1 },
    bonus: null,
    eaten: 0,
    score: 0,
    stepMs: stepFor(0),
    acc: 0,
    chain: 1,
    chainTimer: 0,
    alive: true,
    ai,
    startDir: dir,
  };
  state.food = pickFood(state);
  return state;
}

/** Buffer a turn. Reversing into your own neck is never allowed. */
/** The first star of a run sits straight ahead, so the goal is obvious at a glance. */
export function placeStarterFood(state: SnakeState): void {
  const h = state.cells[0];
  const d = state.dir;
  for (let k = 6; k >= 2; k--) {
    const x = h.x + d.x * k;
    const y = h.y + d.y * k;
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
    if (state.cells.some((c) => c.x === x && c.y === y)) continue;
    state.food = { x, y, age: 0 };
    return;
  }
}

export function queueDir(state: SnakeState, d: Cell): boolean {
  const last = state.queue.length ? state.queue[state.queue.length - 1] : state.dir;
  if (d.x === last.x && d.y === last.y) return false;
  if (d.x === -last.x && d.y === -last.y) return false;
  if (state.queue.length >= 2) return false;
  state.queue.push({ x: d.x, y: d.y });
  return true;
}

export function updateSnake(state: SnakeState, dtMs: number, ev: Events): void {
  if (!state.alive) return;
  const dt = Math.min(dtMs, 120);

  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) {
      state.chainTimer = 0;
      state.chain = 1;
    }
  }
  if (state.bonus) {
    state.bonus.ttl -= dt;
    state.bonus.age += dt;
    if (state.bonus.ttl <= 0) state.bonus = null;
  }
  if (state.food.age < 10000) state.food.age += dt;

  state.acc += dt;
  let guard = 0;
  while (state.acc >= state.stepMs && state.alive && guard < 4) {
    state.acc -= state.stepMs;
    guard++;
    step(state, ev);
  }
  if (state.acc > state.stepMs) state.acc = 0;
}

function die(state: SnakeState, ev: Events, at: Cell, kind: "wall" | "self"): void {
  state.alive = false;
  ev.died = true;
  ev.dieAt = {
    x: Math.max(0, Math.min(COLS - 1, at.x)),
    y: Math.max(0, Math.min(ROWS - 1, at.y)),
  };
  ev.dieKind = kind;
}

function step(state: SnakeState, ev: Events): void {
  if (state.ai) {
    const d = aiDir(state);
    if (d) state.dir = d;
  } else if (state.queue.length) {
    const d = state.queue.shift()!;
    if (!(d.x === -state.dir.x && d.y === -state.dir.y)) state.dir = d;
  }

  const head = state.cells[0];
  const nx = head.x + state.dir.x;
  const ny = head.y + state.dir.y;

  if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) {
    die(state, ev, { x: nx, y: ny }, "wall");
    return;
  }

  const eating = state.food.x === nx && state.food.y === ny;
  const eatingBonus = !!state.bonus && state.bonus.x === nx && state.bonus.y === ny;
  const grows = eating || eatingBonus;

  const limit = state.cells.length - (grows ? 0 : 1);
  for (let i = 0; i < limit; i++) {
    const c = state.cells[i];
    if (c.x === nx && c.y === ny) {
      die(state, ev, { x: nx, y: ny }, "self");
      return;
    }
  }

  state.prev = state.cells.map((c) => ({ x: c.x, y: c.y }));
  state.cells.unshift({ x: nx, y: ny });

  if (eating) {
    state.chain = state.chainTimer > 0 ? Math.min(8, state.chain + 1) : 1;
    state.chainTimer = CHAIN_WINDOW;
    const gained = 10 * state.chain;
    state.score += gained;
    state.eaten += 1;
    state.stepMs = stepFor(state.eaten);
    ev.ate = { x: nx, y: ny };
    ev.gained = gained;
    ev.chain = state.chain;
    ev.stageUp = Math.max(ev.stageUp, stageFor(state.eaten));
    state.food = pickFood(state);
    state.bonus = maybeBonus(state);
  } else if (eatingBonus && state.bonus) {
    const gained = 30 + 10 * state.chain;
    state.score += gained;
    state.chainTimer = CHAIN_WINDOW;
    ev.ateBonus = { x: nx, y: ny };
    ev.gained = gained;
    ev.chain = state.chain;
    state.bonus = null;
  } else {
    state.cells.pop();
  }
}

function floodCount(state: SnakeState, sx: number, sy: number, blocked: Uint8Array): number {
  const seen = new Uint8Array(COLS * ROWS);
  const stack: number[] = [key(sx, sy)];
  seen[key(sx, sy)] = 1;
  let count = 0;
  // The head cell becomes free as the snake advances.
  const head = state.cells[0];
  while (stack.length) {
    const k = stack.pop()!;
    count++;
    const x = k % COLS;
    const y = (k - x) / COLS;
    for (const d of [DIR.up, DIR.down, DIR.left, DIR.right]) {
      const nxn = x + d.x;
      const nyn = y + d.y;
      if (nxn < 0 || nyn < 0 || nxn >= COLS || nyn >= ROWS) continue;
      const nk = key(nxn, nyn);
      if (seen[nk]) continue;
      if (blocked[nk] && !(nxn === head.x && nyn === head.y)) continue;
      seen[nk] = 1;
      stack.push(nk);
    }
  }
  return count;
}

/** Attract-mode autopilot: greedy, but prefers moves that keep the board open. */
function aiDir(state: SnakeState): Cell | null {
  const head = state.cells[0];
  const blocked = occupiedMap(state.cells, 1);
  const options = [DIR.up, DIR.down, DIR.left, DIR.right];
  const target = state.food;
  const bonusTarget = state.bonus && state.bonus.ttl > 2200 ? state.bonus : null;
  const goals: Cell[] = bonusTarget ? [target, bonusTarget] : [target];

  let best: Cell | null = null;
  let bestScore = -Infinity;
  const need = state.cells.length;

  for (const d of options) {
    if (d.x === -state.dir.x && d.y === -state.dir.y) continue;
    const nx = head.x + d.x;
    const ny = head.y + d.y;
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
    if (blocked[key(nx, ny)]) continue;

    const free = floodCount(state, nx, ny, blocked);
    let score = 0;
    let dist = Infinity;
    for (const g of goals) {
      const dd = Math.abs(g.x - nx) + Math.abs(g.y - ny);
      if (dd < dist) dist = dd;
    }
    score -= dist;
    if (free < need + 2) score -= 400 + (need - free) * 12;
    else score += Math.min(free, 60) * 0.4;
    if (d.x === state.dir.x && d.y === state.dir.y) score += 0.8;
    score += Math.random() * 0.5;

    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

export const cellCenterX = (gx: number) => FIELD.x + (gx + 0.5) * CELL;
export const cellCenterY = (gy: number) => FIELD.y + (gy + 0.5) * CELL;
