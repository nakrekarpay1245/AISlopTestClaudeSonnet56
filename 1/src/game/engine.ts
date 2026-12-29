import {
  BEST_SCORE_STORAGE_KEY,
  COMBO_MAX,
  COMBO_WINDOW_MS,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_SNAKE_LENGTH,
  LOTUS_DURATION_MS,
  MONOLITH_TELEGRAPH_MS,
  STAGES,
  SURGE_MULTIPLIER,
  getStageForFruits,
} from './constants';
import {
  Direction,
  Fruit,
  GameMode,
  GamePhase,
  GameState,
  GridPoint,
  HudSnapshot,
  Monolith,
  PorcelainShard,
} from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage restriction
  }
}

function isOpposite(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

function directionDelta(dir: Direction): GridPoint {
  switch (dir) {
    case 'UP':
      return { x: 0, y: -1 };
    case 'DOWN':
      return { x: 0, y: 1 };
    case 'LEFT':
      return { x: -1, y: 0 };
    case 'RIGHT':
      return { x: 1, y: 0 };
  }
}

function generateCracklePaths(cols: number, rows: number): { points: { x: number; y: number }[] }[] {
  const paths: { points: { x: number; y: number }[] }[] = [];
  const count = 14;
  for (let i = 0; i < count; i++) {
    let x = Math.random() * cols;
    let y = Math.random() * rows;
    let angle = Math.random() * Math.PI * 2;
    const pts = [{ x, y }];
    const segs = 4 + Math.floor(Math.random() * 5);
    for (let s = 0; s < segs; s++) {
      angle += (Math.random() - 0.5) * 1.1;
      const len = 1.1 + Math.random() * 2.2;
      x = Math.max(0.2, Math.min(cols - 0.2, x + Math.cos(angle) * len));
      y = Math.max(0.2, Math.min(rows - 0.2, y + Math.sin(angle) * len));
      pts.push({ x, y });
    }
    paths.push({ points: pts });
  }
  return paths;
}

function createInitialSnake(cols: number, rows: number): GridPoint[] {
  const startX = Math.floor(cols * 0.35);
  const startY = Math.floor(rows / 2);
  const segments: GridPoint[] = [];
  for (let i = 0; i < INITIAL_SNAKE_LENGTH; i++) {
    segments.push({ x: startX - i, y: startY });
  }
  return segments;
}

function isCellOccupied(
  x: number,
  y: number,
  snake: GridPoint[],
  monoliths: Monolith[],
  extraAvoid?: GridPoint | null
): boolean {
  for (const seg of snake) {
    if (seg.x === x && seg.y === y) return true;
  }
  for (const m of monoliths) {
    if (m.x === x && m.y === y) return true;
  }
  if (extraAvoid && extraAvoid.x === x && extraAvoid.y === y) return true;
  return false;
}

function spawnFreeCell(
  cols: number,
  rows: number,
  snake: GridPoint[],
  monoliths: Monolith[],
  extraAvoid?: GridPoint | null
): GridPoint {
  const candidates: GridPoint[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!isCellOccupied(x, y, snake, monoliths, extraAvoid)) {
        candidates.push({ x, y });
      }
    }
  }
  if (candidates.length === 0) {
    return { x: 0, y: 0 };
  }
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function spawnFruit(
  kind: 'PERSIMMON' | 'LOTUS',
  state: Pick<GameState, 'cols' | 'rows' | 'snake' | 'monoliths' | 'elapsedMs'>,
  avoid?: GridPoint | null
): Fruit {
  const pos = spawnFreeCell(state.cols, state.rows, state.snake, state.monoliths, avoid);
  return {
    x: pos.x,
    y: pos.y,
    kind,
    spawnedAt: state.elapsedMs,
    expiresAt: kind === 'LOTUS' ? state.elapsedMs + LOTUS_DURATION_MS : null,
    pulsePhase: Math.random() * Math.PI * 2,
  };
}

