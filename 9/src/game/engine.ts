import { AbyssAudio } from './audio';
import { renderGame } from './renderer';
import {
  DIRS,
  GRID_H,
  GRID_W,
  OPPOSITE,
  SKINS,
  UPGRADES,
  type Boss,
  type Direction,
  type Enemy,
  type EnemyKind,
  type Food,
  type GameMode,
  type GameStatus,
  type Particle,
  type Point,
  type Projectile,
  type Pulse,
  type SnakePoint,
  type UiSnapshot,
  type Upgrade,
  type UpgradeId,
} from './types';

export const STAGES = [
  { name: 'SESSİZ SIZINTI', subtitle: 'Işık burada hâlâ saf.', quota: 6, tick: 0.145, color: '#55f6da' },
  { name: 'MERCAN MEZARLIĞI', subtitle: 'Bir şey hareketini izliyor.', quota: 8, tick: 0.13, color: '#72d8ff' },
  { name: 'NÖBETÇİNİN GÖZÜ', subtitle: 'Çekirdek açıldığında karşılık ver.', quota: 0, tick: 0.125, color: '#b59aff' },
  { name: 'KIRILGAN AKINTI', subtitle: 'Artık av değil, avcısın.', quota: 10, tick: 0.116, color: '#fc8fb4' },
  { name: 'KALBİN DİBİ', subtitle: 'Karanlığın kalbi son kez atıyor.', quota: 0, tick: 0.11, color: '#ffbf7a' },
];

