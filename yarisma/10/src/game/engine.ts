export const COLS = 28;
export const ROWS = 20;

export type Direction = 'up' | 'down' | 'left' | 'right';
export type GameMode = 'classic' | 'endless';
export type Phase = 'ready' | 'countdown' | 'playing' | 'paused' | 'over' | 'won';
export type Cell = { x: number; y: number };
export type GameEvent =
  | { type: 'start' }
  | { type: 'go' }
  | { type: 'eat'; cell: Cell; points: number }
  | { type: 'level'; level: number }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'turn' }
  | { type: 'death'; reason: 'wall' | 'self'; cell: Cell }
  | { type: 'win' };

export interface GameState {
  phase: Phase;
  mode: GameMode;
  snake: Cell[];
  previousSnake: Cell[];
  direction: Direction;
  food: Cell;
  score: number;
  eaten: number;
  level: number;
  elapsed: number;
  tickDuration: number;
  accumulator: number;
  countdown: number;
  deathReason: 'wall' | 'self' | null;
  impactCell: Cell | null;
  recordToBeat: number;
}

export const VECTORS: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const RHYTHMS = ['Uyanış', 'Kıvılcım', 'Akış', 'Yankı', 'Yörünge', 'Sonsuzluk'];
export const OPPOSITE: Record<Direction, Direction> = {
  up: 'down', down: 'up', left: 'right', right: 'left',
};

export function directionOf(x: number, y: number): Direction | null {
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left';
  if (Math.abs(y) > Math.abs(x)) return y > 0 ? 'down' : 'up';
  return null;
}

