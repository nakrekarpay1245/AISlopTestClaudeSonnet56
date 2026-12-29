import type { Dir, Food, FoodKind, GridCell, Pop, Trail, Vec } from "./types";

export const GRID_W = 28;
export const GRID_H = 20;

/** Neon-arcade identity: cyan player, magenta hazards, amber fuel. */
export const FOOD_PROFILE: Record<
  FoodKind,
  {
    label: string;
    points: number;
    grow: number;
    ttl: number;
    hue: number;
    hue2: number;
    glyph: string;
    weight: number;
  }
> = {
  ember: {
    label: "Ember",
    points: 10,
    grow: 1,
    ttl: -1,
    hue: 28,
    hue2: 48,
    glyph: "◆",
    weight: 58,
  },
  frost: {
    label: "Frost",
    points: 25,
    grow: 1,
    ttl: 26,
    hue: 190,
    hue2: 210,
    glyph: "✦",
    weight: 20,
  },
  gold: {
    label: "Prism",
    points: 60,
    grow: 2,
    ttl: 20,
    hue: 305,
    hue2: 330,
    glyph: "◈",
    weight: 12,
  },
  void: {
    label: "Void",
    points: 45,
    grow: 0,
    ttl: 16,
    hue: 0,
    hue2: 0,
    glyph: "✕",
    weight: 10,
  },
};

const FOOD_ORDER: FoodKind[] = ["ember", "frost", "gold", "void"];

export interface GameState {
  phase: "title" | "countdown" | "playing" | "paused" | "dead";
  snake: Vec[];
  dir: Dir;
  queuedDirs: Dir[];
  food: Food;
  bonusFood: Food | null;
  score: number;
  best: number;
  level: number;
  ticks: number;
  ticksToNext: number;
  speedMs: number;
  alive: boolean;
  grid: number[]; // portal grid (0 = normal, 1 = gate)
  gate: { x: number; y: number; dir: Dir } | null;
  shiftCharge: number;
  shiftCooldown: number;
  /** ticks remaining where the snake phases through walls */
  shiftActive: number;
  multiplier: number;
  combo: number;
  comboTimer: number;
  message: string;
  messageTimer: number;
  tickPulse: number;
  shake: number;
  crashAt: Vec | null;
  crashDir: Dir;
  eatenTotal: number;
}

const DIRS: Record<Dir, Vec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const opposite = (d: Dir): Dir =>
  d === "up" ? "down" : d === "down" ? "up" : d === "left" ? "right" : "left";

function pickWeightedFoodKind(rng: () => number): FoodKind {
  const total = FOOD_ORDER.reduce((s, k) => s + FOOD_PROFILE[k].weight, 0);
  let r = rng() * total;
  for (const k of FOOD_ORDER) {
    r -= FOOD_PROFILE[k].weight;
    if (r <= 0) return k;
  }
  return "ember";
}