export function createInitialGameState(phase: GamePhase = 'TITLE', mode: GameMode = 'KILN'): GameState {
  const snake = createInitialSnake(GRID_COLS, GRID_ROWS);
  const prevSnake = snake.map((p) => ({ ...p }));
  const baseStage = STAGES[0];
  const bestScore = loadBestScore();

  const tempState = {
    cols: GRID_COLS,
    rows: GRID_ROWS,
    snake,
    monoliths: [] as Monolith[],
    elapsedMs: 0,
  };

  const persimmon = spawnFruit('PERSIMMON', tempState);

  return {
    phase,
    mode,
    cols: GRID_COLS,
    rows: GRID_ROWS,
    snake,
    prevSnake,
    dir: 'RIGHT',
    dirQueue: [],
    pendingGrowth: 0,
    elapsedMs: 0,
    tickAccumulatorMs: 0,
    currentTickMs: baseStage.tickMs,
    isSurging: false,
    gameOverAtMs: 0,
    score: 0,
    bestScore,
    isNewBest: false,
    fruitsEaten: 0,
    combo: 1,
    comboTimerMs: 0,
    comboWindowMs: COMBO_WINDOW_MS,
    stageIndex: 0,
    persimmon,
    lotus: null,
    monoliths: [],
    nextLotusAtMs: 11000,
    digestPulses: [],
    veins: [],
    particles: [],
    shards: [],
    shockwaves: [],
    floatingTexts: [],
    cracklePaths: generateCracklePaths(GRID_COLS, GRID_ROWS),
    shakeMagnitude: 0,
    deathImpactPos: null,
    tongueTimer: 0,
  };
}

export function startNewRun(state: GameState, mode?: GameMode): GameState {
  const chosenMode = mode ?? state.mode;
  const fresh = createInitialGameState('PLAYING', chosenMode);
  soundEngine.unlock();
  soundEngine.playStart();
  soundEngine.syncState('PLAYING', 0, 1, false);
  return fresh;
}

export function queueDirection(state: GameState, nextDir: Direction): void {
  if (state.phase !== 'PLAYING') return;
  const lastPlanned =
    state.dirQueue.length > 0 ? state.dirQueue[state.dirQueue.length - 1] : state.dir;
  if (nextDir === lastPlanned || isOpposite(nextDir, lastPlanned)) {
    return;
  }
  if (state.dirQueue.length < 2) {
    state.dirQueue.push(nextDir);
  }
}

function spawnMonolithPair(state: GameState): void {
  const { cols, rows, snake, monoliths, persimmon, lotus, dir } = state;
  const head = snake[0];
  const delta = directionDelta(dir);

  const isSafeSpot = (x: number, y: number): boolean => {
    // Keep at least 2 tiles away from walls so edges remain spacious
    if (x < 2 || x > cols - 3 || y < 2 || y > rows - 3) return false;
    if (isCellOccupied(x, y, snake, monoliths, persimmon)) return false;
    if (lotus && lotus.x === x && lotus.y === y) return false;
    const manhattan = Math.abs(x - head.x) + Math.abs(y - head.y);
    if (manhattan <= 5) return false;

    // Never spawn directly ahead in the snake's forward ray up to 8 tiles
    for (let step = 1; step <= 8; step++) {
      if (head.x + delta.x * step === x && head.y + delta.y * step === y) {
        return false;
      }
    }
    return true;
  };

  for (let attempt = 0; attempt < 90; attempt++) {
    const x1 = 2 + Math.floor(Math.random() * (cols - 4));
    const y1 = 2 + Math.floor(Math.random() * (rows - 4));
    const x2 = cols - 1 - x1;
    const y2 = rows - 1 - y1;
    if (x1 === x2 && y1 === y2) continue;

    if (isSafeSpot(x1, y1) && isSafeSpot(x2, y2)) {
      const activeAt = state.elapsedMs + MONOLITH_TELEGRAPH_MS;
      state.monoliths.push(
        { x: x1, y: y1, spawnedAt: state.elapsedMs, activeAt, runeSeed: Math.random() * 100 },
        { x: x2, y: y2, spawnedAt: state.elapsedMs, activeAt, runeSeed: Math.random() * 100 }
      );
      soundEngine.playMonolithWarn();
      return;
    }
  }
}

