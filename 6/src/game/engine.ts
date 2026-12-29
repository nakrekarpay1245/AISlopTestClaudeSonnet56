import { SoundEngine } from './audio';
import {
  DIRS,
  GRID,
  OPPOSITE,
  ROMAN,
  stageForStars,
  stageName,
  tickForStage,
  type Dir,
  type FloatText,
  type Food,
  type GameState,
  type HudSnapshot,
  type Particle,
  type Point,
  type Ripple,
} from './types';

const BEST_KEY = 'kuyrukyildizi_best_v1';
const MUTE_KEY = 'kuyrukyildizi_mute_v1';
const COMBO_WINDOW = 4.4; // seconds to keep the chain alive
const SUPERNOVA_TTL = 10.5;

const key = (p: Point) => `${p.x},${p.y}`;
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function loadBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export class GameEngine {
  state: GameState = 'menu';
  segments: Point[] = [];
  prevSegments: Point[] = [];
  dir: Dir = 'right';
  dirQueue: Dir[] = [];
  food: Food = { x: 15, y: 10, kind: 'star', spawnTime: 0, ttl: Infinity };

  particles: Particle[] = [];
  ripples: Ripple[] = [];
  floatTexts: FloatText[] = [];

  score = 0;
  best = loadBest();
  stars = 0;
  combo = 0;
  bestCombo = 0;
  comboTimer = 0;
  stage = 0;
  elapsed = 0;
  isNewRecord = false;

  time = 0;
  accumulator = 0;
  tickMs = 150;
  eatPop = 0;
  deathFade = 1;
  shake = 0;
  flash = 0;
  banner = '';
  bannerTimer = 0;
  private tailSparkClock = 0;
  private attractReset = 0;
  private deadAt = -10;
  private lastHudKey = '';
  private pendingSupernova = false;

  sound: SoundEngine;
  onHud: (h: HudSnapshot) => void;

  constructor(onHud: (h: HudSnapshot) => void) {
    this.onHud = onHud;
    this.sound = new SoundEngine(loadMuted());
    this.initAttract();
  }

  private hudSnapshot(): HudSnapshot {
    return {
      state: this.state,
      score: this.score,
      best: this.best,
      stars: this.stars,
      combo: this.combo,
      stage: this.stage,
      stageName: stageName(this.stage),
      length: this.segments.length,
      elapsed: this.elapsed,
      bestCombo: this.bestCombo,
      isNewRecord: this.isNewRecord,
      muted: this.sound.isMuted(),
      banner: this.banner,
    };
  }

  notifyHud(force = false): void {
    const h = this.hudSnapshot();
    const k = [
      h.state,
      h.score,
      h.best,
      h.stars,
      h.combo,
      h.stage,
      h.length,
      Math.floor(h.elapsed),
      h.bestCombo,
      h.isNewRecord,
      h.muted,
      h.banner,
    ].join('|');
    if (force || k !== this.lastHudKey) {
      this.lastHudKey = k;
      this.onHud(h);
    }
  }

  get comboFraction(): number {
    return this.combo > 0 ? clamp(this.comboTimer / COMBO_WINDOW, 0, 1) : 0;
  }

  get interp(): number {
    if (this.state === 'dead' || this.state === 'paused') return 1;
    return clamp(this.accumulator / this.tickMs, 0, 1);
  }

  private makeBody(head: Point, dir: Dir, length: number): Point[] {
    const d = DIRS[dir];
    const out: Point[] = [];
    for (let i = 0; i < length; i++) {
      out.push({ x: head.x - d.x * i, y: head.y - d.y * i });
    }
    return out;
  }

  initAttract(): void {
    this.state = 'menu';
    this.dir = 'right';
    this.dirQueue = [];
    this.segments = this.makeBody({ x: 8, y: 10 }, 'right', 5);
    this.prevSegments = this.segments.map((p) => ({ ...p }));
    this.particles = [];
    this.ripples = [];
    this.floatTexts = [];
    this.combo = 0;
    this.comboTimer = 0;
    this.tickMs = 155;
    this.accumulator = 0;
    this.deathFade = 1;
    this.attractReset = 0;
    this.spawnFood('star');
    this.sound.setDroneActive(false);
    this.notifyHud(true);
  }

  startGame(initialDir: Dir = 'right'): void {
    this.sound.unlock();
    this.sound.setDroneActive(true);
    this.state = 'playing';
    this.dir = initialDir;
    this.dirQueue = [];
    const head = { x: Math.floor(GRID / 2), y: Math.floor(GRID / 2) };
    this.segments = this.makeBody(head, initialDir, 4);
    this.prevSegments = this.segments.map((p) => ({ ...p }));
    this.particles = [];
    this.ripples = [];
    this.floatTexts = [];
    this.score = 0;
    this.stars = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.comboTimer = 0;
    this.stage = 0;
    this.elapsed = 0;
    this.accumulator = 0;
    this.tickMs = tickForStage(0);
    this.eatPop = 0;
    this.deathFade = 1;
    this.shake = 0;
    this.flash = 0.45;
    this.banner = '';
    this.bannerTimer = 0;
    this.isNewRecord = false;
    this.pendingSupernova = false;
    this.spawnFood('star');
    this.emitBurst(head.x + 0.5, head.y + 0.5, 22, ['#fff6d5', '#ffc85a', '#ff9d3b'], 4.5);
    this.addRipple(head.x + 0.5, head.y + 0.5, 4.5, 'rgba(255,214,130,0.55)', 2);
    this.sound.playStart();
    this.notifyHud(true);
  }

  togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.sound.setDroneActive(false);
      this.notifyHud(true);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.sound.setDroneActive(true);
      this.notifyHud(true);
    }
  }

  toggleMute(): void {
    this.sound.unlock();
    this.sound.setMuted(!this.sound.isMuted());
    try {
      localStorage.setItem(MUTE_KEY, this.sound.isMuted() ? '1' : '0');
    } catch {
      /* ignore */
    }
    this.notifyHud(true);
  }

  /** Queue a direction change (max 2 buffered turns, no 180° reversal). */
  input(dir: Dir): void {
    this.sound.unlock();
    if (this.state === 'menu') {
      this.startGame(dir);
      return;
    }
    if (this.state === 'dead') {
      if (this.time - this.deadAt > 0.42) this.startGame(dir);
      return;
    }
    if (this.state !== 'playing') return;

    const last = this.dirQueue.length ? this.dirQueue[this.dirQueue.length - 1] : this.dir;
    if (dir === last || dir === OPPOSITE[last]) return;
    if (this.dirQueue.length < 2) {
      this.dirQueue.push(dir);
      this.sound.playTurn();
    }
  }

  /** Any key restarts on death. */
  anyKeyRestart(): void {
    this.sound.unlock();
    if (this.state === 'dead') {
      if (this.time - this.deadAt > 0.42) this.startGame('right');
    } else if (this.state === 'menu') {
      this.startGame('right');
    }
  }

  private spawnFood(kind: Food['kind']): void {
    const occupied = new Set(this.segments.map(key));
    const free: Point[] = [];
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (!free.length) return;
    // Slight preference for cells not right in front of the head for readability
    const p = free[Math.floor(Math.random() * free.length)];
    this.food = {
      x: p.x,
      y: p.y,
      kind,
      spawnTime: this.time,
      ttl: kind === 'supernova' ? SUPERNOVA_TTL : Infinity,
    };
  }

  private emitBurst(
    x: number,
    y: number,
    count: number,
    colors: string[],
    speed: number,
    life = 0.75
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.25 + Math.random() * 0.85);
      const maxLife = life * (0.5 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: maxLife,
        maxLife,
        size: 0.06 + Math.random() * 0.14,
        color: colors[Math.floor(Math.random() * colors.length)],
        drag: 2.2 + Math.random() * 1.6,
        glow: Math.random() > 0.3,
      });
    }
    if (this.particles.length > 340) this.particles.splice(0, this.particles.length - 340);
  }

  private addRipple(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    width = 1.5,
    life = 0.65
  ): void {
    this.ripples.push({ x, y, radius: 0.15, maxRadius, life, maxLife: life, color, width });
  }

  private addText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatTexts.push({ x, y, text, color, scale, life: 1.05, maxLife: 1.05 });
  }

  private step(): void {
    // Consume one buffered turn
    if (this.dirQueue.length) {
      const next = this.dirQueue.shift()!;
      if (next !== OPPOSITE[this.dir]) this.dir = next;
    }

    const d = DIRS[this.dir];
    const head = this.segments[0];
    const next: Point = { x: head.x + d.x, y: head.y + d.y };
    const willEat = same(next, this.food);

    const outOfBounds = next.x < 0 || next.x >= GRID || next.y < 0 || next.y >= GRID;
    const bodyLimit = willEat ? this.segments.length : this.segments.length - 1;
    let hitSelf = false;
    for (let i = 0; i < bodyLimit; i++) {
      if (same(next, this.segments[i])) {
        hitSelf = true;
        break;
      }
    }

    if (outOfBounds || hitSelf) {
      if (this.state === 'menu') {
        this.initAttract();
        return;
      }
      this.die();
      return;
    }

    this.prevSegments = this.segments.map((p) => ({ ...p }));
    this.segments.unshift(next);
    if (!willEat) {
      this.segments.pop();
    } else {
      this.onEat();
    }
  }

  private onEat(): void {
    const fx = this.food.x + 0.5;
    const fy = this.food.y + 0.5;
    const supernova = this.food.kind === 'supernova';

    const playing = this.state === 'playing';
    if (playing) {
      this.combo = this.comboTimer > 0 ? Math.min(this.combo + 1, 9) : 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.comboTimer = COMBO_WINDOW;
      this.stars += 1;
    }

    const points = playing ? (10 + (this.combo - 1) * 5) * (supernova ? 3 : 1) : 0;
    if (playing) {
      this.score += points;
      if (this.score > this.best) {
        this.best = this.score;
        this.isNewRecord = true;
        try {
          localStorage.setItem(BEST_KEY, String(this.best));
        } catch {
          /* ignore */
        }
      }
    }

    this.eatPop = 1;
    this.shake = Math.max(this.shake, supernova ? 9 : 3.2);
    this.flash = Math.max(this.flash, supernova ? 0.5 : 0.16);

    const colors = supernova
      ? ['#fff7e6', '#ffd0a0', '#ff7ab8', '#c88cff', '#ffe066']
      : ['#ffffff', '#bdf2ff', '#66d4ff', '#ffe6a0'];
    this.emitBurst(fx, fy, supernova ? 48 : 26, colors, supernova ? 7.5 : 5.2, supernova ? 1.1 : 0.8);
    this.addRipple(fx, fy, supernova ? 6.2 : 3.6, supernova ? 'rgba(255,170,220,0.7)' : 'rgba(150,230,255,0.6)', supernova ? 2.6 : 1.6);
    this.addRipple(fx, fy, supernova ? 9 : 5, 'rgba(255,215,140,0.22)', 1, 0.9);
    if (playing) {
      this.addText(
        fx,
        fy - 0.3,
        `+${points}${this.combo > 1 ? `  ×${this.combo}` : ''}`,
        supernova ? '#ffd0ef' : this.combo > 2 ? '#ffe6a3' : '#c9f4ff',
        supernova ? 1.35 : 1
      );
      this.sound.playEat(this.combo, supernova);
    }

    // Stage evolution
    const nextStage = stageForStars(this.stars);
    if (nextStage > this.stage && this.state === 'playing') {
      this.stage = nextStage;
      this.tickMs = tickForStage(nextStage);
      this.banner = `${ROMAN[Math.min(nextStage, ROMAN.length - 1)]} · ${stageName(nextStage)}`;
      this.bannerTimer = 2.8;
      this.flash = Math.max(this.flash, 0.42);
      this.shake = Math.max(this.shake, 6);
      this.addRipple(GRID / 2, GRID / 2, 16, 'rgba(255,210,130,0.35)', 2, 1.3);
      this.sound.playStage();
    }

    // Every 5th star makes the next spawn a timed Supernova
    this.pendingSupernova = playing && this.stars % 5 === 0;
    this.spawnFood(this.pendingSupernova ? 'supernova' : 'star');
    this.pendingSupernova = false;
    this.notifyHud();
  }

  private die(): void {
    this.state = 'dead';
    this.deadAt = this.time;
    this.deathFade = 1;
    this.shake = 15;
    this.flash = 0.75;
    this.combo = 0;
    this.comboTimer = 0;
    this.sound.setDroneActive(false);
    this.sound.playDeath();

    const head = this.segments[0];
    this.addRipple(head.x + 0.5, head.y + 0.5, 8, 'rgba(255,150,90,0.75)', 3, 0.9);
    this.addRipple(head.x + 0.5, head.y + 0.5, 13, 'rgba(255,110,70,0.3)', 1.5, 1.2);

    this.segments.forEach((p, i) => {
      const t = i / Math.max(1, this.segments.length - 1);
      this.emitBurst(
        p.x + 0.5,
        p.y + 0.5,
        i === 0 ? 20 : 3,
        ['#fff2c2', '#ffb852', '#ff7738', '#c44b2b'],
        3.2 + (1 - t) * 4,
        1.25
      );
    });
    this.notifyHud(true);
  }

  update(dt: number): void {
    this.time += dt;
    this.eatPop = Math.max(0, this.eatPop - dt * 3.6);
    this.shake = Math.max(0, this.shake - dt * 26);
    this.flash = Math.max(0, this.flash - dt * 1.9);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.banner = '';
        this.notifyHud();
      }
    }

    if (this.state === 'dead') {
      this.deathFade = Math.max(0, this.deathFade - dt * 2.1);
    }

    if (this.state === 'playing') {
      this.elapsed += dt;
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.comboTimer = 0;
          this.combo = 0;
          this.notifyHud();
        }
      }
      if (this.food.kind === 'supernova') {
        this.food.ttl -= dt;
        if (this.food.ttl <= 0) {
          this.sound.playExpire();
          this.addRipple(this.food.x + 0.5, this.food.y + 0.5, 3, 'rgba(255,150,200,0.35)', 1.4);
          this.spawnFood('star');
        }
      }

      this.accumulator += dt * 1000;
      let guard = 0;
      while (this.accumulator >= this.tickMs && this.state === 'playing' && guard++ < 4) {
        this.accumulator -= this.tickMs;
        this.step();
      }
    } else if (this.state === 'menu') {
      this.accumulator += dt * 1000;
      let guard = 0;
      while (this.accumulator >= this.tickMs && this.state === 'menu' && guard++ < 4) {
        this.accumulator -= this.tickMs;
        this.autopilotStep();
        this.step();
      }
      if (this.segments.length >= 15) {
        this.attractReset += dt;
        if (this.attractReset > 0.7) this.initAttract();
      }
    }

    // Tail ember trail while alive
    if ((this.state === 'playing' || this.state === 'menu') && this.segments.length > 0) {
      this.tailSparkClock += dt;
      if (this.tailSparkClock > 0.055) {
        this.tailSparkClock = 0;
        const tail = this.segments[this.segments.length - 1];
        this.particles.push({
          x: tail.x + 0.5 + (Math.random() - 0.5) * 0.25,
          y: tail.y + 0.5 + (Math.random() - 0.5) * 0.25,
          vx: (Math.random() - 0.5) * 0.7,
          vy: -0.3 - Math.random() * 0.7,
          life: 0.55 + Math.random() * 0.45,
          maxLife: 1.0,
          size: 0.05 + Math.random() * 0.09,
          color: Math.random() > 0.5 ? '#ffbe63' : '#ff8a3c',
          drag: 1.5,
          glow: true,
        });
      }
    }

    // Particle physics
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.ripples.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.radius = 0.15 + (r.maxRadius - 0.15) * (1 - Math.pow(1 - prog, 3));
    }

    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const t = this.floatTexts[i];
      t.life -= dt;
      if (t.life <= 0) this.floatTexts.splice(i, 1);
      else t.y -= dt * 1.25;
    }
  }

  /** Breadth-first search toward the star for the title-screen demo. */
  private autopilotStep(): void {
    const head = this.segments[0];
    const food = this.food;
    const blocked = new Set(this.segments.slice(0, -1).map(key));
    const came = new Map<string, Point | null>();
    const queue: Point[] = [head];
    came.set(key(head), null);

    while (queue.length) {
      const cur = queue.shift()!;
      if (same(cur, food)) break;
      const dirs = Object.values(DIRS);
      for (let i = 0; i < 4; i++) {
        const n = { x: cur.x + dirs[i].x, y: cur.y + dirs[i].y };
        if (n.x < 0 || n.x >= GRID || n.y < 0 || n.y >= GRID) continue;
        const k = key(n);
        if (came.has(k) || blocked.has(k)) continue;
        came.set(k, cur);
        queue.push(n);
      }
    }

    let target: Point | null = null;
    if (came.has(key(food))) {
      let cur: Point | null = food;
      while (cur && !(cur.x === head.x && cur.y === head.y)) {
        target = cur;
        cur = came.get(key(cur)) ?? null;
      }
    }

    if (!target) {
      // Fallback: choose the neighbor with the largest open space
      let bestScore = -1;
      for (const d of Object.values(DIRS)) {
        const n = { x: head.x + d.x, y: head.y + d.y };
        if (n.x < 0 || n.x >= GRID || n.y < 0 || n.y >= GRID || blocked.has(key(n))) continue;
        let count = 0;
        const seen = new Set([key(n)]);
        const q = [n];
        while (q.length && count < 30) {
          const c = q.shift()!;
          count++;
          for (const dd of Object.values(DIRS)) {
            const m = { x: c.x + dd.x, y: c.y + dd.y };
            const mk = key(m);
            if (m.x < 0 || m.x >= GRID || m.y < 0 || m.y >= GRID || blocked.has(mk) || seen.has(mk)) continue;
            seen.add(mk);
            q.push(m);
          }
        }
        if (count > bestScore) {
          bestScore = count;
          target = n;
        }
      }
    }

    if (target) {
      this.dir = dirFromDelta(target.x - head.x, target.y - head.y);
    }
  }
}

function dirFromDelta(dx: number, dy: number): Dir {
  if (dx > 0) return 'right';
  if (dx < 0) return 'left';
  if (dy > 0) return 'down';
  return 'up';
}