export function freeCell(snake: Cell[]): Cell | null {
  const occupied = new Set(snake.map((cell) => `${cell.x},${cell.y}`));
  const free: Cell[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

export function createInitialState(mode: GameMode = 'classic', direction: Direction = 'right'): GameState {
  const vector = VECTORS[direction];
  const head: Cell = direction === 'right' ? { x: 9, y: 10 }
    : direction === 'left' ? { x: 18, y: 10 }
    : direction === 'up' ? { x: 14, y: 13 }
    : { x: 14, y: 6 };
  const snake = Array.from({ length: 6 }, (_, i) => ({ x: head.x - vector.x * i, y: head.y - vector.y * i }));
  const food = { x: head.x + vector.x * 6, y: head.y + vector.y * 6 };
  return {
    phase: 'ready', mode, snake, previousSnake: snake.map((cell) => ({ ...cell })),
    direction, food, score: 0, eaten: 0, level: 1, elapsed: 0,
    tickDuration: 155, accumulator: 0, countdown: 0,
    deathReason: null, impactCell: null, recordToBeat: 0,
  };
}

export class SnakeEngine {
  state: GameState;
  visualTime = 0;
  private queue: Direction[] = [];
  private countdownShown = 0;
  private lastSecond = 0;
  private onChange: (state: GameState) => void;
  private onEvent: (event: GameEvent) => void;

  constructor(onChange: (state: GameState) => void, onEvent: (event: GameEvent) => void) {
    this.state = createInitialState();
    this.onChange = onChange;
    this.onEvent = onEvent;
  }

  private notify() {
    this.onChange({ ...this.state, snake: [...this.state.snake] });
  }

  private emit(event: GameEvent) {
    this.onEvent(event);
  }

  start(mode: GameMode = this.state.mode, direction: Direction = 'right', recordToBeat = 0) {
    this.state = createInitialState(mode, direction);
    this.state.phase = 'countdown';
    this.state.countdown = 1.8;
    this.state.recordToBeat = recordToBeat;
    this.queue = [];
    this.countdownShown = 3;
    this.lastSecond = 0;
    this.emit({ type: 'start' });
    this.notify();
  }

  prepare(mode: GameMode) {
    this.state = createInitialState(mode);
    this.queue = [];
    this.notify();
  }

  queueDirection(direction: Direction) {
    if (this.state.phase !== 'playing' && this.state.phase !== 'countdown') return;
    const previous = this.queue.length ? this.queue[this.queue.length - 1] : this.state.direction;
    if (direction === previous || OPPOSITE[previous] === direction || this.queue.length >= 2) return;
    this.queue.push(direction);
    if (this.state.phase === 'playing') this.emit({ type: 'turn' });
  }

  pause() {
    if (this.state.phase === 'playing' || this.state.phase === 'countdown') {
      this.beforePause = this.state.phase;
      this.state.phase = 'paused';
      this.emit({ type: 'pause' });
      this.notify();
    }
  }

  private beforePause: Phase = 'playing';

  resume() {
    if (this.state.phase !== 'paused') return;
    this.state.phase = this.beforePause === 'countdown' ? 'countdown' : 'playing';
    this.emit({ type: 'resume' });
    this.notify();
  }

  togglePause() {
    if (this.state.phase === 'paused') this.resume();
    else this.pause();
  }

  update(delta: number) {
    const dt = Math.min(delta, 60);
    this.visualTime += dt / 1000;
    if (this.state.phase === 'countdown') {
      this.state.countdown -= dt / 1000;
      const shown = Math.max(1, Math.ceil(this.state.countdown / 0.6));
      if (this.state.countdown <= 0) {
        this.state.countdown = 0;
        this.state.phase = 'playing';
        this.state.accumulator = 0;
        this.emit({ type: 'go' });
        this.notify();
      } else if (shown !== this.countdownShown) {
        this.countdownShown = shown;
        this.notify();
      }
      return;
    }
    if (this.state.phase !== 'playing') return;
    this.state.elapsed += dt / 1000;
    const second = Math.floor(this.state.elapsed);
    if (second !== this.lastSecond) {
      this.lastSecond = second;
      this.notify();
    }
    this.state.accumulator += dt;
    while (this.state.accumulator >= this.state.tickDuration && this.state.phase === 'playing') {
      this.state.accumulator -= this.state.tickDuration;
      this.step();
    }
  }

  step() {
    const state = this.state;
    const nextDirection = this.queue.shift();
    if (nextDirection) state.direction = nextDirection;
    const vector = VECTORS[state.direction];
    const head = state.snake[0];
    let next = { x: head.x + vector.x, y: head.y + vector.y };
    if (state.mode === 'endless') {
      next.x = (next.x + COLS) % COLS;
      next.y = (next.y + ROWS) % ROWS;
    } else if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
      this.die('wall', { x: Math.max(0, Math.min(COLS - 1, next.x)), y: Math.max(0, Math.min(ROWS - 1, next.y)) });
      return;
    }
    const eating = next.x === state.food.x && next.y === state.food.y;
    const collisionLength = state.snake.length - (eating ? 0 : 1);
    if (state.snake.slice(0, collisionLength).some((cell) => cell.x === next.x && cell.y === next.y)) {
      this.die('self', next);
      return;
    }
    state.previousSnake = state.snake.map((cell) => ({ ...cell }));
    state.snake.unshift(next);
    if (eating) {
      state.eaten += 1;
      state.score += 10;
      const oldLevel = state.level;
      state.level = 1 + Math.floor(state.eaten / 5);
      state.tickDuration = Math.max(78, 155 - (state.level - 1) * 12);
      const eatenCell = { ...state.food };
      const food = freeCell(state.snake);
      if (!food) {
        state.phase = 'won';
        state.food = { x: -1, y: -1 };
        this.emit({ type: 'eat', cell: eatenCell, points: 10 });
        this.emit({ type: 'win' });
      } else {
        state.food = food;
        this.emit({ type: 'eat', cell: eatenCell, points: 10 });
        if (state.level > oldLevel) this.emit({ type: 'level', level: state.level });
      }
    } else {
      state.snake.pop();
    }
    this.notify();
  }

  private die(reason: 'wall' | 'self', cell: Cell) {
    this.state.phase = 'over';
    this.state.deathReason = reason;
    this.state.impactCell = cell;
    this.state.accumulator = this.state.tickDuration;
    this.emit({ type: 'death', reason, cell });
    this.notify();
  }

  get interpolation() {
    if (this.state.phase === 'over' || this.state.phase === 'won') return 1;
    if (this.state.phase === 'playing' || this.state.phase === 'paused') return Math.min(1, this.state.accumulator / this.state.tickDuration);
    return 1;
  }
}