function addGoldVeinsAt(state: GameState, gx: number, gy: number, count: number): void {
  const cx = gx + 0.5;
  const cy = gy + 0.5;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 1.2 + Math.random() * 2.4;
    const ex = Math.max(0.15, Math.min(state.cols - 0.15, cx + Math.cos(angle) * dist));
    const ey = Math.max(0.15, Math.min(state.rows - 0.15, cy + Math.sin(angle) * dist));
    const midAngle = angle + (Math.random() - 0.5) * 0.9;
    const midDist = dist * 0.5;
    state.veins.push({
      x1: cx,
      y1: cy,
      x2: ex,
      y2: ey,
      cx: cx + Math.cos(midAngle) * midDist,
      cy: cy + Math.sin(midAngle) * midDist,
      alpha: 0.02,
      targetAlpha: 0.34 + Math.random() * 0.28,
      width: 1.1 + Math.random() * 1.4,
    });
  }
  if (state.veins.length > 90) {
    state.veins.splice(0, state.veins.length - 90);
  }
}

function spawnEatParticles(state: GameState, gx: number, gy: number, isLotus: boolean): void {
  const cx = gx + 0.5;
  const cy = gy + 0.5;
  const count = isLotus ? 32 : 18;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (isLotus ? 2.5 : 1.6) + Math.random() * 4.5;
    const isGold = isLotus || Math.random() > 0.42;
    state.particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 1.8 + Math.random() * 3.2,
      life: 0,
      maxLife: 0.42 + Math.random() * 0.45,
      color: isGold ? '#f6d365' : '#ef6351',
      glow: true,
      drag: 0.93,
    });
  }

  state.shockwaves.push({
    x: cx,
    y: cy,
    radius: 0.25,
    maxRadius: isLotus ? 4.2 : 2.5,
    color: isLotus ? '#ffe07d' : '#f28b66',
    life: 0,
    maxLife: isLotus ? 0.65 : 0.45,
    lineWidth: isLotus ? 3.2 : 2.2,
  });
}

function triggerGameOver(state: GameState, impactPos: GridPoint): void {
  state.phase = 'GAMEOVER';
  state.gameOverAtMs = state.elapsedMs;
  state.isSurging = false;
  state.deathImpactPos = impactPos;
  state.shakeMagnitude = 16;

  soundEngine.playShatter();
  soundEngine.syncState('GAMEOVER', state.stageIndex, state.combo, false);

  const stage = STAGES[state.stageIndex] ?? STAGES[0];
  const shards: PorcelainShard[] = [];

  state.snake.forEach((seg, idx) => {
    const cx = seg.x + 0.5;
    const cy = seg.y + 0.5;
    const shardsPerSeg = idx === 0 ? 6 : 3;
    for (let s = 0; s < shardsPerSeg; s++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * (idx === 0 ? 7.5 : 5.2);
      const size = (idx === 0 ? 0.34 : 0.24) + Math.random() * 0.2;
      const sides = 3 + Math.floor(Math.random() * 2);
      const verts: { x: number; y: number }[] = [];
      for (let v = 0; v < sides; v++) {
        const va = (v / sides) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const vr = size * (0.55 + Math.random() * 0.45);
        verts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
      }
      shards.push({
        x: cx + (Math.random() - 0.5) * 0.25,
        y: cy + (Math.random() - 0.5) * 0.25,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 14,
        size,
        vertices: verts,
        fill: s % 3 === 0 ? '#d8b454' : stage.porcelainBody,
        goldEdge: Math.random() > 0.35,
        life: 0,
        maxLife: 1.8 + Math.random() * 1.4,
      });
    }
  });

  state.shards.push(...shards);

  // Impact gold/ember sparks
  const ix = impactPos.x + 0.5;
  const iy = impactPos.y + 0.5;
  for (let i = 0; i < 36; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 2 + Math.random() * 8;
    state.particles.push({
      x: ix,
      y: iy,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: 2 + Math.random() * 3.5,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.65,
      color: i % 2 === 0 ? '#f6d365' : '#ff7b5c',
      glow: true,
      drag: 0.92,
    });
  }

  state.shockwaves.push({
    x: ix,
    y: iy,
    radius: 0.2,
    maxRadius: 5.5,
    color: '#f6d365',
    life: 0,
    maxLife: 0.75,
    lineWidth: 3.5,
  });
}

