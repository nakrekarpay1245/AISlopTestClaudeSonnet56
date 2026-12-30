import { Audio } from "./audio";
import { C, PANOS, Pen } from "./art";
import { drawNar, drawPillar, drawScorpion, drawSnake, type Pt } from "./sprites";

const COLS = 21;
const ROWS = 14;
const CS = 68;
const N = COLS * ROWS;
const BW = COLS * CS;
const BH = ROWS * CS;
const BX = 446;
const BY = 64;
const VW = 1920;
const VH = 1080;
const START_LEN = 8;
const MAX_LEN = 70;
const TITLE_FONT = "Marcellus, Georgia, serif";
const BODY_FONT = "'Alegreya Sans', 'Segoe UI', sans-serif";

const LEVELS = [
  { tick: 0.155, target: 0.35, scorps: 0, pillars: [] as number[][] },
  { tick: 0.145, target: 0.42, scorps: 1, pillars: [] as number[][] },
  { tick: 0.137, target: 0.48, scorps: 1, pillars: [[5, 3], [15, 3], [5, 10], [15, 10]] },
  { tick: 0.13, target: 0.52, scorps: 2, pillars: [[6, 4], [6, 9], [14, 4], [14, 9]] },
  { tick: 0.123, target: 0.57, scorps: 3, pillars: [[4, 3], [16, 3], [10, 3], [10, 10], [4, 10], [16, 10]] },
];

type Phase = "title" | "ready" | "play" | "paused" | "dying" | "over" | "clear" | "victory";
type Cell = { x: number; y: number };
type Scorp = { c: Cell; prev: Cell; t: number; wait: number; ang: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; rot: number; vr: number; g: number };
type Float = { x: number; y: number; text: string; life: number; size: number; color: string };

const DIRS: Record<string, Cell> = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

const idx = (x: number, y: number) => y * COLS + x;
const inB = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const center = (c: Cell): Pt => ({ x: BX + c.x * CS + CS / 2, y: BY + c.y * CS + CS / 2 });
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext("2d")!] as const;
}