/** Deterministic-ish PRNG (mulberry32) so runs feel fair but varied. */
export function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SnakeGame {
  state: GameState;
  pops: Pop[] = [];
  trails: Trail[] = [];
  private rng: () => number;
  private gridRng: () => number;
  private seedCounter = 0;

  onEat?: (kind: FoodKind, points: number, combo: number) => void;
  onLevel?: (level: number) => void;
  onShift?: () => void;
  onDeath?: () => void;
  onGameStart?: () => void;

  constructor(seed = Date.now()) {
    this.rng = makeRng(seed);
    this.gridRng = makeRng(seed ^ 0x9e3779b9);
    this.state = this.freshState();
  }

  private freshState(): GameState {
    const midY = Math.floor(GRID_H / 2);
    const snake: Vec[] = [
      { x: 6, y: midY },
      { x: 5, y: midY },
      { x: 4, y: midY },
    ];
    return {
      phase: "title",
      snake,
      dir: "right",
      queuedDirs: [],
      food: { x: 0, y: 0, kind: "ember", ttl: -1, born: 0, phase: 0 },
      bonusFood: null,
      score: 0,
      best: 0,
      level: 1,
      ticks: 0,
      ticksToNext: 0,
      speedMs: 145,
      alive: true,
      grid: new Array(GRID_W * GRID_H).fill(0),
      gate: null,
      shiftCharge: 0,
      shiftCooldown: 0,
      shiftActive: 0,
      multiplier: 1,
      combo: 0,
      comboTimer: 0,
      message: "",
      messageTimer: 0,
      tickPulse: 0,
      shake: 0,
      crashAt: null,
      crashDir: "right",
      eatenTotal: 0,
    };
  }

  bestScore() {
    return this.state.best;
  }

  setBest(v: number) {
    this.state.best = v;
  }

  // ---------------------------------------------------------------- setup

  /**
   * Rebuild the arena. The outer boundary is always lethal; from sector 2 on,
   * an inner ring of magenta barrier blocks appears with carved gaps, and from
   * sector 3 a warp gate opens.
   */
  private buildArena() {
    const s = this.state;
    s.grid = new Array(GRID_W * GRID_H).fill(0);
    s.gate = null;

    const lvl = s.level;
    // The boundary ring is always a wall (level 1 = bare arena).
    for (let x = 0; x < GRID_W; x++) {
      s.grid[x] = 1;
      s.grid[x + (GRID_H - 1) * GRID_W] = 1;
    }
    for (let y = 0; y < GRID_H; y++) {
      s.grid[y * GRID_W] = 1;
      s.grid[GRID_W - 1 + y * GRID_W] = 1;
    }

    // Inner barrier ring grows with sector: 0, 1, 1, 2, 2, 3 ...
    const inset = Math.min(3, Math.floor((lvl - 1) / 2));
    if (inset > 0) {
      for (let y = inset; y < GRID_H - inset; y++) {
        for (let x = inset; x < GRID_W - inset; x++) {
          const onRing =
            x === inset ||
            x === GRID_W - 1 - inset ||
            y === inset ||
            y === GRID_H - 1 - inset;
          if (!onRing) continue;
          // carve gaps so the ring stays traversable
          const gx = (y === inset || y === GRID_H - 1 - inset) && x % 7 === 3;
          const gy = (x === inset || x === GRID_W - 1 - inset) && y % 6 === 4;
          if (!gx && !gy) s.grid[x + y * GRID_W] = 1;
        }
      }
    }

    // Warp gate: a lone portal that teleports the head across the arena.
    if (lvl >= 3) {
      const spots: Vec[] = [];
      for (let y = 2; y < GRID_H - 2; y++) {
        for (let x = 2; x < GRID_W - 2; x++) {
          const idx = x + y * GRID_W;
          if (s.grid[idx] === 0) spots.push({ x, y });
        }
      }
      if (spots.length > 8) {
        const pick = spots[Math.floor(this.gridRng() * spots.length)];
        s.gate = { x: pick.x, y: pick.y, dir: "right" };
      }
    }
  }

  start() {
    const best = this.state.best;
    const s = this.freshState();
    s.best = best;
    s.phase = "countdown";
    s.speedMs = 145;
    this.state = s;
    this.pops = [];
    this.trails = [];
    this.buildArena();
    this.spawnFood("ember");
    this.onGameStart?.();
  }

  /** Immediately begin (skip countdown) — used by the title screen. */
  beginNow() {
    if (this.state.phase !== "title") return;
    this.start();
    this.state.phase = "playing";
  }

  // -------------------------------------------------------------- helpers

  /** Pick a safe landing spot on the far side of the warp gate. */
  private gateExit(): Vec | null {
    const s = this.state;
    if (!s.gate) return null;
    const candidates: Vec[] = [];
    const push = (x: number, y: number) => {
      if (x < 1 || y < 1 || x >= GRID_W - 1 || y >= GRID_H - 1) return;
      if (s.grid[x + y * GRID_W] === 1) return;
      if (this.isSnakeAt(x, y, false)) return;
      candidates.push({ x, y });
    };
    push(GRID_W - 2 - s.gate.x, GRID_H - 2 - s.gate.y);
    push(GRID_W - 2 - s.gate.x, s.gate.y);
    push(s.gate.x, GRID_H - 2 - s.gate.y);
    push(GRID_W - 1 - s.gate.x, GRID_H - 1 - s.gate.y);
    if (!candidates.length) {
      // fall back to any open cell on the opposite half
      for (let y = 1; y < GRID_H - 1; y++) {
        for (let x = 1; x < GRID_W - 1; x++) {
          if (s.grid[x + y * GRID_W] === 1) continue;
          if (this.isSnakeAt(x, y, false)) continue;
          candidates.push({ x, y });
        }
      }
    }
    if (!candidates.length) return null;
    return candidates[Math.floor(this.rng() * candidates.length)];
  }

  isWall(x: number, y: number) {
    if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return true;
    return this.state.grid[x + y * GRID_W] === 1;
  }

  isSnakeAt(x: number, y: number, ignoreTail = true) {
    const body = this.state.snake;
    const end = ignoreTail ? body.length - 1 : body.length;
    for (let i = 0; i < end; i++) {
      if (body[i].x === x && body[i].y === y) return true;
    }
    return false;
  }

  isFree(x: number, y: number) {
    return !this.isWall(x, y) && !this.isSnakeAt(x, y);
  }

  /** A cell that is neither a wall, nor the snake, nor the current food. */
  randomFreeCell(): Vec | null {
    const free: Vec[] = [];
    const food = this.state.food;
    const gate = this.state.gate;
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (!this.isFree(x, y)) continue;
        if (food && food.x === x && food.y === y) continue;
        if (gate && gate.x === x && gate.y === y) continue;
        free.push({ x, y });
      }
    }
    if (!free.length) return null;
    return free[Math.floor(this.rng() * free.length)];
  }

  spawnFood(kind?: FoodKind) {
    const cell = this.randomFreeCell();
    if (!cell) return;
    const k = kind ?? pickWeightedFoodKind(this.rng);
    this.state.food = {
      x: cell.x,
      y: cell.y,
      kind: k,
      ttl: FOOD_PROFILE[k].ttl,
      born: this.state.ticks,
      phase: this.rng() * Math.PI * 2,
    };
  }

  // ------------------------------------------------------------- controls

  steer(d: Dir) {
    const s = this.state;
    if (s.phase !== "playing") return;
    const last =
      s.queuedDirs.length > 0
        ? s.queuedDirs[s.queuedDirs.length - 1]
        : s.dir;
    if (d === last || d === opposite(last)) return;
    if (s.queuedDirs.length < 3) s.queuedDirs.push(d);
  }

  /**
   * Reality Shift: the snake phases through the barrier wall for a few
   * steps. Costs a full charge bar; recharges slowly over time.
   */
  requestShift() {
    const s = this.state;
    if (s.phase !== "playing") return;
    if (s.shiftCooldown > 0 || s.shiftCharge < 1) return;
    s.shiftCharge = 0;
    s.shiftCooldown = 16;
    s.shiftActive = 6;
    s.shake = 0.9;
    this.onShift?.();
  }

  togglePause() {
    const s = this.state;
    if (s.phase === "playing") s.phase = "paused";
    else if (s.phase === "paused") s.phase = "playing";
  }

  // ----------------------------------------------------------------- tick

  /** Advance the simulation by one grid step. */
  tick() {
    const s = this.state;
    if (s.phase !== "playing") return;
    s.ticks++;

    if (s.queuedDirs.length) s.dir = s.queuedDirs.shift()!;
    const d = DIRS[s.dir];
    const head = s.snake[0];
    let nx = head.x + d.x;
    let ny = head.y + d.y;

    // warp gate: step into the portal and reappear on the far side
    if (s.gate && nx === s.gate.x && ny === s.gate.y) {
      const exit = this.gateExit();
      if (exit) {
        nx = exit.x;
        ny = exit.y;
        this.pops.push({
          x: exit.x,
          y: exit.y,
          life: 1,
          maxLife: 1,
          hue: 285,
          size: 1.4,
          kind: "shift",
        });
        this.pops.push({
          x: s.gate.x,
          y: s.gate.y,
          life: 1,
          maxLife: 1,
          hue: 285,
          size: 1.0,
          kind: "shift",
        });
      }
    }

    if (this.isWall(nx, ny)) {
      if (s.shiftActive > 0) {
        // phase straight through the barrier
        this.pops.push({
          x: nx,
          y: ny,
          life: 1,
          maxLife: 1,
          hue: 285,
          size: 1.2,
          kind: "shift",
        });
      } else {
        this.die(nx, ny);
        return;
      }
    } else if (this.isSnakeAt(nx, ny, false)) {
      this.die(nx, ny);
      return;
    }

    const ateFood =
      s.food.x === nx && s.food.y === ny;
    const ateBonus = !!s.bonusFood && s.bonusFood.x === nx && s.bonusFood.y === ny;

    s.snake.unshift({ x: nx, y: ny });

    const growth = ateFood
      ? FOOD_PROFILE[s.food.kind].grow
      : ateBonus
        ? FOOD_PROFILE[s.bonusFood!.kind].grow
        : 0;

    if (growth === 0) s.snake.pop();

    if (ateFood || ateBonus) {
      const kind = ateFood ? s.food.kind : s.bonusFood!.kind;
      const base = FOOD_PROFILE[kind].points;
      s.combo += 1;
      s.comboTimer = 4;
      s.multiplier = Math.min(5, 1 + Math.floor(s.combo / 3) * 0.5);
      const pts = Math.round(base * s.multiplier);
      s.score += pts;
      s.eatenTotal += 1;
      s.shiftCharge = Math.min(1, s.shiftCharge + 0.34);
      this.pops.push({
        x: nx,
        y: ny,
        life: 1,
        maxLife: 1,
        hue: FOOD_PROFILE[kind].hue,
        size: kind === "gold" ? 2.1 : 1.4,
        kind: "food",
      });
      for (let i = 0; i < 8; i++) {
        this.trails.push({
          x: nx,
          y: ny,
          life: 1,
          hue: FOOD_PROFILE[kind].hue + (this.rng() - 0.5) * 40,
        });
      }
      this.onEat?.(kind, pts, s.combo);

      if (ateBonus) s.bonusFood = null;
      else this.spawnFood();

      // level up every 8 food
      if (s.eatenTotal % 8 === 0) {
        s.level += 1;
        s.speedMs = Math.max(62, 145 - (s.level - 1) * 7);
        this.buildArena();
        s.message = `SECTOR ${s.level}`;
        s.messageTimer = 2.2;
        this.onLevel?.(s.level);
      }
    }

    // combo decay
    if (s.comboTimer > 0) {
      s.comboTimer -= 1;
      if (s.comboTimer === 0) {
        s.combo = 0;
        s.multiplier = 1;
      }
    }
    if (s.shiftCooldown > 0) s.shiftCooldown -= 1;
    if (s.shiftActive > 0) s.shiftActive -= 1;
    if (s.shiftCharge > 0 && s.shiftCooldown === 0) {
      // slowly recharge while idle
      s.shiftCharge = Math.min(1, s.shiftCharge + 0.0025);
    }
    if (s.messageTimer > 0) {
      s.messageTimer -= 1;
      if (s.messageTimer === 0) s.message = "";
    }
    s.tickPulse = 1;
  }

  private die(x: number, y: number) {
    const s = this.state;
    s.alive = false;
    s.phase = "dead";
    s.crashAt = { x, y };
    s.crashDir = s.dir;
    s.shake = 1;
    for (let i = 0; i < 26; i++) {
      this.trails.push({
        x: s.snake[0].x,
        y: s.snake[0].y,
        life: 1,
        hue: 350 + (this.rng() - 0.5) * 30,
      });
    }
    this.onDeath?.();
  }

  // --------------------------------------------------------------- effects

  updateEffects(dt: number) {
    // dt in seconds
    this.pops = this.pops.filter((p) => {
      p.life -= dt * 2.2;
      return p.life > 0;
    });
    this.trails = this.trails.filter((t) => {
      t.life -= dt * 1.6;
      return t.life > 0;
    });
    const s = this.state;
    if (s.tickPulse > 0) s.tickPulse = Math.max(0, s.tickPulse - dt * 4);
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 2.4);
  }

  /** Cells occupied by the snake body (for rendering heat). */
  snakeCells(): GridCell[] {
    return this.state.snake;
  }

  nextSeed() {
    this.seedCounter += 1;
    return this.seedCounter;
  }
}