function stepSnakeTick(state: GameState): void {
  // Save previous positions for smooth visual interpolation
  state.prevSnake = state.snake.map((p) => ({ ...p }));

  if (state.dirQueue.length > 0) {
    const nextDir = state.dirQueue.shift()!;
    if (!isOpposite(nextDir, state.dir)) {
      state.dir = nextDir;
      soundEngine.playTurn(nextDir);
    }
  }

  const delta = directionDelta(state.dir);
  const head = state.snake[0];
  const nextHead: GridPoint = { x: head.x + delta.x, y: head.y + delta.y };

  // 1. Wall collision
  if (
    nextHead.x < 0 ||
    nextHead.x >= state.cols ||
    nextHead.y < 0 ||
    nextHead.y >= state.rows
  ) {
    triggerGameOver(state, {
      x: Math.max(0, Math.min(state.cols - 1, nextHead.x)),
      y: Math.max(0, Math.min(state.rows - 1, nextHead.y)),
    });
    return;
  }

  // 2. Active monolith collision
  for (const m of state.monoliths) {
    if (state.elapsedMs >= m.activeAt && m.x === nextHead.x && m.y === nextHead.y) {
      triggerGameOver(state, nextHead);
      return;
    }
  }

  // 3. Self collision (tail is safe if not growing this tick)
  const willGrow = state.pendingGrowth > 0;
  const checkLength = willGrow ? state.snake.length : state.snake.length - 1;
  for (let i = 0; i < checkLength; i++) {
    if (state.snake[i].x === nextHead.x && state.snake[i].y === nextHead.y) {
      triggerGameOver(state, nextHead);
      return;
    }
  }

  // Advance snake
  state.snake.unshift(nextHead);
  let poppedTail: GridPoint | undefined;
  if (willGrow) {
    state.pendingGrowth -= 1;
  } else {
    poppedTail = state.snake.pop();
  }

  // 4. Check eating Persimmon
  if (nextHead.x === state.persimmon.x && nextHead.y === state.persimmon.y) {
    if (poppedTail) {
      state.snake.push(poppedTail);
      poppedTail = undefined;
    } else {
      state.pendingGrowth += 1;
    }
    handleFruitEaten(state, false, nextHead);
    state.persimmon = spawnFruit('PERSIMMON', state, state.lotus);
  }

  // 5. Check eating Golden Lotus
  if (state.lotus && nextHead.x === state.lotus.x && nextHead.y === state.lotus.y) {
    if (poppedTail) {
      state.snake.push(poppedTail);
      poppedTail = undefined;
      state.pendingGrowth += 1;
    } else {
      state.pendingGrowth += 2;
    }
    handleFruitEaten(state, true, nextHead);
    state.lotus = null;
    state.nextLotusAtMs = state.elapsedMs + 13000 + Math.random() * 6000;
  }
}