/** Gövdenin (ve sütunların) içine hapsettiği hücreleri ve halkayı oluşturan hücreleri bulur. */
export function findLoop(blocked: Uint8Array) {
  const seen = new Uint8Array(N);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    const i = idx(x, y);
    if (!seen[i] && !blocked[i]) {
      seen[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < COLS; x++) {
    push(x, 0);
    push(x, ROWS - 1);
  }
  for (let y = 0; y < ROWS; y++) {
    push(0, y);
    push(COLS - 1, y);
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % COLS,
      y = (i / COLS) | 0;
    if (x > 0) push(x - 1, y);
    if (x < COLS - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < ROWS - 1) push(x, y + 1);
  }
  const interior: number[] = [];
  for (let i = 0; i < N; i++) if (!seen[i] && !blocked[i]) interior.push(i);
  const ring = new Set<number>();
  for (const i of interior) {
    const x = i % COLS,
      y = (i / COLS) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if (inB(x + dx, y + dy) && blocked[idx(x + dx, y + dy)]) ring.add(idx(x + dx, y + dy));
  }
  return { interior, ring };
}

export class Game {
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private audio = new Audio();
  private raf = 0;
  private last = 0;
  private time = 0;
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private dpr = 1;
  private K = window.devicePixelRatio > 1.25 ? 2 : 1;
  private bg!: HTMLCanvasElement;
  private frame!: HTMLCanvasElement;
  private art!: HTMLCanvasElement;
  private sketch!: HTMLCanvasElement;
  private board!: HTMLCanvasElement;
  private boardG!: CanvasRenderingContext2D;

  private phase: Phase = "title";
  private phaseT = 0;
  private level = 0;
  private score = 0;
  private levelScore = 0;
  private best = 0;
  private newBest = false;
  private snake: Cell[] = [];
  private prevTail: Cell = { x: 0, y: 0 };
  private dir: Cell = { x: 1, y: 0 };
  private queue: Cell[] = [];
  private grow = 0;
  private acc = 0;
  private grace = 0;
  private graceUsed = false;
  private boost = false;
  private nars: Cell[] = [];
  private gold: { c: Cell; ttl: number } | null = null;
  private goldWait = 12;
  private scorps: Scorp[] = [];
  private scorpRespawn: number[] = [];
  private pillars = new Set<number>();
  private glazed = new Uint8Array(N);
  private anims = new Map<number, number>(); // hücre → başlangıç zamanı
  private count = 0;
  private need = 1;
  private particles: Particle[] = [];
  private floats: Float[] = [];
  private shake = 0;
  private mouth = 0;
  private combo = 0;
  private lastEat = -99;
  private preview: { next: Cell[]; cells: number[] } = { next: [], cells: [] };
  private loopsMade = 0;
  private deathReason = "";
  private demoQueue: Cell[] = [];
  private demoStep = 0;

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv;
    this.g = cv.getContext("2d")!;
    try {
      this.best = Number(localStorage.getItem("sir-best")) || 0;
    } catch {
      /* depolama kapalı olabilir */
    }
    this.resize();
    this.startDemo();
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("pointerdown", this.onPointer);
    document.fonts?.load(`40px Marcellus`).catch(() => {});
    document.fonts?.load(`700 20px 'Alegreya Sans'`).catch(() => {});
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("pointerdown", this.onPointer);
    this.audio.dispose();
  }

  // ------------------------------------------------------------ kurulum
  private resize = () => {
    const w = window.innerWidth,
      h = window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cv.width = Math.round(w * this.dpr);
    this.cv.height = Math.round(h * this.dpr);
    this.scale = Math.min(w / VW, h / VH);
    this.ox = (w - VW * this.scale) / 2;
    this.oy = (h - VH * this.scale) / 2;
    this.buildBackground();
    if (!this.frame) this.buildFrame();
  };

  private buildBackground() {
    const [c, g] = canvas(this.cv.width, this.cv.height);
    const s = this.scale * this.dpr;
    const grad = g.createRadialGradient(c.width * 0.55, c.height * 0.45, 0, c.width * 0.55, c.height * 0.45, c.width * 0.75);
    grad.addColorStop(0, "#18295f");
    grad.addColorStop(1, "#070c24");
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    const step = 120 * s;
    g.strokeStyle = "rgba(127,208,200,0.07)";
    g.lineWidth = 2 * s;
    for (let y = 0; y < c.height + step; y += step)
      for (let x = 0; x < c.width + step; x += step) {
        for (const rot of [0, Math.PI / 4]) {
          g.save();
          g.translate(x, y);
          g.rotate(rot);
          g.strokeRect(-step * 0.3, -step * 0.3, step * 0.6, step * 0.6);
          g.restore();
        }
        g.beginPath();
        g.arc(x + step / 2, y + step / 2, step * 0.12, 0, 7);
        g.stroke();
      }
    // pano çerçevesinin gölgesi (her karede hesaplamamak için zemine işlenir)
    g.setTransform(s, 0, 0, s, this.ox * this.dpr, this.oy * this.dpr);
    g.shadowColor = "rgba(0,0,0,0.6)";
    g.shadowBlur = 40 * s;
    g.shadowOffsetY = 14 * s;
    g.fillStyle = C.ink;
    g.beginPath();
    g.roundRect(BX - 34, BY - 34, BW + 68, BH + 68, 18);
    g.fill();
    this.bg = c;
  }

  private buildFrame() {
    const pad = 34;
    const [c, g] = canvas((BW + pad * 2) * this.K, (BH + pad * 2) * this.K);
    g.scale(this.K, this.K);
    const W = BW + pad * 2,
      H = BH + pad * 2;
    g.fillStyle = C.gold;
    g.beginPath();
    g.roundRect(0, 0, W, H, 18);
    g.fill();
    g.fillStyle = C.white;
    g.beginPath();
    g.roundRect(4, 4, W - 8, H - 8, 15);
    g.fill();
    const bead = (x: number, y: number, i: number, a: number) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      if (i % 2) {
        g.fillStyle = C.coral;
        g.beginPath();
        g.moveTo(0, -10);
        g.quadraticCurveTo(12, -2, 0, 11);
        g.quadraticCurveTo(-12, -2, 0, -10);
        g.fill();
      } else {
        g.fillStyle = C.cobalt;
        g.beginPath();
        g.arc(0, 0, 10, 0, 7);
        g.fill();
        g.fillStyle = C.turq;
        g.beginPath();
        g.arc(0, 0, 5, 0, 7);
        g.fill();
      }
      g.restore();
    };
    const nx = Math.round((W - pad) / 34),
      ny = Math.round((H - pad) / 34);
    for (let i = 0; i <= nx; i++) {
      const x = pad / 2 + (i / nx) * (W - pad);
      bead(x, pad / 2, i, 0);
      bead(x, H - pad / 2, i, Math.PI);
    }
    for (let i = 1; i < ny; i++) {
      const y = pad / 2 + (i / ny) * (H - pad);
      bead(pad / 2, y, i, -Math.PI / 2);
      bead(W - pad / 2, y, i, Math.PI / 2);
    }
    g.fillStyle = C.ink;
    g.fillRect(pad - 6, pad - 6, BW + 12, BH + 12);
    this.frame = c;
  }

  private buildPano() {
    const def = PANOS[this.level % PANOS.length];
    const make = (sk: boolean) => {
      const [c, g] = canvas(BW * this.K, BH * this.K);
      g.scale(this.K, this.K);
      g.lineJoin = "round";
      g.lineCap = "round";
      def.draw(new Pen(g, sk), BW, BH);
      return c;
    };
    this.art = make(false);
    this.sketch = make(true);
    const [b, bg] = canvas(BW * this.K, BH * this.K);
    bg.scale(this.K, this.K);
    this.board = b;
    this.boardG = bg;
    this.glazed.fill(0);
    this.anims.clear();
    for (let i = 0; i < N; i++) this.paintCell(i, false);
  }

  private paintCell(i: number, glazed: boolean) {
    const g = this.boardG;
    const x = (i % COLS) * CS,
      y = ((i / COLS) | 0) * CS;
    const K = this.K;
    if (glazed) {
      this.glazedTile(g, i, x, y);
      return;
    }
    const h = ((i * 7919) % 13) - 6;
    g.fillStyle = `rgb(${226 + h},${212 + h},${184 + h})`;
    g.fillRect(x, y, CS, CS);
    g.fillStyle = "rgba(120,92,60,0.14)";
    for (let k = 0; k < 7; k++) g.fillRect(x + ((i * 37 + k * 23) % (CS - 6)) + 3, y + ((i * 53 + k * 41) % (CS - 6)) + 3, 2, 2);
    g.drawImage(this.sketch, x * K, y * K, CS * K, CS * K, x, y, CS, CS);
    g.fillStyle = "rgba(255,255,255,0.4)";
    g.fillRect(x + 1, y + 1, CS - 2, 2);
    g.fillRect(x + 1, y + 1, 2, CS - 2);
    g.fillStyle = "rgba(110,84,56,0.38)";
    g.fillRect(x, y + CS - 2, CS, 2);
    g.fillRect(x + CS - 2, y, 2, CS);
  }

  private glazedTile(g: CanvasRenderingContext2D, i: number, x: number, y: number) {
    const K = this.K;
    const sx = (i % COLS) * CS,
      sy = ((i / COLS) | 0) * CS;
    g.drawImage(this.art, sx * K, sy * K, CS * K, CS * K, x, y, CS, CS);
    const gr = g.createLinearGradient(x, y, x + CS, y + CS);
    gr.addColorStop(0, "rgba(255,255,255,0.22)");
    gr.addColorStop(0.45, "rgba(255,255,255,0.02)");
    gr.addColorStop(1, "rgba(0,10,50,0.14)");
    g.fillStyle = gr;
    g.fillRect(x, y, CS, CS);
    g.fillStyle = "rgba(10,20,60,0.35)";
    g.fillRect(x, y + CS - 1, CS, 1);
    g.fillRect(x + CS - 1, y, 1, CS);
  }

  // ------------------------------------------------------------ akış
  private get cfg() {
    const base = LEVELS[Math.min(this.level, LEVELS.length - 1)];
    const extra = Math.max(0, this.level - LEVELS.length + 1);
    return { ...base, tick: Math.max(0.09, base.tick - extra * 0.006) };
  }

  private setPhase(p: Phase) {
    this.phase = p;
    this.phaseT = 0;
    this.boost = false;
  }

  private resetWorld() {
    this.buildPano();
    this.particles = [];
    this.floats = [];
    this.queue = [];
    this.grow = 0;
    this.acc = 0;
    this.grace = 0;
    this.graceUsed = false;
    this.count = 0;
    this.gold = null;
    this.goldWait = 10;
    this.combo = 0;
    this.lastEat = -99;
    this.nars = [];
    this.scorps = [];
    this.scorpRespawn = [];
    this.pillars.clear();
    this.dir = { x: 1, y: 0 };
    this.snake = Array.from({ length: START_LEN }, (_, i) => ({ x: 9 - i, y: 7 }));
    this.prevTail = this.snake[this.snake.length - 1];
  }

  private startLevel(level: number) {
    this.level = level;
    this.resetWorld();
    for (const [x, y] of this.cfg.pillars) this.pillars.add(idx(x, y));
    this.need = Math.round((N - this.pillars.size) * this.cfg.target);
    this.levelScore = this.score;
    this.newBest = false;
    this.nars = [{ x: 14, y: 7 }];
    this.spawnNar();
    for (let i = 0; i < this.cfg.scorps; i++) this.spawnScorp();
    this.preview = { next: [], cells: [] };
    this.audio.intensity = 1;
    this.setPhase("ready");
  }

  private freeCell(minHead: number): Cell | null {
    const head = this.snake[0];
    const opts: Cell[] = [];
    for (let y = 1; y < ROWS - 1; y++)
      for (let x = 1; x < COLS - 1; x++) {
        const c = { x, y };
        if (this.pillars.has(idx(x, y))) continue;
        if (Math.abs(x - head.x) + Math.abs(y - head.y) < minHead) continue;
        if (this.snake.some((s) => same(s, c))) continue;
        if (this.nars.some((s) => same(s, c))) continue;
        if (this.gold && same(this.gold.c, c)) continue;
        if (this.scorps.some((s) => same(s.c, c))) continue;
        opts.push(c);
      }
    return opts.length ? opts[(Math.random() * opts.length) | 0] : null;
  }

  private spawnNar() {
    const c = this.freeCell(5);
    if (c) this.nars.push(c);
  }

  private spawnScorp() {
    const c = this.freeCell(9);
    if (c) this.scorps.push({ c, prev: c, t: 1, wait: rand(0.4, 1), ang: rand(0, 6) });
  }

  // ------------------------------------------------------------ giriş
  private onPointer = () => {
    this.audio.start();
    this.cv.focus();
  };

  private onBlur = () => {
    this.boost = false;
    if (this.phase === "play") this.setPhase("paused");
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (e.code === "Space") this.boost = false;
  };

  private onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const d = DIRS[e.code];
    const action = e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter";
    if (d || action || e.code === "Escape") e.preventDefault();
    this.audio.start();
    if (e.code === "KeyM") {
      this.audio.toggleMute();
      return;
    }
    switch (this.phase) {
      case "title":
        if (!e.repeat && (d || action)) {
          this.score = 0;
          this.loopsMade = 0;
          this.startLevel(0);
        }
        break;
      case "ready":
        if (d) {
          // ters yöne basılırsa yılan olduğu yerde döner
          if (d.x === -this.dir.x && d.y === -this.dir.y) {
            this.snake.reverse();
            this.prevTail = this.snake[this.snake.length - 1];
          }
          this.dir = d;
          this.acc = 0;
          this.setPhase("play");
          this.updatePreview();
        }
        break;
      case "play":
        if (d) this.turn(d);
        else if (e.code === "Space") this.boost = true;
        else if (!e.repeat && (e.code === "KeyP" || e.code === "Escape")) this.setPhase("paused");
        break;
      case "paused":
        if (!e.repeat && (d || action || e.code === "KeyP" || e.code === "Escape")) {
          this.setPhase("play");
          if (d) this.turn(d);
        }
        break;
      case "over":
        if (e.repeat || this.phaseT < 0.45) break;
        if (action || e.code === "KeyR") {
          this.score = this.levelScore;
          this.startLevel(this.level);
        } else if (e.code === "KeyB") {
          this.score = 0;
          this.startLevel(0);
        }
        break;
      case "clear":
        if (!e.repeat && action && this.phaseT > 1.8) {
          if (this.level === LEVELS.length - 1) {
            this.setPhase("victory");
            this.audio.fanfare();
          } else this.startLevel(this.level + 1);
        }
        break;
      case "victory":
        if (!e.repeat && action && this.phaseT > 1) this.startLevel(this.level + 1);
        break;
    }
  };

  private turn(d: Cell) {
    const ref = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
    if ((d.x === ref.x && d.y === ref.y) || (d.x === -ref.x && d.y === -ref.y) || this.queue.length >= 3) return;
    this.queue.push(d);
    this.audio.turn();
    // duvar kenarında son anda dönüş
    if (this.grace > 0) {
      this.grace = 0;
      this.step();
    }
  }

  // ------------------------------------------------------------ simülasyon
  private fatal(c: Cell): string {
    if (!inB(c.x, c.y)) return "Çini duvara tosladın.";
    if (this.pillars.has(idx(c.x, c.y))) return "Taş sütuna çarptın.";
    const len = this.snake.length - (this.grow > 0 ? 0 : 1);
    for (let i = 0; i < len; i++) if (same(this.snake[i], c)) return "Kendi gövdene dolandın.";
    if (this.scorps.some((s) => same(s.c, c))) return "Akrep soktu!";
    return "";
  }

  private step() {
    const d = this.queue[0] ?? this.dir;
    const head = this.snake[0];
    const next = { x: head.x + d.x, y: head.y + d.y };
    const why = this.fatal(next);
    if (why) {
      if (!this.graceUsed) {
        this.graceUsed = true;
        this.grace = 0.11;
        return;
      }
      this.die(why);
      return;
    }
    this.queue.shift();
    this.dir = d;
    this.graceUsed = false;
    this.grace = 0;
    this.advance(next);

    const ni = this.nars.findIndex((n) => same(n, next));
    if (ni >= 0) {
      this.nars.splice(ni, 1);
      this.eat(next, false);
      this.spawnNar();
    }
    if (this.gold && same(this.gold.c, next)) {
      this.gold = null;
      this.eat(next, true);
    }
    this.checkLoop();
    this.checkClear();
    if (this.phase === "play") this.updatePreview();
  }

  private advance(next: Cell) {
    const tail = this.snake[this.snake.length - 1];
    this.snake.unshift(next);
    if (this.grow > 0) {
      this.grow--;
      this.prevTail = tail;
    } else {
      this.prevTail = this.snake.pop()!;
    }
  }

  private eat(at: Cell, gold: boolean) {
    this.combo = this.time - this.lastEat < 5 ? this.combo + 1 : 0;
    this.lastEat = this.time;
    this.grow += Math.max(0, Math.min(gold ? 1 : 3, MAX_LEN - this.snake.length - this.grow));
    this.mouth = 1;
    const pts = (gold ? 100 : 20) * (1 + Math.min(4, this.combo));
    this.addScore(pts);
    const p = center(at);
    this.floats.push({ x: p.x, y: p.y - 30, text: `+${pts}${this.combo ? `  ×${Math.min(5, this.combo + 1)}` : ""}`, life: 1.1, size: 30, color: gold ? "#ffe27a" : "#fff" });
    this.burst(p, gold ? [C.gold, "#fff3b0"] : [C.coral, "#ff8a70", "#7d1220"], gold ? 30 : 16, 260);
    // nar suyu çiniye sıçrar
    const cells: number[] = [];
    const r = gold ? 2 : 1;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) <= (gold ? 3 : 1) && inB(at.x + dx, at.y + dy)) cells.push(idx(at.x + dx, at.y + dy));
    this.glaze(cells, at);
    if (gold) this.audio.gold();
    else this.audio.eat(this.combo);
  }

  private glaze(cells: number[], from: Cell) {
    let n = 0;
    for (const i of cells) {
      if (this.glazed[i]) continue;
      this.glazed[i] = 1;
      const dist = Math.hypot((i % COLS) - from.x, ((i / COLS) | 0) - from.y);
      this.anims.set(i, this.time + dist * 0.045);
      if (!this.pillars.has(i)) {
        n++;
        this.count++;
      }
    }
    return n;
  }

  private blockedFor(snake: Cell[]) {
    const b = new Uint8Array(N);
    for (const s of snake) b[idx(s.x, s.y)] = 1;
    for (const p of this.pillars) b[p] = 1;
    return b;
  }

  private checkLoop() {
    const { interior, ring } = findLoop(this.blockedFor(this.snake));
    if (!interior.length) return;
    const inside = new Set(interior);
    const has = (c: Cell) => inside.has(idx(c.x, c.y));
    const head = this.snake[0];
    const n = this.glaze([...interior, ...ring], head);
    const mid = interior.reduce((a, i) => ({ x: a.x + (i % COLS), y: a.y + ((i / COLS) | 0) }), { x: 0, y: 0 });
    const mp = center({ x: mid.x / interior.length, y: mid.y / interior.length });

    for (const nar of this.nars.filter(has)) {
      this.nars.splice(this.nars.indexOf(nar), 1);
      this.eat(nar, false);
      this.spawnNar();
    }
    if (this.gold && has(this.gold.c)) {
      const c = this.gold.c;
      this.gold = null;
      this.eat(c, true);
    }
    for (const s of this.scorps.filter((s) => has(s.c))) {
      this.scorps.splice(this.scorps.indexOf(s), 1);
      this.scorpRespawn.push(9);
      const p = center(s.c);
      this.burst(p, ["#8d2f57", "#2a0f2e", C.gold, C.white], 40, 380);
      this.addScore(250);
      this.floats.push({ x: p.x, y: p.y, text: "Akrep hapsedildi! +250", life: 1.8, size: 36, color: "#ffe27a" });
      this.audio.gold();
    }
    if (n > 0) {
      const mult = n >= 24 ? 3 : n >= 14 ? 2 : 1;
      const pts = n * 10 * mult;
      this.addScore(pts);
      this.audio.glaze(n);
      if (n >= 4) {
        this.loopsMade++;
        const word = n >= 36 ? "Şaheser!" : n >= 24 ? "Usta işi!" : n >= 14 ? "Şahane!" : "Halka!";
        this.floats.push({ x: mp.x, y: mp.y - 10, text: word, life: 1.6, size: 40 + Math.min(36, n), color: "#fff" });
        this.floats.push({ x: mp.x, y: mp.y + 40, text: `+${pts}${mult > 1 ? `  (×${mult})` : ""}`, life: 1.6, size: 30, color: "#ffe27a" });
        this.shake = Math.min(10, 2 + n * 0.25);
        for (const i of interior.slice(0, 40)) this.burst(center({ x: i % COLS, y: (i / COLS) | 0 }), [C.gold, C.white, C.aqua], 2, 120, 0);
      }
    }
  }

  /** Bir sonraki hamlede halka kapatacak kareleri bulur (oyuncuya ipucu). */
  private updatePreview() {
    this.preview = { next: [], cells: [] };
    const head = this.snake[0];
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      if (d.x === -this.dir.x && d.y === -this.dir.y) continue;
      const next = { x: head.x + d.x, y: head.y + d.y };
      if (this.fatal(next)) continue;
      const sim = [next, ...(this.grow > 0 ? this.snake : this.snake.slice(0, -1))];
      const { interior, ring } = findLoop(this.blockedFor(sim));
      if (!interior.length) continue;
      const fresh = [...new Set([...interior, ...ring])].filter((i) => !this.glazed[i] && !this.pillars.has(i));
      if (fresh.length < 3) continue;
      this.preview.next.push(next);
      if (fresh.length > this.preview.cells.length) this.preview.cells = fresh;
    }
  }

  private checkClear() {
    if (this.count < this.need || this.phase !== "play") return;
    const bonus = 500 * (this.level + 1) + this.snake.length * 10;
    this.addScore(bonus);
    this.floats = [];
    this.setPhase("clear");
    this.audio.fanfare();
    this.audio.intensity = 0;
    for (let i = 0; i < N; i++) {
      if (this.glazed[i]) continue;
      this.glazed[i] = 1;
      this.anims.set(i, this.time + 0.2 + Math.hypot((i % COLS) - COLS / 2, ((i / COLS) | 0) - ROWS / 2) * 0.08);
    }
  }

  private addScore(n: number) {
    this.score += n;
    if (this.score > this.best) {
      this.best = this.score;
      this.newBest = true;
      try {
        localStorage.setItem("sir-best", String(this.best));
      } catch {
        /* yok say */
      }
    }
  }

  private die(reason: string) {
    this.deathReason = reason;
    this.setPhase("dying");
    this.shake = 22;
    this.audio.intensity = 0;
    this.audio.die();
    this.preview = { next: [], cells: [] };
    this.snake.forEach((s) => this.burst(center(s), ["#0c5a55", "#137a6c", C.gold, C.ink, C.aqua], 9, 280, 500));
  }

  private burst(p: Pt, colors: string[], n: number, speed: number, gravity = 420) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2),
        v = rand(speed * 0.2, speed);
      const life = rand(0.45, 1.1);
      this.particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25, life, max: life, size: rand(4, 11), color: colors[(Math.random() * colors.length) | 0], rot: rand(0, 6), vr: rand(-9, 9), g: gravity });
    }
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
  }

  // ------------------------------------------------------------ demo
  private startDemo() {
    this.level = 0;
    this.resetWorld();
    this.need = 1;
    this.demoQueue = [];
    this.demoStep = 0;
    this.snake = Array.from({ length: 16 }, (_, i) => ({ x: Math.max(0, 1 - i), y: 2 }));
    this.prevTail = this.snake[15];
  }

  private demoTick() {
    if (!this.demoQueue.length) {
      const spots = [[2, 1], [11, 7], [3, 7], [12, 1], [7, 4], [1, 4], [13, 5], [7, 8], [7, 0]];
      if (this.demoStep >= spots.length) {
        this.startDemo();
        return;
      }
      const [tx, ty] = spots[this.demoStep++];
      let { x, y } = this.snake[0];
      const go = (dx: number, dy: number, n: number) => {
        for (let i = 0; i < n; i++) this.demoQueue.push({ x: dx, y: dy });
      };
      go(0, Math.sign(ty - y), Math.abs(ty - y));
      go(Math.sign(tx - x), 0, Math.abs(tx - x));
      go(1, 0, 6);
      go(0, 1, 4);
      go(-1, 0, 4);
      go(0, -1, 3);
      go(-1, 0, 2);
      x = tx + 4;
      y = ty + 2;
      this.nars = [{ x, y }];
    }
    const d = this.demoQueue.shift();
    if (!d) return;
    this.dir = d;
    const h = this.snake[0];
    const next = { x: h.x + d.x, y: h.y + d.y };
    if (!inB(next.x, next.y)) return;
    this.advance(next);
    const { interior, ring } = findLoop(this.blockedFor(this.snake));
    if (interior.length) {
      const n = this.glaze([...interior, ...ring], next);
      const nar = this.nars.find((c) => interior.includes(idx(c.x, c.y)));
      if (nar) {
        this.nars = [];
        this.mouth = 1;
        this.burst(center(nar), [C.coral, "#ff8a70"], 14, 220);
      }
      if (n > 5) for (const i of interior) this.burst(center({ x: i % COLS, y: (i / COLS) | 0 }), [C.gold, C.white], 2, 110, 0);
    }
  }

  // ------------------------------------------------------------ döngü
  private loop = (ms: number) => {
    const dt = Math.min(0.05, this.last ? (ms - this.last) / 1000 : 0.016);
    this.last = ms;
    this.update(dt);
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    if (this.phase === "paused") return;
    this.time += dt;
    this.phaseT += dt;
    this.shake = Math.max(0, this.shake - dt * 40);
    this.mouth = Math.max(0, this.mouth - dt * 4);

    for (const [i, t0] of this.anims)
      if (this.time - t0 > 0.42) {
        this.paintCell(i, true);
        this.anims.delete(i);
      }
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.g * dt;
      p.vx *= 1 - dt * 1.8;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) {
      f.life -= dt;
      f.y -= dt * 34;
    }
    this.floats = this.floats.filter((f) => f.life > 0);

    if (this.phase === "title") {
      this.acc += dt;
      while (this.acc >= 0.13) {
        this.acc -= 0.13;
        this.demoTick();
      }
    } else if (this.phase === "play") this.updatePlay(dt);
    else if (this.phase === "dying" && this.phaseT > 1.4) this.setPhase("over");
  }

  private updatePlay(dt: number) {
    const tick = this.cfg.tick;
    if (this.grace > 0) {
      this.grace -= dt;
      this.acc = tick;
      if (this.grace <= 0) {
        this.grace = 0;
        this.acc = 0;
        this.step();
      }
    } else {
      this.acc += dt * (this.boost ? 1.75 : 1);
      while (this.acc >= tick && this.phase === "play") {
        this.acc -= tick;
        this.step();
        if (this.grace > 0) {
          this.acc = tick;
          break;
        }
      }
    }
    if (this.phase !== "play") return;

    if (this.gold) {
      this.gold.ttl -= dt;
      if (this.gold.ttl <= 0) this.gold = null;
    } else if ((this.goldWait -= dt) <= 0) {
      const c = this.freeCell(5);
      if (c) this.gold = { c, ttl: 8 };
      this.goldWait = rand(14, 22);
    }

    for (let i = this.scorpRespawn.length - 1; i >= 0; i--)
      if ((this.scorpRespawn[i] -= dt) <= 0) {
        this.scorpRespawn.splice(i, 1);
        this.spawnScorp();
      }
    const head = this.snake[0];
    let moved = false;
    for (const s of this.scorps) {
      s.t = Math.min(1, s.t + dt * 4);
      if ((s.wait -= dt) > 0) continue;
      s.wait = rand(0.55, 0.95);
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: s.c.x + dx, y: s.c.y + dy }))
        .filter(
          (c) =>
            inB(c.x, c.y) &&
            !this.pillars.has(idx(c.x, c.y)) &&
            !this.snake.some((q) => same(q, c)) &&
            !this.nars.some((q) => same(q, c)) &&
            !(this.gold && same(this.gold.c, c)) &&
            !this.scorps.some((q) => same(q.c, c)) &&
            Math.abs(c.x - head.x) + Math.abs(c.y - head.y) > 2,
        );
      if (!opts.length) continue;
      const straight = opts.find((c) => c.x - s.c.x === s.c.x - s.prev.x && c.y - s.c.y === s.c.y - s.prev.y);
      const n = straight && Math.random() < 0.6 ? straight : opts[(Math.random() * opts.length) | 0];
      s.prev = s.c;
      s.c = n;
      s.t = 0;
      s.ang = Math.atan2(n.y - s.prev.y, n.x - s.prev.x);
      moved = true;
    }
    if (moved) this.updatePreview();
  }

  // ------------------------------------------------------------ çizim
  private render() {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.bg, 0, 0);
    const s = this.scale * this.dpr;
    g.setTransform(s, 0, 0, s, this.ox * this.dpr, this.oy * this.dpr);

    g.save();
    if (this.shake > 0) g.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
    g.drawImage(this.frame, BX - 34, BY - 34, BW + 68, BH + 68);
    this.renderBoard();
    g.restore();

    this.renderParticles();
    this.renderFloats();
    this.renderPanel();
    this.renderOverlay();
  }

  private renderBoard() {
    const g = this.g;
    g.drawImage(this.board, BX, BY, BW, BH);

    for (const [i, t0] of this.anims) {
      const k = (this.time - t0) / 0.42;
      if (k < 0) continue;
      const x = BX + (i % COLS) * CS,
        y = BY + ((i / COLS) | 0) * CS;
      const sx = Math.abs(Math.cos(Math.min(1, k) * Math.PI));
      g.save();
      g.translate(x + CS / 2, y + CS / 2);
      const lift = 1 + Math.sin(Math.min(1, k) * Math.PI) * 0.14;
      g.scale(Math.max(0.04, sx) * lift, lift);
      g.translate(-CS / 2, -CS / 2);
      if (k > 0.5) this.glazedTile(g, i, 0, 0);
      else g.drawImage(this.board, (i % COLS) * CS * this.K, ((i / COLS) | 0) * CS * this.K, CS * this.K, CS * this.K, 0, 0, CS, CS);
      g.fillStyle = `rgba(255,248,215,${Math.max(0, Math.sin(k * Math.PI)) * 0.7})`;
      g.fillRect(0, 0, CS, CS);
      g.restore();
    }

    if (this.phase === "clear" || this.phase === "victory") {
      const a = this.phase === "victory" ? 1 : Math.min(1, Math.max(0, this.phaseT - 1.6));
      g.save();
      g.globalAlpha = a;
      g.drawImage(this.art, BX, BY, BW, BH);
      // sır parıltısı
      const sx = BX - 500 + ((this.time * 520) % (BW + 1400));
      const gr = g.createLinearGradient(sx, BY, sx + 360, BY + 200);
      gr.addColorStop(0, "rgba(255,255,255,0)");
      gr.addColorStop(0.5, "rgba(255,255,255,0.22)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(BX, BY, BW, BH);
      g.restore();
      return;
    }

    if (this.phase === "play" || this.phase === "paused") {
      const pulse = 0.5 + Math.sin(this.time * 9) * 0.5;
      g.fillStyle = `rgba(255,190,40,${0.14 + pulse * 0.14})`;
      for (const i of this.preview.cells) g.fillRect(BX + (i % COLS) * CS + 4, BY + ((i / COLS) | 0) * CS + 4, CS - 8, CS - 8);
      for (const c of this.preview.next) {
        const p = center(c);
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.PI / 4);
        const r = 17 + pulse * 5;
        g.fillStyle = C.gold;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        g.strokeRect(-r, -r, r * 2, r * 2);
        g.fillRect(-r, -r, r * 2, r * 2);
        g.restore();
      }
    }

    for (const i of this.pillars) {
      const p = center({ x: i % COLS, y: (i / COLS) | 0 });
      drawPillar(g, p.x, p.y, CS);
    }
    for (const n of this.nars) {
      const p = center(n);
      drawNar(g, p.x, p.y, CS, this.time);
    }
    if (this.gold) {
      const p = center(this.gold.c);
      drawNar(g, p.x, p.y, CS, this.time, true);
      g.strokeStyle = "#ffe27a";
      g.lineWidth = 5;
      g.beginPath();
      g.arc(p.x, p.y, CS * 0.52, -Math.PI / 2, -Math.PI / 2 + (this.gold.ttl / 8) * Math.PI * 2);
      g.stroke();
    }
    for (const s of this.scorps) {
      const a = center(s.prev),
        b = center(s.c);
      drawScorpion(g, a.x + (b.x - a.x) * s.t, a.y + (b.y - a.y) * s.t, CS, s.ang, this.time);
    }

    if (this.phase !== "dying" && this.phase !== "over") this.renderSnake();
  }

  private renderSnake() {
    const tick = this.phase === "title" ? 0.13 : this.cfg.tick;
    const t = this.phase === "ready" ? 1 : Math.max(0, Math.min(1, this.acc / tick));
    const sn = this.snake;
    const lerp = (a: Cell, b: Cell): Pt => {
      const p = center(a),
        q = center(b);
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    };
    const pts: Pt[] = [lerp(sn[1], sn[0])];
    for (let i = 1; i < sn.length; i++) pts.push(center(sn[i]));
    pts.push(lerp(this.prevTail, sn[sn.length - 1]));
    let dir = this.dir;
    if (sn[0].x !== sn[1].x || sn[0].y !== sn[1].y) dir = { x: sn[0].x - sn[1].x, y: sn[0].y - sn[1].y };
    let near = 0;
    for (const n of this.nars) if (Math.abs(n.x - sn[0].x) + Math.abs(n.y - sn[0].y) <= 1) near = 1;
    drawSnake(this.g, pts, dir, CS, this.time, Math.max(near, this.mouth));
  }

  private renderParticles() {
    const g = this.g;
    for (const p of this.particles) {
      g.save();
      g.globalAlpha = Math.min(1, (p.life / p.max) * 2);
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      g.beginPath();
      g.moveTo(-p.size, -p.size * 0.4);
      g.lineTo(p.size * 0.8, -p.size * 0.7);
      g.lineTo(p.size * 0.1, p.size);
      g.fill();
      g.restore();
    }
  }

  private text(str: string, x: number, y: number, size: number, color: string, opts: { font?: string; align?: CanvasTextAlign; weight?: number; stroke?: number; spacing?: number } = {}) {
    const g = this.g;
    g.font = `${opts.weight ?? 400} ${size}px ${opts.font ?? BODY_FONT}`;
    g.textAlign = opts.align ?? "left";
    g.textBaseline = "alphabetic";
    g.letterSpacing = `${opts.spacing ?? 0}px`;
    if (opts.stroke) {
      g.lineJoin = "round";
      g.lineWidth = opts.stroke;
      g.strokeStyle = C.ink;
      g.strokeText(str, x, y);
    }
    g.fillStyle = color;
    g.fillText(str, x, y);
    g.letterSpacing = "0px";
  }

  private renderFloats() {
    for (const f of this.floats) {
      this.g.globalAlpha = Math.min(1, f.life * 2);
      const x = Math.max(BX + 170, Math.min(BX + BW - 170, f.x));
      this.text(f.text, x, Math.max(BY + 60, f.y), f.size, f.color, { font: TITLE_FONT, align: "center", stroke: 9 });
    }
    this.g.globalAlpha = 1;
  }

  private key(x: number, y: number, w: number, label: string) {
    const g = this.g;
    g.fillStyle = "#b9ab8c";
    g.beginPath();
    g.roundRect(x, y + 4, w, 40, 8);
    g.fill();
    g.fillStyle = C.white;
    g.beginPath();
    g.roundRect(x, y, w, 40, 8);
    g.fill();
    this.text(label, x + w / 2, y + 27, label.length > 2 ? 18 : 22, C.ink, { align: "center", weight: 700 });
  }

  private rule(y: number) {
    const g = this.g;
    g.fillStyle = "rgba(240,184,67,0.45)";
    g.fillRect(40, y, 340, 2);
    g.save();
    g.translate(210, y + 1);
    g.rotate(Math.PI / 4);
    g.fillStyle = C.gold;
    g.fillRect(-6, -6, 12, 12);
    g.restore();
  }

  private renderPanel() {
    const soft = "#a9bde8";
    this.text("SIR", 214, 138, 124, C.gold, { font: TITLE_FONT, align: "center", spacing: 14 });
    this.text("ŞAHMARAN’IN ÇİNİLERİ", 210, 176, 21, soft, { align: "center", weight: 700, spacing: 3 });
    this.rule(204);

    if (this.phase === "title") {
      this.text("Sarayın çinileri sırını yitirdi.", 210, 250, 24, C.white, { align: "center" });
      this.text("Gövdenle halkalar çiz, geri getir.", 210, 282, 24, C.white, { align: "center" });

      // 1 — süzül
      this.stepTitle(340, "1", "Süzül");
      this.key(92, 362, 40, "↑");
      this.key(46, 410, 40, "←");
      this.key(92, 410, 40, "↓");
      this.key(138, 410, 40, "→");
      this.text("veya", 209, 437, 19, soft, { align: "center" });
      this.key(286, 362, 40, "W");
      this.key(240, 410, 40, "A");
      this.key(286, 410, 40, "S");
      this.key(332, 410, 40, "D");

      // 2 — nar
      this.stepTitle(508, "2", "Nar ye, uza");
      drawNar(this.g, 100, 558, CS, this.time);
      this.text("Uzadıkça daha büyük", 150, 551, 22, C.white);
      this.text("halka çizebilirsin.", 150, 579, 22, C.white);

      // 3 — halka
      this.stepTitle(640, "3", "Halka kapat");
      this.loopDiagram(70, 664);
      this.text("Gövdene yaklaşıp", 214, 694, 22, C.white);
      this.text("bir alanı çevir:", 214, 722, 22, C.white);
      this.text("içi sırlanır!", 214, 750, 22, C.gold, { weight: 700 });

      this.text("Duvara ve kendine çarpma.", 210, 834, 21, soft, { align: "center" });
      const a = 0.65 + Math.sin(this.time * 4) * 0.35;
      this.g.globalAlpha = a;
      this.g.fillStyle = C.gold;
      this.g.beginPath();
      this.g.roundRect(48, 878, 324, 72, 36);
      this.g.fill();
      this.g.globalAlpha = 1;
      this.text("BOŞLUK ile başla", 210, 924, 30, C.ink, { align: "center", weight: 800 });
      if (this.best) this.text(`En iyi skor: ${this.best}`, 210, 990, 22, soft, { align: "center" });
      this.text(`M — ses ${this.audio.muted ? "kapalı" : "açık"}`, 210, 1024, 19, soft, { align: "center" });
      return;
    }

    const def = PANOS[this.level % PANOS.length];
    this.text(`PANO ${this.level + 1}${this.level < LEVELS.length ? ` / ${LEVELS.length}` : " · SONSUZ"}`, 210, 250, 20, C.gold, { align: "center", weight: 800, spacing: 4 });
    this.text(def.name, 210, 292, 38, C.white, { font: TITLE_FONT, align: "center" });
    const g = this.g;
    g.fillStyle = C.gold;
    g.fillRect(54, 312, 312, 212);
    g.drawImage(this.art, 60, 318, 300, 200);

    const k = Math.min(1, this.count / this.need);
    this.text("Sırlanan karo", 40, 572, 22, soft);
    this.text(`${Math.min(this.count, this.need)} / ${this.need}`, 380, 572, 28, C.white, { align: "right", weight: 800 });
    g.fillStyle = "rgba(255,255,255,0.13)";
    g.beginPath();
    g.roundRect(40, 586, 340, 22, 11);
    g.fill();
    if (k > 0) {
      const gr = g.createLinearGradient(40, 0, 380, 0);
      gr.addColorStop(0, C.turq);
      gr.addColorStop(1, C.gold);
      g.fillStyle = gr;
      g.beginPath();
      g.roundRect(40, 586, Math.max(22, 340 * k), 22, 11);
      g.fill();
    }

    this.text("SKOR", 40, 660, 18, soft, { weight: 800, spacing: 3 });
    this.text(String(this.score), 40, 712, 56, C.white, { font: TITLE_FONT });
    this.text(`En iyi ${this.best}`, 40, 746, 20, soft);
    this.text("BOY", 380, 660, 18, soft, { align: "right", weight: 800, spacing: 3 });
    this.text(String(this.snake.length), 380, 712, 56, C.white, { font: TITLE_FONT, align: "right" });
    this.rule(774);

    this.loopDiagram(40, 798);
    this.text("Halka kapat,", 186, 826, 22, C.white);
    this.text("içi sırlansın.", 186, 854, 22, C.white);
    this.text("◆ = halkayı kapatan kare", 186, 888, 18, C.gold);

    this.key(40, 932, 96, "Boşluk");
    this.text("basılı tut: hızlan", 150, 959, 20, soft);
    this.key(40, 990, 44, "P");
    this.text("duraklat", 94, 1017, 20, soft);
    this.key(226, 990, 44, "M");
    this.text(this.audio.muted ? "ses kapalı" : "ses açık", 280, 1017, 20, soft);
  }

  private stepTitle(y: number, n: string, label: string) {
    const g = this.g;
    g.fillStyle = C.turq;
    g.beginPath();
    g.arc(58, y - 8, 18, 0, 7);
    g.fill();
    this.text(n, 58, y, 22, C.white, { align: "center", weight: 800 });
    this.text(label, 88, y + 1, 28, C.gold, { font: TITLE_FONT });
  }

  private loopDiagram(x: number, y: number) {
    const g = this.g;
    const c = 26;
    const k = (this.time * 0.45) % 1.3;
    const closed = k > 0.85;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 5; i++) {
        const inside = i >= 0 && i <= 3 && j <= 3;
        g.fillStyle = closed && inside ? (i > 0 && i < 3 && j > 0 && j < 3 ? C.coral : C.turq) : "#e2d4b8";
        g.fillRect(x + i * c, y + j * c, c - 2, c - 2);
      }
    const path = [[4, 0], [3, 0], [2, 0], [1, 0], [0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3], [3, 2], [3, 1]];
    const n = Math.max(2, Math.min(path.length, Math.floor((k / 0.85) * path.length) + 1));
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const [w, col] of [[18, C.ink], [12, "#137a6c"]] as const) {
      g.lineWidth = w;
      g.strokeStyle = col;
      g.beginPath();
      path.slice(0, n).forEach(([i, j]) => g.lineTo(x + i * c + 12, y + j * c + 12));
      g.stroke();
    }
    const [hi, hj] = path[n - 1];
    g.fillStyle = C.gold;
    g.beginPath();
    g.arc(x + hi * c + 12, y + hj * c + 12, 9, 0, 7);
    g.fill();
  }

  private card(w: number, h: number, cy: number) {
    const g = this.g;
    const x = BX + BW / 2 - w / 2,
      y = cy - h / 2;
    g.save();
    g.shadowColor = "rgba(0,0,0,0.5)";
    g.shadowBlur = 40;
    g.fillStyle = "rgba(11,20,54,0.95)";
    g.beginPath();
    g.roundRect(x, y, w, h, 24);
    g.fill();
    g.restore();
    g.strokeStyle = C.gold;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(x + 10, y + 10, w - 20, h - 20, 16);
    g.stroke();
  }

  private renderOverlay() {
    const cx = BX + BW / 2,
      cy = BY + BH / 2;
    const soft = "#a9bde8";
    const blink = 0.7 + Math.sin(this.time * 5) * 0.3;
    const g = this.g;
    const prompt = (s: string, y: number) => {
      g.globalAlpha = blink;
      this.text(s, cx, y, 32, C.gold, { align: "center", weight: 800 });
      g.globalAlpha = 1;
    };

    if (this.phase === "ready") {
      this.card(640, 168, BY + 190);
      this.text(`Hedef: ${this.need} karoyu sırla`, cx, BY + 172, 38, C.white, { font: TITLE_FONT, align: "center" });
      const tip = ["", "Akrep çıktı! Onu halkayla hapsedersen puan yağar.", "Sütunlar da halkanın bir parçası sayılır.", "İki akrep: ikisini tek halkada yakala.", "Son pano. Şahmaran seni bekliyor."][this.level] ?? "Daha hızlı, daha usta.";
      if (tip) this.text(tip, cx, BY + 210, 22, soft, { align: "center" });
      prompt("Yön tuşuna bas", BY + (tip ? 250 : 228));
    }

    if (this.phase === "play" && this.level === 0 && this.loopsMade < 2) {
      g.globalAlpha = this.snake[0].y >= ROWS - 2 ? 0.2 : 1;
      g.fillStyle = "rgba(11,20,54,0.88)";
      g.beginPath();
      g.roundRect(cx - 420, BY + BH - 66, 840, 50, 25);
      g.fill();
      const msg = this.preview.next.length
        ? "Şimdi! Altın ◆ kareye gir, halka kapansın."
        : this.snake.length < 11
          ? "Narları topla. Sonra başın, gövdene veya kuyruğuna yaklaşsın."
          : "Bir daire çiz: başını kendi kuyruğuna doğru getir (çarpmadan!).";
      this.text(msg, cx, BY + BH - 33, 24, this.preview.next.length ? C.gold : C.white, { align: "center", weight: 700 });
      g.globalAlpha = 1;
    }

    if (this.phase === "paused") {
      this.card(520, 200, cy);
      this.text("Duraklatıldı", cx, cy - 8, 54, C.white, { font: TITLE_FONT, align: "center" });
      prompt("Devam: P veya Boşluk", cy + 56);
    }

    if (this.phase === "over" || (this.phase === "dying" && this.phaseT > 1.1)) {
      g.globalAlpha = this.phase === "dying" ? (this.phaseT - 1.1) / 0.3 : 1;
      g.fillStyle = "rgba(7,12,36,0.45)";
      g.fillRect(BX, BY, BW, BH);
      this.card(660, 400, cy);
      this.text("Çini kırıldı", cx, cy - 104, 66, "#ff7a63", { font: TITLE_FONT, align: "center" });
      this.text(this.deathReason, cx, cy - 56, 26, soft, { align: "center" });
      this.text(String(this.score), cx, cy + 34, 76, C.white, { font: TITLE_FONT, align: "center" });
      this.text(this.newBest ? "Yeni rekor!" : `En iyi: ${this.best}`, cx, cy + 72, 24, this.newBest ? C.gold : soft, { align: "center", weight: 700 });
      g.globalAlpha = 1;
      if (this.phase === "over") {
        prompt("BOŞLUK: bu panoyu yeniden dene", cy + 132);
        if (this.level > 0) this.text("B: ilk panodan başla", cx, cy + 168, 21, soft, { align: "center" });
      }
    }

    if (this.phase === "clear" && this.phaseT > 1.8) {
      this.card(760, 170, BY + BH - 112);
      this.text(`${PANOS[this.level % PANOS.length].name} sırına kavuştu`, cx, BY + BH - 122, 46, C.white, { font: TITLE_FONT, align: "center" });
      prompt(this.level === LEVELS.length - 1 ? "BOŞLUK: sona er" : "BOŞLUK: sıradaki pano", BY + BH - 62);
    }

    if (this.phase === "victory") {
      g.fillStyle = "rgba(7,12,36,0.4)";
      g.fillRect(BX, BY, BW, BH);
      this.card(820, 360, cy);
      this.text("Saray yeniden ışıldıyor", cx, cy - 80, 58, C.gold, { font: TITLE_FONT, align: "center" });
      this.text("Beş panonun sırrı geri döndü. Şahmaran sana minnettar.", cx, cy - 30, 26, soft, { align: "center" });
      this.text(String(this.score), cx, cy + 58, 80, C.white, { font: TITLE_FONT, align: "center" });
      prompt("BOŞLUK: sonsuz ustalık modu", cy + 130);
      if (Math.random() < 0.25) this.burst({ x: rand(BX, BX + BW), y: rand(BY, cy) }, [C.gold, C.coral, C.aqua, C.white], 14, 240, 260);
    }
  }
}
