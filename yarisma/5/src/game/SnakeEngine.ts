import { AudioEngine } from "./audio";
import {
  COLS,
  INITIAL_SNAPSHOT,
  REALM_NAMES,
  ROWS,
  type Direction,
  type GameSnapshot,
  type Phase,
  type Point,
} from "./types";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
}

interface Ripple {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

interface Mote {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  alpha: number;
  phase: number;
}

interface Notice {
  title: string;
  subtitle: string;
  life: number;
  maxLife: number;
}

const FLOW_DURATION = 5.5;
const START_STEP = 142;
const MAX_PARTICLES = 260;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function samePoint(a: Point, b: Point) {
  return a.x === b.x && a.y === b.y;
}

function storageGet(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private or embedded contexts.
  }
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export class SnakeEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly onSnapshot: (snapshot: GameSnapshot) => void;
  private readonly audio: AudioEngine;
  private readonly reducedMotion: boolean;
  private resizeObserver: ResizeObserver | null = null;
  private raf = 0;
  private lastTime = performance.now();
  private time = 0;
  private hudTime = 0;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private cell = 40;
  private boardX = 0;
  private boardY = 0;
  private boardWidth = COLS * 40;
  private boardHeight = ROWS * 40;
  private background: CanvasGradient | null = null;
  private boardPaint: CanvasGradient | null = null;
  private vignettePaint: CanvasGradient | null = null;
  private sceneLayer: HTMLCanvasElement | null = null;
  private phase: Phase = "menu";
  private snake: Point[] = [];
  private previousSnake: Point[] = [];
  private direction: Direction = { x: 1, y: 0 };
  private inputQueue: Direction[] = [];
  private food: Point = { x: 22, y: 9 };
  private score = 0;
  private best = 0;
  private runStartingBest = 0;
  private eaten = 0;
  private combo = 1;
  private flow = 0;
  private realm = 0;
  private elapsed = 0;
  private isNewBest = false;
  private stepMs = START_STEP;
  private accumulator = 0;
  private startDelay = 0;
  private deathElapsed = 0;
  private deathPoint: Point | null = null;
  private particles: Particle[] = [];
  private ripples: Ripple[] = [];
  private floaters: Floater[] = [];
  private motes: Mote[] = [];
  private notice: Notice | null = null;
  private shake = 0;
  private flash = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onSnapshot: (snapshot: GameSnapshot) => void,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Canvas 2D is not available.");
    this.ctx = context;
    this.onSnapshot = onSnapshot;
    this.best = Math.max(0, Number(storageGet("sumi-best") ?? 0) || 0);
    const muted = storageGet("sumi-muted") === "true";
    this.audio = new AudioEngine(muted);
    this.reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    this.resetAttractMode();
    this.createMotes();
    this.resize();
    this.bindEvents();
    this.emitSnapshot();
    this.raf = requestAnimationFrame(this.frame);
    (window as unknown as { __sumiEngine?: SnakeEngine }).__sumiEngine = this;
  }

  private readonly frame = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.time += dt;
    this.updateMotes(dt);
    this.updateEffects(dt);

    if (this.phase === "playing") {
      if (this.startDelay > 0) {
        this.startDelay -= dt;
      } else {
        this.elapsed += dt;
        if (this.flow > 0) {
          this.flow = Math.max(0, this.flow - dt);
          if (this.flow === 0) this.combo = 1;
        }
        this.accumulator += dt * 1000;
        let safety = 0;
        while (
          this.accumulator >= this.stepMs &&
          this.phase === "playing" &&
          safety < 5
        ) {
          this.accumulator -= this.stepMs;
          this.tick();
          safety += 1;
        }
      }
      this.hudTime += dt;
      if (this.hudTime >= 0.08) {
        this.hudTime = 0;
        this.emitSnapshot();
      }
    } else if (this.phase === "dying") {
      this.deathElapsed += dt;
      if (this.deathElapsed >= 0.9) {
        this.phase = "gameover";
        this.isNewBest = this.score > this.runStartingBest && this.score > 0;
        storageSet("sumi-best", String(this.best));
        this.emitSnapshot();
      }
    }

    this.render();
    this.raf = requestAnimationFrame(this.frame);
  };

  private resetAttractMode() {
    this.snake = [
      { x: 8, y: 9 },
      { x: 7, y: 9 },
      { x: 6, y: 9 },
      { x: 5, y: 9 },
    ];
    this.previousSnake = this.snake.map((part) => ({ ...part }));
    this.food = { x: 23, y: 9 };
    this.direction = { x: 1, y: 0 };
  }

  private createMotes() {
    this.motes = Array.from({ length: 64 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.35 + Math.random() * 1.25,
      speed: 0.002 + Math.random() * 0.008,
      drift: 0.4 + Math.random() * 1.4,
      alpha: 0.08 + Math.random() * 0.24,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  private bindEvents() {
    window.addEventListener("keydown", this.handleKeyDown, { passive: false });
    window.addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", this.handleVisibility);
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(this.resize);
      this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    }
  }

  private readonly handleVisibility = () => {
    if (document.hidden && this.phase === "playing") this.pause();
  };

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    const code = event.code;
    const direction = this.directionFromCode(code);
    const controlled =
      direction !== null ||
      [
        "Enter",
        "Space",
        "KeyP",
        "Escape",
        "KeyM",
        "KeyR",
      ].includes(code);
    if (controlled) event.preventDefault();

    if (code === "KeyM" && !event.repeat) {
      this.toggleMute();
      return;
    }

    if ((code === "KeyP" || code === "Escape") && !event.repeat) {
      if (this.phase === "playing") this.pause();
      else if (this.phase === "paused") this.resume();
      return;
    }

    if (this.phase === "menu") {
      if (direction && !event.repeat) {
        this.start();
        this.enqueueDirection(direction);
      } else if ((code === "Enter" || code === "Space") && !event.repeat) {
        this.start();
      }
      return;
    }

    if (this.phase === "gameover") {
      if (!event.repeat && (code === "Enter" || code === "Space" || code === "KeyR")) {
        this.start();
      } else if (direction && !event.repeat) {
        this.start();
        this.enqueueDirection(direction);
      }
      return;
    }

    if (this.phase === "paused") {
      if (!event.repeat && (code === "Enter" || code === "Space")) this.resume();
      else if (!event.repeat && code === "KeyR") this.start();
      return;
    }

    if (this.phase === "playing" && direction) {
      this.enqueueDirection(direction);
    }
  };

  private directionFromCode(code: string): Direction | null {
    switch (code) {
      case "ArrowUp":
      case "KeyW":
        return { x: 0, y: -1 };
      case "ArrowDown":
      case "KeyS":
        return { x: 0, y: 1 };
      case "ArrowLeft":
      case "KeyA":
        return { x: -1, y: 0 };
      case "ArrowRight":
      case "KeyD":
        return { x: 1, y: 0 };
      default:
        return null;
    }
  }

  private enqueueDirection(next: Direction) {
    if (this.phase !== "playing") return;
    const last = this.inputQueue.length
      ? this.inputQueue[this.inputQueue.length - 1]
      : this.direction;
    if (last.x === next.x && last.y === next.y) return;
    if (last.x + next.x === 0 && last.y + next.y === 0) return;
    if (this.inputQueue.length < 2) this.inputQueue.push(next);
  }

  start() {
    this.audio.ensure();
    this.audio.startMusic();
    this.audio.setPaused(false);
    this.audio.playStart();
    this.runStartingBest = this.best;
    this.phase = "playing";
    this.snake = [
      { x: 8, y: 9 },
      { x: 7, y: 9 },
      { x: 6, y: 9 },
      { x: 5, y: 9 },
    ];
    this.previousSnake = this.snake.map((part) => ({ ...part }));
    this.direction = { x: 1, y: 0 };
    this.inputQueue = [];
    this.food = { x: 22, y: 9 };
    this.score = 0;
    this.eaten = 0;
    this.combo = 1;
    this.flow = 0;
    this.realm = 0;
    this.elapsed = 0;
    this.isNewBest = false;
    this.stepMs = START_STEP;
    this.accumulator = 0;
    this.startDelay = 0.8;
    this.deathElapsed = 0;
    this.deathPoint = null;
    this.particles = [];
    this.ripples = [];
    this.floaters = [];
    this.shake = 0;
    this.flash = 0;
    this.notice = {
      title: "EAT THE SUNSEED",
      subtitle: "Grow your mark. Avoid the walls and your own coil.",
      life: 2.7,
      maxLife: 2.7,
    };
    this.emitSnapshot();
  }

  pause() {
    if (this.phase !== "playing") return;
    this.phase = "paused";
    this.audio.setPaused(true);
    this.emitSnapshot();
  }

  resume() {
    if (this.phase !== "paused") return;
    this.audio.ensure();
    this.audio.setPaused(false);
    this.phase = "playing";
    this.lastTime = performance.now();
    this.emitSnapshot();
  }

  toggleMute() {
    const muted = !this.audio.isMuted;
    this.audio.setMuted(muted);
    storageSet("sumi-muted", String(muted));
    this.emitSnapshot();
  }

  private tick() {
    if (this.inputQueue.length) {
      this.direction = this.inputQueue.shift()!;
    }
    this.previousSnake = this.snake.map((part) => ({ ...part }));
    const head = this.snake[0];
    const next = {
      x: head.x + this.direction.x,
      y: head.y + this.direction.y,
    };

    if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
      this.die(next);
      return;
    }

    const eating = samePoint(next, this.food);
    const checkLength = eating ? this.snake.length : this.snake.length - 1;
    for (let index = 0; index < checkLength; index += 1) {
      if (samePoint(next, this.snake[index])) {
        this.die(next);
        return;
      }
    }

    this.snake.unshift(next);
    if (eating) this.eat();
    else this.snake.pop();
  }

  private eat() {
    this.eaten += 1;
    this.combo = this.flow > 0 ? Math.min(5, this.combo + 1) : 1;
    this.flow = FLOW_DURATION;
    const points = 100 * this.combo + this.realm * 25;
    this.score += points;
    if (this.score > this.best) {
      this.best = this.score;
      storageSet("sumi-best", String(this.best));
    }

    const center = this.cellCenter(this.food);
    this.spawnEatEffects(center.x, center.y, points);
    this.food = this.spawnFood();

    const nextRealm = Math.min(
      REALM_NAMES.length - 1,
      Math.floor(this.eaten / 5),
    );
    if (nextRealm !== this.realm) {
      this.realm = nextRealm;
      this.notice = {
        title: REALM_NAMES[this.realm].toUpperCase(),
        subtitle:
          this.realm === REALM_NAMES.length - 1
            ? "The final form. The ink has no end."
            : `Coil ${this.realm + 1} · The current quickens`,
        life: 2.2,
        maxLife: 2.2,
      };
      this.audio.playRealm();
    } else {
      this.audio.playEat(this.combo);
    }
    this.stepMs = Math.max(76, START_STEP - this.eaten * 2.15);
    this.emitSnapshot();
  }

  private spawnFood(): Point {
    const occupied = new Set(this.snake.map((part) => `${part.x},${part.y}`));
    const head = this.snake[0];
    let fallback: Point | null = null;
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const candidate = {
        x: Math.floor(Math.random() * COLS),
        y: Math.floor(Math.random() * ROWS),
      };
      if (occupied.has(`${candidate.x},${candidate.y}`)) continue;
      fallback = candidate;
      const distance = Math.abs(candidate.x - head.x) + Math.abs(candidate.y - head.y);
      if (distance >= 5) return candidate;
    }
    if (fallback) return fallback;
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (!occupied.has(`${x},${y}`)) return { x, y };
      }
    }
    return { x: 0, y: 0 };
  }

  private die(at: Point) {
    this.phase = "dying";
    this.deathElapsed = 0;
    this.deathPoint = at;
    this.shake = this.reducedMotion ? 0 : 13;
    this.flash = 0.8;
    const x = this.boardX + (clamp(at.x, 0, COLS - 1) + 0.5) * this.cell;
    const y = this.boardY + (clamp(at.y, 0, ROWS - 1) + 0.5) * this.cell;
    this.spawnDeathEffects(x, y);
    this.audio.playDeath();
    this.audio.setPaused(true);
    this.emitSnapshot();
  }

  private spawnEatEffects(x: number, y: number, points: number) {
    const colors = ["#ef7657", "#f4c777", "#e8dfbd", "#a9bd8c"];
    const count = this.reducedMotion ? 7 : 20;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = this.cell * (0.8 + Math.random() * 2.8);
      this.addParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.5,
        maxLife: 0.95,
        size: this.cell * (0.035 + Math.random() * 0.075),
        color: colors[index % colors.length],
        gravity: this.cell * 0.7,
        drag: 0.96,
      });
    }
    this.ripples.push({ x, y, life: 0.65, maxLife: 0.65, color: "#ef9a68" });
    this.floaters.push({
      x,
      y: y - this.cell * 0.45,
      text: `+${points}${this.combo > 1 ? `  ·  x${this.combo}` : ""}`,
      life: 0.9,
      maxLife: 0.9,
      color: this.combo >= 4 ? "#ffd792" : "#ede4c9",
    });
    this.shake = this.reducedMotion ? 0 : Math.min(4, 1.5 + this.combo * 0.45);
    this.flash = 0.24;
  }

  private spawnDeathEffects(x: number, y: number) {
    const colors = ["#d7d6ad", "#a7b38e", "#ef7657", "#53675c"];
    const count = this.reducedMotion ? 14 : 52;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = this.cell * (0.5 + Math.random() * 4.2);
      this.addParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.55 + Math.random() * 0.9,
        maxLife: 1.45,
        size: this.cell * (0.035 + Math.random() * 0.11),
        color: colors[index % colors.length],
        gravity: this.cell * 1.8,
        drag: 0.975,
      });
    }
    this.ripples.push({ x, y, life: 1, maxLife: 1, color: "#ef7657" });
  }

  private addParticle(particle: Particle) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(particle);
  }

  private updateEffects(dt: number) {
    for (const particle of this.particles) {
      particle.life -= dt;
      const drag = Math.pow(particle.drag, dt * 60);
      particle.vx *= drag;
      particle.vy = particle.vy * drag + particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
    for (const ripple of this.ripples) ripple.life -= dt;
    this.ripples = this.ripples.filter((ripple) => ripple.life > 0);
    for (const floater of this.floaters) {
      floater.life -= dt;
      floater.y -= this.cell * 0.45 * dt;
    }
    this.floaters = this.floaters.filter((floater) => floater.life > 0);
    if (this.notice) {
      this.notice.life -= dt;
      if (this.notice.life <= 0) this.notice = null;
    }
    this.shake = Math.max(0, this.shake - dt * 24);
    this.flash = Math.max(0, this.flash - dt * 1.8);
  }

  private updateMotes(dt: number) {
    for (const mote of this.motes) {
      mote.y -= mote.speed * dt;
      mote.phase += dt * mote.drift;
      if (mote.y < -0.02) {
        mote.y = 1.02;
        mote.x = Math.random();
      }
    }
  }

  private emitSnapshot() {
    this.onSnapshot({
      ...INITIAL_SNAPSHOT,
      phase: this.phase,
      score: this.score,
      best: this.best,
      length: this.snake.length,
      eaten: this.eaten,
      multiplier: this.combo,
      flow: this.flow / FLOW_DURATION,
      realm: this.realm,
      realmName: REALM_NAMES[this.realm],
      elapsed: this.elapsed,
      isNewBest: this.isNewBest,
      muted: this.audio.isMuted,
    });
  }

  private readonly resize = () => {
    const parent = this.canvas.parentElement;
    const width = Math.max(1, parent?.clientWidth ?? window.innerWidth);
    const height = Math.max(1, parent?.clientHeight ?? window.innerHeight);
    const nativeDpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const pixelBudgetDpr = Math.sqrt(3_600_000 / (width * height));
    this.dpr = Math.max(1, Math.min(nativeDpr, pixelBudgetDpr));
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    const compact = height <= 820;
    const top = compact ? 92 : 126;
    const bottom = compact ? 64 : 76;
    const horizontal = clamp(width * 0.055, 18, 110);
    this.cell = Math.max(
      7,
      Math.min(
        54,
        (width - horizontal * 2) / COLS,
        (height - top - bottom) / ROWS,
      ),
    );
    this.boardWidth = this.cell * COLS;
    this.boardHeight = this.cell * ROWS;
    this.boardX = (width - this.boardWidth) / 2;
    const availableHeight = Math.max(0, height - top - bottom);
    this.boardY = top + (availableHeight - this.boardHeight) / 2;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.background = this.ctx.createRadialGradient(
      width * 0.52,
      height * 0.43,
      0,
      width * 0.52,
      height * 0.43,
      Math.max(width, height) * 0.75,
    );
    this.background.addColorStop(0, "#19262a");
    this.background.addColorStop(0.5, "#10191d");
    this.background.addColorStop(1, "#090e12");

    const boardGradient = this.ctx.createLinearGradient(
      this.boardX,
      this.boardY,
      this.boardX + this.boardWidth,
      this.boardY + this.boardHeight,
    );
    boardGradient.addColorStop(0, "#152226");
    boardGradient.addColorStop(0.5, "#101a1d");
    boardGradient.addColorStop(1, "#0d1619");
    this.boardPaint = boardGradient;

    const vignette = this.ctx.createRadialGradient(
      this.boardX + this.boardWidth / 2,
      this.boardY + this.boardHeight / 2,
      Math.min(this.boardWidth, this.boardHeight) * 0.24,
      this.boardX + this.boardWidth / 2,
      this.boardY + this.boardHeight / 2,
      Math.max(this.boardWidth, this.boardHeight) * 0.67,
    );
    vignette.addColorStop(0, "rgba(3,8,10,0)");
    vignette.addColorStop(1, "rgba(3,7,9,0.34)");
    this.vignettePaint = vignette;
    this.buildSceneCache();
  };

  private buildSceneCache() {
    const layer = document.createElement("canvas");
    layer.width = this.canvas.width;
    layer.height = this.canvas.height;
    const ctx = layer.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = this.background ?? "#0d1418";
    ctx.fillRect(0, 0, this.width, this.height);

    const minDimension = Math.min(this.width, this.height);
    ctx.strokeStyle = "rgba(210,196,150,0.035)";
    ctx.lineWidth = 1;
    for (let ring = 0; ring < 3; ring += 1) {
      ctx.beginPath();
      ctx.arc(
        this.width * 0.08,
        this.height * 0.52,
        minDimension * (0.24 + ring * 0.09),
        -Math.PI * 0.45,
        Math.PI * 0.48,
      );
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(
      this.width * 0.96,
      this.height * 0.2,
      minDimension * 0.31,
      Math.PI * 0.45,
      Math.PI * 1.25,
    );
    ctx.stroke();

    const x = this.boardX;
    const y = this.boardY;
    const width = this.boardWidth;
    const height = this.boardHeight;
    const radius = Math.max(2, this.cell * 0.09);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.52)";
    ctx.shadowBlur = this.cell * 0.7;
    ctx.shadowOffsetY = this.cell * 0.2;
    roundedRectPath(ctx, x, y, width, height, radius);
    ctx.fillStyle = "#111b1e";
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundedRectPath(ctx, x, y, width, height, radius);
    ctx.clip();
    ctx.fillStyle = this.boardPaint ?? "#101a1d";
    ctx.fillRect(x, y, width, height);

    const sunX = x + width * 0.73;
    const sunY = y + height * 0.47;
    ctx.fillStyle = "rgba(198,79,55,0.035)";
    ctx.beginPath();
    ctx.arc(sunX, sunY, this.cell * 3.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(220,199,146,0.035)";
    ctx.lineWidth = this.cell * 0.15;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(
      x + width * 0.23,
      y + height * 0.62,
      this.cell * 4.3,
      -0.4,
      Math.PI * 1.36,
    );
    ctx.stroke();

    ctx.strokeStyle = "rgba(208,213,185,0.034)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let column = 1; column < COLS; column += 1) {
      const px = x + column * this.cell;
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + height);
    }
    for (let row = 1; row < ROWS; row += 1) {
      const py = y + row * this.cell;
      ctx.moveTo(x, py);
      ctx.lineTo(x + width, py);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(222,211,167,0.09)";
    const dot = Math.max(0.55, this.cell * 0.018);
    for (let row = 4; row < ROWS; row += 4) {
      for (let column = 4; column < COLS; column += 4) {
        ctx.beginPath();
        ctx.arc(
          x + column * this.cell,
          y + row * this.cell,
          dot,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    ctx.restore();
    this.sceneLayer = layer;
  }

  private cellCenter(point: Point) {
    return {
      x: this.boardX + (point.x + 0.5) * this.cell,
      y: this.boardY + (point.y + 0.5) * this.cell,
    };
  }

  private roundedRect(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ) {
    roundedRectPath(this.ctx, x, y, width, height, radius);
  }

  private render() {
    const ctx = this.ctx;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (this.sceneLayer) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.sceneLayer, 0, 0);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    } else {
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = this.background ?? "#0d1418";
      ctx.fillRect(0, 0, this.width, this.height);
    }
    this.drawMotes();

    ctx.save();
    if (this.shake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * this.shake,
        (Math.random() - 0.5) * this.shake,
      );
    }
    this.drawBoard();
    ctx.restore();

    this.drawNotice();
    if (this.phase === "dying") {
      const alpha = Math.sin(Math.min(1, this.deathElapsed / 0.9) * Math.PI) * 0.12;
      ctx.fillStyle = `rgba(194,64,45,${alpha})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private drawMotes() {
    const ctx = this.ctx;
    ctx.save();
    for (const mote of this.motes) {
      const x = mote.x * this.width + Math.sin(mote.phase) * 12;
      const y = mote.y * this.height;
      ctx.globalAlpha = mote.alpha * (0.7 + Math.sin(mote.phase * 0.7) * 0.3);
      ctx.fillStyle = "#e4d8ac";
      ctx.beginPath();
      ctx.arc(x, y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBoard() {
    const ctx = this.ctx;
    const x = this.boardX;
    const y = this.boardY;
    const width = this.boardWidth;
    const height = this.boardHeight;
    const radius = Math.max(2, this.cell * 0.09);

    ctx.save();
    this.roundedRect(x, y, width, height, radius);
    ctx.clip();
    this.drawRipples();
    this.drawFood();
    this.drawSnake();
    this.drawParticles();
    this.drawFloaters();

    ctx.fillStyle = this.vignettePaint ?? "rgba(3,7,9,0.15)";
    ctx.fillRect(x, y, width, height);

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(239,196,120,${this.flash * 0.09})`;
      ctx.fillRect(x, y, width, height);
    }
    ctx.restore();

    this.drawFrame(x, y, width, height, radius);
  }

  private drawFrame(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ) {
    const ctx = this.ctx;
    const head = this.snake[0];
    const nearWall =
      this.phase === "playing" &&
      (head.x <= 0 || head.x >= COLS - 1 || head.y <= 0 || head.y >= ROWS - 1);
    ctx.save();
    this.roundedRect(x, y, width, height, radius);
    ctx.strokeStyle = nearWall
      ? `rgba(226,100,70,${0.5 + Math.sin(this.time * 8) * 0.18})`
      : "rgba(218,201,151,0.32)";
    ctx.lineWidth = nearWall ? 1.8 : 1;
    ctx.stroke();
    this.roundedRect(
      x + this.cell * 0.15,
      y + this.cell * 0.15,
      width - this.cell * 0.3,
      height - this.cell * 0.3,
      radius * 0.6,
    );
    ctx.strokeStyle = "rgba(218,201,151,0.07)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const corner = this.cell * 0.62;
    const inset = this.cell * 0.33;
    ctx.strokeStyle = nearWall ? "#d96648" : "#c6a765";
    ctx.lineWidth = 2;
    ctx.lineCap = "square";
    const corners = [
      [x + inset, y + inset, 1, 1],
      [x + width - inset, y + inset, -1, 1],
      [x + inset, y + height - inset, 1, -1],
      [x + width - inset, y + height - inset, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * corner, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * corner);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawFood() {
    if (this.phase === "gameover") return;
    const ctx = this.ctx;
    const center = this.cellCenter(this.food);
    const pulse = 1 + Math.sin(this.time * 4.2) * 0.07;
    const radius = this.cell * 0.245 * pulse;
    ctx.save();
    ctx.translate(center.x, center.y);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, this.cell * 0.9);
    glow.addColorStop(0, "rgba(244,118,74,0.28)");
    glow.addColorStop(0.45, "rgba(232,93,59,0.09)");
    glow.addColorStop(1, "rgba(232,93,59,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, this.cell * 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(this.time * 0.35);
    ctx.strokeStyle = "rgba(239,169,106,0.36)";
    ctx.lineWidth = 1;
    ctx.setLineDash([this.cell * 0.12, this.cell * 0.16]);
    ctx.beginPath();
    ctx.arc(0, 0, this.cell * 0.43, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.rotate(-this.time * 0.35);

    const fruit = ctx.createRadialGradient(
      -radius * 0.35,
      -radius * 0.4,
      radius * 0.1,
      0,
      0,
      radius * 1.2,
    );
    fruit.addColorStop(0, "#ffb077");
    fruit.addColorStop(0.35, "#ef7854");
    fruit.addColorStop(1, "#b64031");
    ctx.fillStyle = fruit;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#d8bb76";
    ctx.lineWidth = Math.max(1, this.cell * 0.045);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.8);
    ctx.quadraticCurveTo(
      this.cell * 0.03,
      -radius * 1.35,
      this.cell * 0.15,
      -radius * 1.48,
    );
    ctx.stroke();
    ctx.fillStyle = "#a9b88a";
    ctx.beginPath();
    ctx.ellipse(
      this.cell * 0.18,
      -radius * 1.43,
      this.cell * 0.13,
      this.cell * 0.065,
      -0.45,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.fillStyle = "rgba(255,245,211,0.8)";
    ctx.beginPath();
    ctx.arc(-radius * 0.32, -radius * 0.34, radius * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderPoints(): Point[] {
    let alpha = 1;
    if (this.phase === "playing" || this.phase === "paused") {
      alpha = this.startDelay > 0 ? 0 : clamp(this.accumulator / this.stepMs, 0, 1);
    }
    const points = this.snake.map((part, index) => {
      const previous =
        this.previousSnake[Math.min(index, this.previousSnake.length - 1)] ?? part;
      return {
        x: lerp(previous.x, part.x, alpha),
        y: lerp(previous.y, part.y, alpha),
      };
    });
    if ((this.phase === "dying" || this.phase === "gameover") && this.deathPoint) {
      const progress = 1 - Math.pow(1 - Math.min(1, this.deathElapsed * 4), 3);
      points[0] = {
        x: lerp(points[0].x, this.deathPoint.x, progress * 0.58),
        y: lerp(points[0].y, this.deathPoint.y, progress * 0.58),
      };
    }
    return points.map((point) => this.cellCenter(point));
  }

  private traceBodyPath(points: Point[]) {
    const ctx = this.ctx;
    const tailToHead = [...points].reverse();
    ctx.beginPath();
    ctx.moveTo(tailToHead[0].x, tailToHead[0].y);
    if (tailToHead.length === 2) {
      ctx.lineTo(tailToHead[1].x, tailToHead[1].y);
      return;
    }
    for (let index = 1; index < tailToHead.length - 1; index += 1) {
      const current = tailToHead[index];
      const next = tailToHead[index + 1];
      ctx.quadraticCurveTo(
        current.x,
        current.y,
        (current.x + next.x) / 2,
        (current.y + next.y) / 2,
      );
    }
    const last = tailToHead[tailToHead.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  private drawSnake() {
    if (!this.snake.length) return;
    const ctx = this.ctx;
    const points = this.renderPoints();
    const head = points[points.length - 1];
    const tail = points[0];
    const deathFade =
      this.phase === "dying" ? clamp(1 - this.deathElapsed / 1.25, 0.18, 1) : 1;
    ctx.save();
    ctx.globalAlpha = deathFade;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.save();
    ctx.translate(0, this.cell * 0.11);
    this.traceBodyPath(points);
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = this.cell * 0.72;
    ctx.stroke();
    ctx.restore();

    this.traceBodyPath(points);
    ctx.strokeStyle = "#313c32";
    ctx.lineWidth = this.cell * 0.69;
    ctx.stroke();

    const bodyGradient = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
    bodyGradient.addColorStop(0, "#6f8067");
    bodyGradient.addColorStop(0.42, "#aebd94");
    bodyGradient.addColorStop(1, "#dedcae");
    this.traceBodyPath(points);
    ctx.strokeStyle = bodyGradient;
    ctx.lineWidth = this.cell * 0.57;
    ctx.stroke();

    this.traceBodyPath(points);
    ctx.strokeStyle = "rgba(249,239,195,0.2)";
    ctx.lineWidth = this.cell * 0.12;
    ctx.stroke();

    const tailRadius = this.cell * 0.12;
    ctx.fillStyle = "#596a55";
    ctx.beginPath();
    ctx.arc(tail.x, tail.y, tailRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(39,55,43,0.34)";
    for (let index = 2; index < points.length - 1; index += 2) {
      const point = points[points.length - 1 - index];
      if (!point) continue;
      ctx.beginPath();
      ctx.arc(
        point.x,
        point.y,
        this.cell * 0.052,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
    this.drawHead(head, deathFade);
  }

  private drawHead(point: Point, alpha: number) {
    const ctx = this.ctx;
    const angle = Math.atan2(this.direction.y, this.direction.x);
    const size = this.cell;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;

    if (
      this.phase === "playing" &&
      Math.sin(this.time * 2.1) > 0.74 &&
      this.startDelay <= 0
    ) {
      const extension = size * (0.25 + (Math.sin(this.time * 18) * 0.5 + 0.5) * 0.18);
      ctx.strokeStyle = "#e87561";
      ctx.lineWidth = Math.max(1, size * 0.035);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(size * 0.35, 0);
      ctx.lineTo(size * (0.35 + extension), 0);
      ctx.moveTo(size * (0.35 + extension), 0);
      ctx.lineTo(size * (0.43 + extension), -size * 0.09);
      ctx.moveTo(size * (0.35 + extension), 0);
      ctx.lineTo(size * (0.43 + extension), size * 0.09);
      ctx.stroke();
    }

    const headGradient = ctx.createLinearGradient(-size * 0.35, 0, size * 0.42, 0);
    headGradient.addColorStop(0, "#aebd94");
    headGradient.addColorStop(1, "#e5dda9");
    ctx.fillStyle = headGradient;
    ctx.beginPath();
    ctx.moveTo(-size * 0.34, -size * 0.25);
    ctx.quadraticCurveTo(-size * 0.18, -size * 0.39, size * 0.13, -size * 0.32);
    ctx.quadraticCurveTo(size * 0.39, -size * 0.26, size * 0.42, 0);
    ctx.quadraticCurveTo(size * 0.39, size * 0.26, size * 0.13, size * 0.32);
    ctx.quadraticCurveTo(-size * 0.18, size * 0.39, -size * 0.34, size * 0.25);
    ctx.quadraticCurveTo(-size * 0.43, 0, -size * 0.34, -size * 0.25);
    ctx.fill();

    for (const side of [-1, 1]) {
      const eyeY = side * size * 0.18;
      ctx.fillStyle = "#17201c";
      ctx.beginPath();
      ctx.arc(size * 0.13, eyeY, size * 0.066, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f7e7b0";
      ctx.beginPath();
      ctx.arc(
        size * 0.152,
        eyeY - size * 0.021,
        size * 0.019,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = "rgba(87,94,60,0.45)";
    ctx.beginPath();
    ctx.arc(-size * 0.19, 0, size * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawParticles() {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const particle of this.particles) {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.globalAlpha = alpha * alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(
        particle.x,
        particle.y,
        particle.size * (0.45 + alpha * 0.55),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }

  private drawRipples() {
    const ctx = this.ctx;
    ctx.save();
    for (const ripple of this.ripples) {
      const progress = 1 - ripple.life / ripple.maxLife;
      ctx.globalAlpha = (1 - progress) * 0.55;
      ctx.strokeStyle = ripple.color;
      ctx.lineWidth = Math.max(1, this.cell * 0.045 * (1 - progress));
      ctx.beginPath();
      ctx.arc(
        ripple.x,
        ripple.y,
        this.cell * (0.35 + progress * 1.7),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawFloaters() {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.max(11, this.cell * 0.31)}px "DM Sans", sans-serif`;
    for (const floater of this.floaters) {
      const alpha = clamp(floater.life / floater.maxLife, 0, 1);
      ctx.globalAlpha = Math.min(1, alpha * 2);
      ctx.fillStyle = floater.color;
      ctx.strokeStyle = "rgba(5,10,10,0.7)";
      ctx.lineWidth = 3;
      ctx.strokeText(floater.text, floater.x, floater.y);
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.restore();
  }

  private drawNotice() {
    if (!this.notice || this.phase === "menu") return;
    const ctx = this.ctx;
    const elapsed = this.notice.maxLife - this.notice.life;
    const fadeIn = clamp(elapsed / 0.25, 0, 1);
    const fadeOut = clamp(this.notice.life / 0.45, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);
    const centerX = this.boardX + this.boardWidth / 2;
    const y = this.boardY + this.boardHeight * 0.17;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8dbb6";
    ctx.font = `500 ${clamp(this.cell * 0.39, 13, 23)}px "DM Sans", sans-serif`;
    ctx.fillText(this.notice.title, centerX, y);
    ctx.fillStyle = "rgba(225,216,187,0.66)";
    ctx.font = `400 ${clamp(this.cell * 0.25, 10, 15)}px "DM Sans", sans-serif`;
    ctx.fillText(this.notice.subtitle, centerX, y + this.cell * 0.63);
    ctx.restore();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("resize", this.resize);
    document.removeEventListener("visibilitychange", this.handleVisibility);
    this.resizeObserver?.disconnect();
    this.audio.destroy();
  }
}