function handleFruitEaten(state: GameState, isLotus: boolean, pos: GridPoint): void {
  // Update combo
  if (state.comboTimerMs > 0) {
    state.combo = Math.min(COMBO_MAX, state.combo + 1);
  } else {
    state.combo = 1;
  }
  state.comboTimerMs = state.comboWindowMs;

  const basePoints = isLotus ? 320 : 100;
  const surgeBonus = state.isSurging ? 1.5 : 1.0;
  const points = Math.round(basePoints * state.combo * surgeBonus);

  state.score += points;
  state.fruitsEaten += 1;

  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    state.isNewBest = true;
    saveBestScore(state.bestScore);
  }

  // Visuals & audio
  soundEngine.playEat(state.combo, isLotus);
  state.digestPulses.push({ progress: 0, speed: 1.6, intensity: isLotus ? 1.45 : 1.0 });
  addGoldVeinsAt(state, pos.x, pos.y, isLotus ? 5 : 3);
  spawnEatParticles(state, pos.x, pos.y, isLotus);
  state.shakeMagnitude = Math.max(state.shakeMagnitude, isLotus ? 7 : 3.2);

  state.floatingTexts.push({
    x: pos.x + 0.5,
    y: pos.y + 0.15,
    vy: -1.4,
    text: `+${points}`,
    subtext: state.combo > 1 ? `×${state.combo}${state.isSurging ? ' SURGE' : ''}` : state.isSurging ? 'SURGE' : undefined,
    color: isLotus ? '#ffe27a' : '#f7cf70',
    life: 0,
    maxLife: 0.95,
  });

  // Stage progression
  const newStage = getStageForFruits(state.fruitsEaten);
  if (newStage.index > state.stageIndex) {
    state.stageIndex = newStage.index;
    soundEngine.playStageUp();
    state.shakeMagnitude = Math.max(state.shakeMagnitude, 6.5);
    state.floatingTexts.push({
      x: state.cols / 2,
      y: state.rows * 0.32,
      vy: -0.55,
      text: `STAGE ${newStage.roman} · ${newStage.name.toUpperCase()}`,
      color: '#ffe89e',
      life: 0,
      maxLife: 1.9,
    });
  }

  // Speed curve (Kiln uses stage speed; Classic scales smoothly with fruits eaten)
  if (state.mode === 'KILN') {
    state.currentTickMs = Math.max(76, newStage.tickMs - Math.floor(state.fruitsEaten * 0.45));
    const targetMonoliths = newStage.monolithPairs * 2;
    if (state.monoliths.length < targetMonoliths) {
      spawnMonolithPair(state);
    }
  } else {
    state.currentTickMs = Math.max(72, 126 - state.fruitsEaten * 1.4);
  }
}