const keyOf = (x: number, y: number) => `${x},${y}`;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export class AbyssGame {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  audio = new AbyssAudio();
  status: GameStatus = 'menu';
  mode: GameMode = 'voyage';
  stageIndex = 0;
  runDepth = 0;
  snake: SnakePoint[] = [];
  prevSnake: SnakePoint[] = [];
  direction: Direction = 'right';
  directionQueue: Direction[] = [];
  growPending = 0;
  accumulator = 0;
  moveInterval = 0.145;
  food: Food = { x: 19, y: 12, kind: 'lumen', born: 0, ttl: 0 };
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  obstacles: Point[] = [];
  boss: Boss | null = null;
  pulses: Pulse[] = [];
  particles: Particle[] = [];
  score = 0;
  best = Number(localStorage.getItem('abis-best') || 0);
  newRecord = false;
  totalFood = 0;
  stageFood = 0;
  combo = 1;
  comboTimer = 0;
  energy = 1;
  pulseCooldown = 0;
  invulnerable = 0;
  shield = 0;
  elapsed = 0;
  stageElapsed = 0;
  countdown = 0;
  time = 0;
  shake = 0;
  flash = 0;
  deathCause = '';
  upgradeOptions: Upgrade[] = [];
  upgradeStacks: Partial<Record<UpgradeId, number>> = {};
  skin = localStorage.getItem('abis-skin') || 'abyss';
  newUnlock = '';
  notice = '';
  noticeTimer = 0;
  noticeKey = 0;
  spawnCooldown = 1.5;
  private nextEnemyId = 1;
  private raf = 0;
  private lastFrame = performance.now();
  private lastUi = 0;
  private destroyed = false;
  private onUi: (ui: UiSnapshot) => void;
  private obstacleSet = new Set<string>();
  private dpr = 1;
  width = 1280;
  height = 720;

  constructor(canvas: HTMLCanvasElement, onUi: (ui: UiSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D desteklenmiyor');
    this.ctx = ctx;
    this.onUi = onUi;
    if (!this.unlockedSkins().includes(this.skin)) this.skin = 'abyss';
    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    this.resetAttractSnake();
    this.emitUi();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
  }

  private resize = () => {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, rect.width);
    this.height = Math.max(480, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  };

  private frame = (now: number) => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.time += dt;
    this.update(dt);
    const alpha = this.status === 'playing' || this.status === 'paused' ? clamp(this.accumulator / this.moveInterval, 0, 1) : 1;
    renderGame(this, alpha);
    if (now - this.lastUi > 80) {
      this.emitUi();
      this.lastUi = now;
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  private resetAttractSnake() {
    this.snake = [];
    this.prevSnake = [];
    for (let i = 0; i < 7; i++) this.snake.push({ x: 12 - i, y: 12, ox: 12 - i, oy: 12 });
  }

  setMode(mode: GameMode) {
    if (this.status !== 'menu') return;
    this.mode = mode;
    this.audio.sfx('ui');
    this.emitUi();
  }

  setSkin(id: string) {
    if (this.status !== 'menu' || !this.unlockedSkins().includes(id)) return;
    this.skin = id;
    localStorage.setItem('abis-skin', id);
    this.audio.sfx('ui');
    this.emitUi();
  }

  toggleMute() {
    this.audio.toggleMute();
    this.emitUi();
  }

  start(mode = this.mode) {
    this.audio.ensure();
    this.audio.sfx('start');
    this.mode = mode;
    this.score = 0;
    this.newRecord = false;
    this.totalFood = 0;
    this.elapsed = 0;
    this.runDepth = 0;
    this.stageIndex = 0;
    this.upgradeStacks = {};
    this.newUnlock = '';
    this.deathCause = '';
    this.combo = 1;
    this.comboTimer = 0;
    this.energy = 1;
    this.invulnerable = 0;
    this.pulseCooldown = 0;
    this.growPending = 0;
    this.snake = [];
    this.prevSnake = [];
    this.pulses = [];
    this.particles = [];
    this.setupStage();
  }

  restart() {
    if (this.status !== 'menu' && this.status !== 'gameover' && this.status !== 'victory') this.recordRun(false);
    this.start(this.mode);
  }

  returnToMenu() {
    if (this.status !== 'menu' && this.status !== 'gameover' && this.status !== 'victory') this.recordRun(false);
    this.status = 'menu';
    this.boss = null;
    this.enemies = [];
    this.projectiles = [];
    this.pulses = [];
    this.resetAttractSnake();
    this.audio.setScene(0, false, false);
    this.emitUi();
  }

  togglePause() {
    if (this.status === 'playing' || this.status === 'countdown') {
      this.status = 'paused';
      this.audio.sfx('ui');
    } else if (this.status === 'paused') {
      this.status = 'playing';
      this.lastFrame = performance.now();
      this.audio.sfx('ui');
    }
    this.emitUi();
  }

  private onKeyDown = (event: KeyboardEvent) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (code === 'KeyV') {
      this.toggleMute();
      return;
    }
    if (this.status === 'menu') {
      if (code === 'Enter' || code === 'Space') this.start();
      if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') {
        this.setMode(this.mode === 'voyage' ? 'endless' : 'voyage');
      }
      return;
    }
    if (this.status === 'gameover' || this.status === 'victory') {
      if (code === 'Enter' || code === 'KeyR' || code === 'Space') this.restart();
      if (code === 'Escape' || code === 'KeyM') this.returnToMenu();
      return;
    }
    if (this.status === 'upgrade') {
      if (code === 'Digit1' || code === 'Numpad1') this.chooseUpgrade(0);
      if (code === 'Digit2' || code === 'Numpad2') this.chooseUpgrade(1);
      if (code === 'Digit3' || code === 'Numpad3') this.chooseUpgrade(2);
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      this.togglePause();
      return;
    }
    if (this.status === 'paused') {
      if (code === 'Enter') this.togglePause();
      if (code === 'KeyR') this.restart();
      if (code === 'KeyM') this.returnToMenu();
      return;
    }
    if (code === 'KeyR') {
      this.restart();
      return;
    }
    if (code === 'Space' && !event.repeat) {
      this.usePulse();
      return;
    }
    const map: Record<string, Direction> = {
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
    };
    if (map[code]) this.queueDirection(map[code]);
  };

  queueDirection(dir: Direction) {
    if (this.status !== 'playing' && this.status !== 'countdown') return;
    const last = this.directionQueue.length ? this.directionQueue[this.directionQueue.length - 1] : this.direction;
    if (dir === last || dir === OPPOSITE[last]) return;
    if (this.directionQueue.length < 2) this.directionQueue.push(dir);
  }

  private setupStage() {
    const config = STAGES[this.stageIndex];
    const preservedLength = Math.min(300, Math.max(7, this.snake.length + this.growPending));
    const bossStage = this.stageIndex === 2 || this.stageIndex === 4;
    this.status = 'countdown';
    this.countdown = 2.35;
    this.stageFood = 0;
    this.stageElapsed = 0;
    this.accumulator = 0;
    this.moveInterval = Math.max(0.078, config.tick * Math.pow(0.94, this.stack('swift')) * Math.pow(0.975, Math.floor(this.runDepth / 5)));
    this.direction = 'right';
    this.directionQueue = [];
    this.growPending = 0;
    this.enemies = [];
    this.projectiles = [];
    this.pulses = [];
    this.spawnCooldown = 2.2;
    this.shield = this.stack('membrane');
    this.invulnerable = 0;
    this.energy = Math.min(this.maxEnergy(), Math.max(1, this.energy));
    this.obstacles = this.makeObstacles(this.stageIndex);
    this.obstacleSet = new Set(this.obstacles.map((p) => keyOf(p.x, p.y)));

    const preserved = preservedLength;
    const headX = Math.min(32, preserved + 4);
    const headY = bossStage ? 3 : 12;
    this.snake = [];
    for (let i = 0; i < preserved; i++) {
      let x = headX - i;
      let y = headY;
      if (preserved > 28 && i > 28) {
        const j = i - 28;
        const row = headY + 1 + Math.floor((j - 1) / 29);
        const k = (j - 1) % 29;
        const ascending = (row - headY) % 2 === 1;
        x = ascending ? 4 + k : 32 - k;
        y = Math.min(GRID_H - 2, row);
      }
      this.snake.push({ x, y, ox: x, oy: y });
    }
    const startingCells = new Set(this.snake.map((p) => keyOf(p.x, p.y)));
    this.obstacles = this.obstacles.filter((p) => !startingCells.has(keyOf(p.x, p.y)));
    this.obstacleSet = new Set(this.obstacles.map((p) => keyOf(p.x, p.y)));
    this.prevSnake = this.snake.map((p) => ({ ...p }));
    this.boss = null;
    if (bossStage) {
      const final = this.stageIndex === 4;
      const cycle = Math.floor(this.runDepth / 5);
      const hp = (final ? 4 : 3) + cycle;
      this.boss = {
        name: final ? 'ABİS KRALİÇESİ' : 'GÖZCÜ',
        title: final ? 'KARANLIĞIN KALBİ' : 'DERİNLİĞİN NÖBETÇİSİ',
        x: 20,
        y: 12,
        hp,
        maxHp: hp,
        phase: 'intro',
        timer: 2.4,
        cycle: 0,
        axis: 'row',
        lane: 12,
        lane2: 20,
        final,
        hitFlash: 0,
      };
      this.food = { x: 12, y: 7, kind: 'lumen', born: this.time, ttl: 0 };
    } else {
      this.food = { x: Math.min(GRID_W - 4, headX + 7), y: headY, kind: 'lumen', born: this.time, ttl: 0 };
    }
    if (this.snake.some((p) => p.x === this.food.x && p.y === this.food.y)) this.spawnFood(false);
    if (this.stageIndex >= 2 && !localStorage.getItem('abis-ivory')) {
      localStorage.setItem('abis-ivory', '1');
      this.newUnlock = 'FİLDİŞİ ZARI AÇILDI';
      this.showNotice('YENİ ZAR: FİLDİŞİ');
    } else {
      this.showNotice(`${String(this.runDepth + 1).padStart(2, '0')} / ${config.name}`);
    }
    this.audio.setScene(this.stageIndex / 5, !!this.boss, true);
    this.emitUi();
  }

  private makeObstacles(stage: number): Point[] {
    const points = new Map<string, Point>();
    const add = (x: number, y: number) => {
      if (x > 1 && x < GRID_W - 2 && y > 1 && y < GRID_H - 2 && y !== 12) points.set(keyOf(x, y), { x, y });
    };
    if (stage === 0) {
      [[7, 5], [8, 5], [31, 18], [32, 18], [6, 18], [33, 5], [20, 4], [20, 20]].forEach(([x, y]) => add(x, y));
    } else if (stage === 1) {
      [[8, 5], [8, 6], [8, 7], [31, 16], [31, 17], [31, 18], [16, 5], [23, 18], [5, 16], [34, 7], [15, 19], [24, 4]].forEach(([x, y]) => add(x, y));
    } else if (stage === 2) {
      [[5, 5], [6, 5], [34, 5], [33, 5], [5, 18], [6, 18], [34, 18], [33, 18]].forEach(([x, y]) => add(x, y));
    } else if (stage === 3) {
      [[7, 4], [7, 5], [7, 6], [32, 17], [32, 18], [32, 19], [14, 7], [25, 16], [14, 17], [25, 6], [4, 9], [35, 14], [18, 3], [21, 20], [10, 19], [29, 4]].forEach(([x, y]) => add(x, y));
    } else {
      [[5, 4], [34, 4], [5, 19], [34, 19], [11, 6], [28, 17]].forEach(([x, y]) => add(x, y));
    }
    return [...points.values()];
  }

  private update(dt: number) {
    this.audio.update();
    this.updateParticles(dt);
    this.flash = Math.max(0, this.flash - dt * 2.4);
    this.shake = Math.max(0, this.shake - dt * 18);
    if (this.noticeTimer > 0) this.noticeTimer -= dt;
    this.pulses.forEach((p) => (p.age += dt));
    this.pulses = this.pulses.filter((p) => p.age < p.duration);

    if (this.status === 'menu') {
      this.audio.setScene(0, false, false);
      return;
    }
    if (this.status === 'paused' || this.status === 'upgrade' || this.status === 'gameover' || this.status === 'victory') {
      this.audio.setScene(this.stageIndex / 5, !!this.boss, false);
      return;
    }
    this.audio.setScene(clamp((this.stageIndex + this.combo * 0.25) / 5, 0, 1), !!this.boss, true);
    if (this.status === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.status = 'playing';
        this.showNotice(this.boss ? 'IŞIK TOPLA · AÇIK ÇEKİRDEĞE YANKI GÖNDER' : 'IŞIĞI YAKALA');
        this.emitUi();
      }
      return;
    }

    this.elapsed += dt;
    this.stageElapsed += dt;
    this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    if (this.food.kind === 'surge') {
      this.food.ttl -= dt;
      if (this.food.ttl <= 0) {
        this.burst(this.food.x + 0.5, this.food.y + 0.5, '#ffd27d', 8, 2);
        this.spawnFood(false);
      }
    }

    this.updateBoss(dt);
    if (this.status !== 'playing') return;
    this.updateEnemies(dt);
    if (this.status !== 'playing') return;
    this.updateProjectiles(dt);
    if (this.status !== 'playing') return;
    this.updateDirector(dt);

    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= this.moveInterval && steps < 3 && this.status === 'playing') {
      this.accumulator -= this.moveInterval;
      this.moveSnake();
      steps++;
    }
  }

  private moveSnake() {
    if (this.directionQueue.length) this.direction = this.directionQueue.shift()!;
    const d = DIRS[this.direction];
    const old = this.snake.map((p) => ({ ...p }));
    const head = old[0];
    const nx = head.x + d.x;
    const ny = head.y + d.y;
    const out = nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H;

    if (out && this.invulnerable > 0) {
      this.direction = this.findSafeDirection(old);
      this.directionQueue = [];
      this.accumulator = 0;
      return;
    }

    let collision = out ? 'Basınç duvarına çarptın.' : '';
    if (!out && this.invulnerable <= 0) {
      const growing = this.growPending > 0;
      const body = growing ? old : old.slice(0, -1);
      if (body.some((p) => p.x === nx && p.y === ny)) collision = 'Kendi ışık izine çarptın.';
      if (this.obstacleSet.has(keyOf(nx, ny))) collision = 'Basalt dikitlere çarptın.';
      for (const enemy of this.enemies) {
        if (enemy.spawn > 0) continue;
        if (Math.round(enemy.x) === nx && Math.round(enemy.y) === ny) {
          collision = enemy.kind === 'hunter' ? 'Bir iz sürücü seni yakaladı.' : enemy.kind === 'mine' ? 'Bir basınç mayınına çarptın.' : 'Bir nöbetçi zırhına çarptın.';
        }
        if (enemy.kind === 'hunter' && enemy.trail.some((p) => p.x === nx && p.y === ny)) collision = 'İz sürücünün kuyruğuna çarptın.';
      }
      if (this.boss && Math.hypot(nx + 0.5 - this.boss.x, ny + 0.5 - this.boss.y) < 2.05) collision = `${this.boss.name} bedenine çarptın.`;
    }

    if (collision) {
      if (this.shield > 0) {
        this.shield--;
        this.invulnerable = 1.5;
        this.snake = old.slice(0, Math.max(4, old.length - 4));
        this.prevSnake = this.snake.map((p) => ({ ...p }));
        this.direction = this.findSafeDirection(this.snake);
        this.directionQueue = [];
        this.shake = 12;
        this.flash = 0.7;
        this.audio.sfx('shield');
        this.burst(head.x + 0.5, head.y + 0.5, '#9fffea', 28, 7);
        this.showNotice('FAZ ZARI KIRILDI · 4 SEGMENT KAYBOLDU');
        return;
      }
      this.die(collision);
      return;
    }

    this.prevSnake = old;
    const next: SnakePoint[] = [{ x: nx, y: ny, ox: head.x, oy: head.y }];
    for (const p of old) next.push({ ...p, ox: p.x, oy: p.y });
    if (this.growPending > 0) this.growPending--;
    else next.pop();
    this.snake = next;

    if (nx === this.food.x && ny === this.food.y) this.eatFood();
  }

  private findSafeDirection(snake: SnakePoint[]): Direction {
    const head = snake[0];
    const options: Direction[] = ['right', 'up', 'down', 'left'];
    let best: Direction = this.direction;
    let bestSpace = -1;
    for (const dir of options) {
      const d = DIRS[dir];
      const x = head.x + d.x;
      const y = head.y + d.y;
      if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) continue;
      if (this.obstacleSet.has(keyOf(x, y)) || snake.some((p) => p.x === x && p.y === y)) continue;
      const space = Math.min(x, GRID_W - 1 - x, y, GRID_H - 1 - y) + Math.random();
      if (space > bestSpace) {
        bestSpace = space;
        best = dir;
      }
    }
    return best;
  }

  private eatFood() {
    const eaten = this.food;
    const chained = this.comboTimer > 0;
    this.combo = chained ? Math.min(5, this.combo + 1) : 1;
    this.comboTimer = 4 + this.stack('metabolism') * 1.5;
    this.totalFood++;
    this.stageFood++;
    const base = eaten.kind === 'surge' ? 260 : 100;
    const scoreGain = Math.round((base + this.runDepth * 22) * this.combo * (1 + this.stack('swift') * 0.15));
    this.score += scoreGain;
    this.growPending += eaten.kind === 'surge' ? 1 : 2;
    let charge = eaten.kind === 'surge' ? 2 : 1;
    if (this.stack('harvest') && this.totalFood % 4 === 0) charge++;
    this.energy = Math.min(this.maxEnergy(), this.energy + charge);
    this.burst(eaten.x + 0.5, eaten.y + 0.5, eaten.kind === 'surge' ? '#ffd383' : STAGES[this.stageIndex].color, eaten.kind === 'surge' ? 30 : 18, 5);
    this.pulses.push({ x: eaten.x + 0.5, y: eaten.y + 0.5, age: 0, duration: 0.45, radius: 1.5 });
    this.audio.sfx(eaten.kind === 'surge' ? 'surge' : 'food');
    if (eaten.kind === 'surge') this.showNotice(`GÜNEŞ ÖZÜ · +${scoreGain} · ÇİFT YÜK`);
    else if (this.combo >= 3) this.showNotice(`IŞIK ZİNCİRİ ×${this.combo} · +${scoreGain}`);
    this.spawnFood(true);
    if (!this.boss && this.stageQuota() > 0 && this.stageFood >= this.stageQuota()) this.completeStage();
  }

  private spawnFood(allowSurge: boolean) {
    const surge = allowSurge && this.totalFood > 0 && this.totalFood % 6 === 0;
    const cell = this.randomFreeCell(4, false);
    this.food = { x: cell.x, y: cell.y, kind: surge ? 'surge' : 'lumen', born: this.time, ttl: surge ? 9 : 0 };
    if (surge) this.showNotice('GÜNEŞ ÖZÜ BELİRDİ · 9 SANİYE');
  }

  private randomFreeCell(minHeadDistance: number, enemySpawn: boolean): Point {
    const head = this.snake[0] || { x: 20, y: 12 };
    for (let tries = 0; tries < 450; tries++) {
      const x = 1 + Math.floor(Math.random() * (GRID_W - 2));
      const y = 1 + Math.floor(Math.random() * (GRID_H - 2));
      const p = { x, y };
      if (this.obstacleSet.has(keyOf(x, y))) continue;
      if (this.snake.some((s) => s.x === x && s.y === y)) continue;
      if (this.enemies.some((e) => Math.hypot(e.x - x, e.y - y) < 2.5)) continue;
      if (this.enemies.some((e) => e.kind === 'hunter' && e.trail.some((p) => p.x === x && p.y === y))) continue;
      if (this.food && this.food.x === x && this.food.y === y) continue;
      if (this.boss && Math.hypot(x + 0.5 - this.boss.x, y + 0.5 - this.boss.y) < 4) continue;
      if (dist(p, head) < (enemySpawn ? Math.max(9, minHeadDistance) : minHeadDistance)) continue;
      if (enemySpawn && y === head.y && Math.abs(x - head.x) < 12) continue;
      return p;
    }
    for (let y = 1; y < GRID_H - 1; y++) {
      for (let x = 1; x < GRID_W - 1; x++) {
        if (!this.obstacleSet.has(keyOf(x, y)) && !this.snake.some((s) => s.x === x && s.y === y)) return { x, y };
      }
    }
    return { x: 2, y: 2 };
  }

  private updateDirector(dt: number) {
    if (this.boss) return;
    this.spawnCooldown -= dt;
    if (this.spawnCooldown > 0) return;
    const cycle = Math.floor(this.runDepth / 5);
    let hunters = 0;
    let mines = 0;
    let turrets = 0;
    if (this.stageIndex === 1) {
      hunters = (this.stageFood >= 2 ? 1 : 0) + (this.stageFood >= 6 ? 1 : 0);
      mines = this.stageFood >= 3 ? 1 : 0;
    } else if (this.stageIndex === 3) {
      hunters = Math.min(3, (this.stageFood >= 1 ? 1 : 0) + Math.floor(this.stageFood / 4));
      mines = Math.min(2, Math.floor((this.stageFood + 1) / 4));
      turrets = Math.min(2, (this.stageFood >= 2 ? 1 : 0) + (this.stageFood >= 7 ? 1 : 0));
    }
    hunters = Math.min(4, hunters + (hunters > 0 ? cycle : 0));
    turrets = Math.min(3, turrets + (turrets > 0 && cycle > 1 ? 1 : 0));
    const current = (kind: EnemyKind) => this.enemies.filter((e) => e.kind === kind).length;
    let kind: EnemyKind | null = null;
    if (current('hunter') < hunters) kind = 'hunter';
    else if (current('mine') < mines) kind = 'mine';
    else if (current('turret') < turrets) kind = 'turret';
    if (kind) {
      this.spawnEnemy(kind);
      this.spawnCooldown = 2.4;
    } else {
      this.spawnCooldown = 0.8;
    }
  }

  private spawnEnemy(kind: EnemyKind) {
    const p = this.randomFreeCell(9, true);
    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      x: p.x,
      y: p.y,
      px: p.x,
      py: p.y,
      dir: 'left',
      spawn: 1.35,
      timer: kind === 'hunter' ? 0.3 : kind === 'turret' ? 2.2 : 0,
      state: 'idle',
      targetX: p.x,
      targetY: p.y,
      trail: [],
    });
    if (kind === 'hunter') this.showNotice('İZ SÜRÜCÜ YAKLAŞIYOR');
    if (kind === 'turret') this.showNotice('NÖBETÇİ BAĞLANTI KURDU');
  }

  private updateEnemies(dt: number) {
    const remove = new Set<number>();
    for (const e of this.enemies) {
      if (e.spawn > 0) {
        e.spawn -= dt;
        continue;
      }
      const head = this.snake[0];
      if (e.kind === 'hunter') {
        e.timer -= dt;
        if (e.timer <= 0) {
          e.timer = Math.max(0.18, 0.34 - this.runDepth * 0.006);
          const options: Direction[] = ['up', 'down', 'left', 'right'];
          const candidates = options
            .filter((dir) => dir !== OPPOSITE[e.dir] || options.length === 1)
            .map((dir) => {
              const d = DIRS[dir];
              const x = e.x + d.x;
              const y = e.y + d.y;
              const blocked = x < 0 || x >= GRID_W || y < 0 || y >= GRID_H || this.obstacleSet.has(keyOf(x, y)) ||
                (this.boss && Math.hypot(x + 0.5 - this.boss.x, y + 0.5 - this.boss.y) < 2.6) ||
                this.enemies.some((other) => other.id !== e.id && other.x === x && other.y === y);
              const aimX = head.x + DIRS[this.direction].x * 2;
              const aimY = head.y + DIRS[this.direction].y * 2;
              return { dir, x, y, blocked, score: Math.abs(x - aimX) + Math.abs(y - aimY) + Math.random() * 1.4 };
            })
            .filter((c) => !c.blocked)
            .sort((a, b) => a.score - b.score);
          if (candidates.length) {
            const chosen = Math.random() < 0.16 && candidates[1] ? candidates[1] : candidates[0];
            e.px = e.x;
            e.py = e.y;
            e.trail.unshift({ x: e.x, y: e.y });
            e.trail = e.trail.slice(0, 6);
            e.x = chosen.x;
            e.y = chosen.y;
            e.dir = chosen.dir;
            if (this.snake.some((s) => s.x === e.x && s.y === e.y)) {
              this.damage('Bir iz sürücü ışığını söndürdü.');
              if (this.status !== 'playing') return;
            }
          }
        }
      } else if (e.kind === 'mine') {
        if (e.state === 'idle' && Math.hypot(head.x - e.x, head.y - e.y) <= 4.2) {
          e.state = 'armed';
          e.timer = 1.25;
        } else if (e.state === 'armed') {
          e.timer -= dt;
          if (e.timer <= 0) {
            e.state = 'blast';
            e.timer = 0.5;
            this.audio.sfx('beam');
            this.shake = Math.max(this.shake, 5);
          }
        } else if (e.state === 'blast') {
          e.timer -= dt;
          if ((head.x === e.x && Math.abs(head.y - e.y) <= 2) || (head.y === e.y && Math.abs(head.x - e.x) <= 2)) {
            this.damage('Basınç mayınının patlamasına yakalandın.');
            if (this.status !== 'playing') return;
          }
          if (e.timer <= 0) {
            this.burst(e.x + 0.5, e.y + 0.5, '#ff8b77', 18, 5);
            remove.add(e.id);
          }
        }
      } else if (e.kind === 'turret') {
        e.timer -= dt;
        if (e.state === 'idle' && e.timer <= 0) {
          e.state = 'aim';
          e.timer = 1.1;
          e.targetX = head.x;
          e.targetY = head.y;
        } else if (e.state === 'aim') {
          if (e.timer > 0.32) {
            e.targetX = head.x;
            e.targetY = head.y;
          }
          if (e.timer <= 0) {
            const dx = e.targetX - e.x;
            const dy = e.targetY - e.y;
            const len = Math.hypot(dx, dy) || 1;
            const speed = 7.5 + this.runDepth * 0.12;
            this.projectiles.push({ x: e.x + 0.5, y: e.y + 0.5, vx: dx / len * speed, vy: dy / len * speed, life: 6, size: 0.28, hue: 'red' });
            e.state = 'idle';
            e.timer = Math.max(2.2, 3.6 - this.runDepth * 0.05);
            this.audio.sfx('beam');
          }
        }
      }
    }
    if (remove.size) this.enemies = this.enemies.filter((e) => !remove.has(e.id));
  }

  private updateProjectiles(dt: number) {
    const head = this.snake[0];
    this.projectiles = this.projectiles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0 || p.x < -1 || p.x > GRID_W + 1 || p.y < -1 || p.y > GRID_H + 1) return false;
      if (Math.hypot(p.x - (head.x + 0.5), p.y - (head.y + 0.5)) < 0.55 + p.size) {
        this.damage('Bir karanlık mermisi sana isabet etti.');
        return false;
      }
      return true;
    });
  }

  private beginLineTell() {
    const b = this.boss;
    if (!b) return;
    const head = this.snake[0];
    const phase = b.maxHp - b.hp;
    b.axis = b.final && b.cycle % 3 === 2 ? 'cross' : (b.cycle + (b.final ? 1 : 0)) % 2 === 0 ? 'row' : 'col';
    b.lane = b.axis === 'col' ? head.x : head.y;
    b.lane2 = head.x;
    if (b.axis === 'row') b.lane = head.y;
    b.phase = 'lineTell';
    b.timer = Math.max(0.78, (b.final ? 1.1 : 1.35) - phase * 0.08);
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b || b.hp <= 0) return;
    b.hitFlash = Math.max(0, b.hitFlash - dt * 3);
    b.timer -= dt;
    const phaseLevel = b.maxHp - b.hp;
    if (b.phase === 'lineFire') {
      const h = this.snake[0];
      const hit = b.axis === 'cross' ? h.y === b.lane || h.x === b.lane2 : b.axis === 'row' ? h.y === b.lane : h.x === b.lane;
      if (hit) {
        this.damage(`${b.name} tarama huzmesine yakalandın.`);
        if (this.status !== 'playing') return;
      }
    }
    if (b.timer > 0) return;
    switch (b.phase) {
      case 'intro':
        this.beginLineTell();
        break;
      case 'lineTell':
        b.phase = 'lineFire';
        b.timer = b.axis === 'cross' ? 0.62 : 0.52;
        this.audio.sfx('beam');
        this.shake = Math.max(this.shake, 4);
        break;
      case 'lineFire':
        b.phase = 'radialTell';
        b.timer = Math.max(0.65, 1.05 - phaseLevel * 0.08);
        break;
      case 'radialTell': {
        const count = (b.final ? 16 : 12) + phaseLevel * 2;
        const speed = (b.final ? 5.2 : 4.6) + phaseLevel * 0.35;
        for (let i = 0; i < count; i++) {
          const angle = i / count * Math.PI * 2 + b.cycle * 0.23;
          this.projectiles.push({
            x: b.x + Math.cos(angle) * 2.2,
            y: b.y + Math.sin(angle) * 2.2,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 8,
            size: b.final ? 0.3 : 0.25,
            hue: b.final ? 'red' : 'violet',
          });
        }
        if (b.final && b.cycle % 2 === 1) {
          const h = this.snake[0];
          const aim = Math.atan2(h.y + 0.5 - b.y, h.x + 0.5 - b.x);
          for (let i = -2; i <= 2; i++) {
            const a = aim + i * 0.14;
            this.projectiles.push({ x: b.x + Math.cos(a) * 2.2, y: b.y + Math.sin(a) * 2.2, vx: Math.cos(a) * 6.6, vy: Math.sin(a) * 6.6, life: 7, size: 0.32, hue: 'red' });
          }
        }
        b.phase = 'recover';
        b.timer = 0.95;
        this.audio.sfx('pulse');
        break;
      }
      case 'recover':
        b.phase = 'vulnerable';
        b.timer = Math.max(3.7, 5 - phaseLevel * 0.2);
        if (phaseLevel > 0 && this.enemies.filter((e) => e.kind === 'hunter').length < (b.final ? 2 : 1)) this.spawnEnemy('hunter');
        this.showNotice('ÇEKİRDEK AÇIK · YAKLAŞ VE [SPACE]');
        break;
      case 'vulnerable':
        b.cycle++;
        this.beginLineTell();
        break;
      case 'stagger':
        if (b.hp > 0) {
          b.cycle++;
          this.beginLineTell();
        }
        break;
    }
  }

  usePulse() {
    if (this.status !== 'playing' && this.status !== 'countdown') return;
    if (this.status === 'countdown' || this.energy <= 0 || this.pulseCooldown > 0) {
      if (this.status === 'playing' && this.energy <= 0) this.showNotice('YANKI YÜKÜ YOK · IŞIK TOPLA');
      return;
    }
    this.energy--;
    this.pulseCooldown = 0.42;
    const head = this.snake[0];
    const radius = 4.3 * (1 + this.stack('resonance') * 0.22);
    this.pulses.push({ x: head.x + 0.5, y: head.y + 0.5, age: 0, duration: 0.62, radius });
    this.invulnerable = Math.max(this.invulnerable, this.stack('afterglow') ? 1.2 + (this.stack('afterglow') - 1) * 0.45 : 0);
    this.audio.sfx('pulse');
    this.shake = Math.max(this.shake, 5);
    let kills = 0;
    this.enemies = this.enemies.filter((e) => {
      if (Math.hypot(e.x + 0.5 - head.x - 0.5, e.y + 0.5 - head.y - 0.5) <= radius) {
        kills++;
        this.burst(e.x + 0.5, e.y + 0.5, e.kind === 'hunter' ? '#ff8b9d' : '#ffc18a', 22, 6);
        return false;
      }
      return true;
    });
    const before = this.projectiles.length;
    this.projectiles = this.projectiles.filter((p) => Math.hypot(p.x - head.x - 0.5, p.y - head.y - 0.5) > radius);
    const cleared = before - this.projectiles.length;
    if (kills) {
      this.score += kills * 220 * (this.stack('predator') ? 2 : 1);
      this.audio.sfx('kill');
      this.showNotice(`${kills} TEHDİT SÖNDÜRÜLDÜ${cleared ? ` · ${cleared} MERMİ` : ''}`);
    } else if (cleared) {
      this.score += cleared * 15;
      this.showNotice(`${cleared} MERMİ YANKIYLA DAĞITILDI`);
    }
    const b = this.boss;
    if (b && b.hp > 0 && Math.hypot(b.x - head.x - 0.5, b.y - head.y - 0.5) <= radius + 1.8) {
      if (b.phase === 'vulnerable') {
        b.hp--;
        b.hitFlash = 1;
        b.phase = 'stagger';
        b.timer = 1.25;
        this.score += 750 * (this.runDepth + 1);
        this.shake = 16;
        this.flash = 0.8;
        this.burst(b.x, b.y, b.final ? '#ffb071' : '#c3a6ff', 65, 10);
        this.audio.sfx('bossHit');
        if (b.hp <= 0) {
          this.score += 2500;
          this.showNotice(`${b.name} SÖNDÜRÜLDÜ`);
          this.completeStage();
        } else {
          this.showNotice(`ÇEKİRDEK KIRILDI · ${b.hp} BAĞ KALDI`);
        }
      } else {
        this.showNotice('ÇEKİRDEK KAPALI · SALDIRIDAN SONRA AÇILIR');
        this.burst(b.x, b.y, '#9c8bb5', 8, 2);
      }
    }
  }

  private damage(cause: string) {
    if (this.status !== 'playing' || this.invulnerable > 0) return;
    if (this.shield > 0) {
      this.shield--;
      this.invulnerable = 1.5;
      this.snake = this.snake.slice(0, Math.max(4, this.snake.length - 4));
      this.prevSnake = this.prevSnake.slice(0, this.snake.length);
      this.flash = 0.65;
      this.shake = 10;
      this.audio.sfx('shield');
      this.showNotice('FAZ ZARI DARBEYİ YUTTU');
      return;
    }
    this.die(cause);
  }

  private die(cause: string) {
    if (this.status === 'gameover') return;
    this.status = 'gameover';
    this.deathCause = cause;
    this.shake = 22;
    this.flash = 1;
    this.audio.sfx('hurt');
    const head = this.snake[0];
    if (head) this.burst(head.x + 0.5, head.y + 0.5, '#ff8a89', 70, 11);
    this.recordRun(false);
    this.emitUi();
  }

  private completeStage() {
    this.score += 600 * (this.runDepth + 1);
    this.projectiles = [];
    if (this.mode === 'voyage' && this.stageIndex === STAGES.length - 1) {
      this.status = 'victory';
      if (!localStorage.getItem('abis-ember')) {
        localStorage.setItem('abis-ember', '1');
        this.newUnlock = 'KOR ZARI AÇILDI';
      }
      this.audio.sfx('victory');
      this.recordRun(true);
      this.emitUi();
      return;
    }
    const eligible = UPGRADES.filter((u) => this.stack(u.id) < u.max);
    if (eligible.length === 0) {
      this.score += 3000;
      this.runDepth++;
      this.stageIndex = this.mode === 'voyage' ? this.stageIndex + 1 : this.runDepth % STAGES.length;
      this.setupStage();
      this.showNotice('TÜM UYUMLAR TAMAM · +3.000 IŞIK DEĞERİ');
      return;
    }
    this.upgradeOptions = [...eligible].sort(() => Math.random() - 0.5).slice(0, 3);
    this.status = 'upgrade';
    this.audio.setScene(0, false, false);
    this.emitUi();
  }

  chooseUpgrade(index: number) {
    if (this.status !== 'upgrade') return;
    const upgrade = this.upgradeOptions[index];
    if (!upgrade) return;
    this.upgradeStacks[upgrade.id] = this.stack(upgrade.id) + 1;
    if (upgrade.id === 'battery') this.energy = Math.min(this.maxEnergy(), this.energy + 1);
    this.audio.sfx('upgrade');
    this.runDepth++;
    this.stageIndex = this.mode === 'voyage' ? this.stageIndex + 1 : this.runDepth % STAGES.length;
    this.setupStage();
  }

  private recordRun(victory: boolean) {
    if (this.score > this.best) {
      this.newRecord = true;
      this.best = this.score;
      localStorage.setItem('abis-best', String(this.best));
    }
    const deepest = Math.max(Number(localStorage.getItem('abis-deepest') || 0), this.runDepth + 1);
    localStorage.setItem('abis-deepest', String(deepest));
    localStorage.setItem('abis-runs', String(Number(localStorage.getItem('abis-runs') || 0) + 1));
    if (victory) localStorage.setItem('abis-ember', '1');
  }

  unlockedSkins() {
    return SKINS.filter((s) => s.id === 'abyss' || (s.id === 'ivory' && (localStorage.getItem('abis-ivory') || Number(localStorage.getItem('abis-deepest') || 0) >= 3)) || (s.id === 'ember' && localStorage.getItem('abis-ember'))).map((s) => s.id);
  }

  private stack(id: UpgradeId) {
    return this.upgradeStacks[id] || 0;
  }

  private maxEnergy() {
    return 3 + this.stack('battery');
  }

  private showNotice(text: string) {
    this.notice = text;
    this.noticeTimer = 2.1;
    this.noticeKey++;
  }

  private burst(x: number, y: number, color: string, count: number, speed: number) {
    const available = Math.max(0, 420 - this.particles.length);
    for (let i = 0; i < Math.min(count, available); i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.25 + Math.random() * 0.75);
      const life = 0.35 + Math.random() * 0.75;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life,
        maxLife: life,
        size: 0.05 + Math.random() * 0.13,
        color,
        drag: 1.5 + Math.random() * 2,
        kind: Math.random() < 0.35 ? 'line' : 'dot',
      });
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private stageQuota() {
    const base = STAGES[this.stageIndex]?.quota || 0;
    return base > 0 && this.mode === 'endless' ? base + Math.floor(this.runDepth / 5) * 2 : base;
  }

  private objective() {
    if (this.boss) {
      if (this.boss.phase === 'vulnerable') return 'ÇEKİRDEK AÇIK — YAKLAŞ, YANKI DARBESİYLE VUR';
      return 'SALDIRILARDAN KAÇ · IŞIKLA YÜK TOPLA · ÇEKİRDEĞİN AÇILMASINI BEKLE';
    }
    const quota = this.stageQuota();
    return `${Math.min(this.stageFood, quota)} / ${quota} IŞIK · KATMANI GEÇMEK İÇİN TOPLA`;
  }

  private emitUi() {
    const quota = this.stageQuota();
    this.onUi({
      status: this.status,
      mode: this.mode,
      stage: this.stageIndex,
      depth: this.runDepth + 1,
      stageName: STAGES[this.stageIndex]?.name || STAGES[0].name,
      stageSubtitle: STAGES[this.stageIndex]?.subtitle || '',
      score: this.score,
      best: this.best,
      newRecord: this.newRecord,
      food: this.stageFood,
      totalFood: this.totalFood,
      quota,
      combo: this.combo,
      comboTime: Math.max(0, this.comboTimer),
      energy: this.energy,
      maxEnergy: this.maxEnergy(),
      pulseReady: this.energy > 0 && this.pulseCooldown <= 0,
      length: this.snake.length + this.growPending,
      elapsed: this.elapsed,
      shield: this.shield,
      bossName: this.boss?.name || '',
      bossTitle: this.boss?.title || '',
      bossHp: this.boss?.hp || 0,
      bossMaxHp: this.boss?.maxHp || 0,
      bossVulnerable: this.boss?.phase === 'vulnerable',
      objective: this.objective(),
      upgrades: this.upgradeOptions,
      upgradeStacks: { ...this.upgradeStacks },
      deathCause: this.deathCause,
      muted: this.audio.muted,
      skin: this.skin,
      unlockedSkins: this.unlockedSkins(),
      newUnlock: this.newUnlock,
      countdown: Math.max(0, this.countdown),
      notice: this.noticeTimer > 0 ? this.notice : '',
      noticeKey: this.noticeKey,
    });
  }
}