export function updateGameState(state: GameState, dtMs: number): void {
  const clampedDt = Math.min(dtMs, 50);
  const dtSec = clampedDt / 1000;

  // Decay screen shake
  state.shakeMagnitude *= Math.pow(0.0015, dtSec);
  if (state.shakeMagnitude < 0.05) state.shakeMagnitude = 0;

  // Animate veins gently
  for (const v of state.veins) {
    v.alpha += (v.targetAlpha - v.alpha) * Math.min(1, dtSec * 3.5);
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dtSec;
    if (p.life >= p.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
    const dragFactor = Math.pow(p.drag, dtSec * 60);
    p.vx *= dragFactor;
    p.vy *= dragFactor;
  }

  // Update shockwaves
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.life += dtSec;
    if (sw.life >= sw.maxLife) {
      state.shockwaves.splice(i, 1);
      continue;
    }
    const t = sw.life / sw.maxLife;
    sw.radius = sw.maxRadius * (1 - Math.pow(1 - t, 3));
  }

  // Update porcelain shards
  for (let i = state.shards.length - 1; i >= 0; i--) {
    const sh = state.shards[i];
    sh.life += dtSec;
    if (sh.life >= sh.maxLife) {
      state.shards.splice(i, 1);
      continue;
    }
    sh.x += sh.vx * dtSec;
    sh.y += sh.vy * dtSec;
    sh.vx *= Math.pow(0.92, dtSec * 60);
    sh.vy *= Math.pow(0.92, dtSec * 60);
    sh.angle += sh.vAngle * dtSec;
    sh.vAngle *= Math.pow(0.95, dtSec * 60);
  }

  // Update floating texts
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life += dtSec;
    if (ft.life >= ft.maxLife) {
      state.floatingTexts.splice(i, 1);
      continue;
    }
    ft.y += ft.vy * dtSec;
  }

  if (state.phase !== 'PLAYING') {
    state.elapsedMs += clampedDt * 0.4;
    return;
  }

  state.elapsedMs += clampedDt;
  state.tongueTimer += dtSec;

  // Combo decay
  if (state.comboTimerMs > 0) {
    state.comboTimerMs = Math.max(0, state.comboTimerMs - clampedDt);
    if (state.comboTimerMs === 0) {
      state.combo = 1;
    }
  }

  // Digest pulses travel down snake body
  for (let i = state.digestPulses.length - 1; i >= 0; i--) {
    const dp = state.digestPulses[i];
    dp.progress += dp.speed * dtSec;
    if (dp.progress >= 1.1) {
      state.digestPulses.splice(i, 1);
    }
  }

  // Lotus spawn / expiry (in KILN mode)
  if (state.mode === 'KILN') {
    if (state.lotus && state.lotus.expiresAt !== null && state.elapsedMs >= state.lotus.expiresAt) {
      state.lotus = null;
      state.nextLotusAtMs = state.elapsedMs + 12000 + Math.random() * 6000;
    } else if (!state.lotus && state.elapsedMs >= state.nextLotusAtMs && state.fruitsEaten >= 2) {
      state.lotus = spawnFruit('LOTUS', state, state.persimmon);
    }
  }

  // Surge ember trail
  if (state.isSurging && Math.random() < 0.45) {
    const tail = state.snake[state.snake.length - 1];
    state.particles.push({
      x: tail.x + 0.5 + (Math.random() - 0.5) * 0.3,
      y: tail.y + 0.5 + (Math.random() - 0.5) * 0.3,
      vx: (Math.random() - 0.5) * 0.8,
      vy: (Math.random() - 0.5) * 0.8,
      size: 1.6 + Math.random() * 2.2,
      life: 0,
      maxLife: 0.35,
      color: '#ffd466',
      glow: true,
      drag: 0.94,
    });
  }

  // Fixed-timestep tick progression
  const effectiveTickMs = state.isSurging
    ? Math.max(46, state.currentTickMs * SURGE_MULTIPLIER)
    : state.currentTickMs;

  state.tickAccumulatorMs += clampedDt;
  while (state.tickAccumulatorMs >= effectiveTickMs && state.phase === 'PLAYING') {
    state.tickAccumulatorMs -= effectiveTickMs;
    stepSnakeTick(state);
  }

  soundEngine.syncState(state.phase, state.stageIndex, state.combo, state.isSurging);
}

export function getTickProgress(state: GameState): number {
  if (state.phase !== 'PLAYING') return 1;
  const effectiveTickMs = state.isSurging
    ? Math.max(46, state.currentTickMs * SURGE_MULTIPLIER)
    : state.currentTickMs;
  return Math.max(0, Math.min(1, state.tickAccumulatorMs / effectiveTickMs));
}

export function buildHudSnapshot(state: GameState): HudSnapshot {
  const stage = STAGES[state.stageIndex] ?? STAGES[0];
  return {
    phase: state.phase,
    mode: state.mode,
    score: state.score,
    bestScore: state.bestScore,
    isNewBest: state.isNewBest,
    length: state.snake.length,
    fruitsEaten: state.fruitsEaten,
    combo: state.combo,
    comboProgress: state.comboTimerMs / state.comboWindowMs,
    stageIndex: state.stageIndex,
    stageRoman: stage.roman,
    stageName: stage.name,
    isSurging: state.isSurging,
  };
}
