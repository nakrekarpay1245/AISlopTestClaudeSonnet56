import { COLS, ROWS, type Cell } from './engine';
import type { GameEvent, SnakeEngine } from './engine';

type Point = { x: number; y: number };
type Particle = Point & { vx: number; vy: number; life: number; maxLife: number; size: number; color: string };
type Ripple = Point & { life: number; maxLife: number; color: string; radius: number };
type FloatingLabel = Point & { life: number; text: string; color: string };

const COLORS = { lavender: '#c7adeb', orange: '#f8a16c', cream: '#f2e9df' };
const fract = (n: number) => n - Math.floor(n);
const noise = (n: number) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export class FieldRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private background: HTMLCanvasElement;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private cell = 1;
  private offsetX = 0;
  private offsetY = 0;
  private particles: Particle[] = [];
  private ripples: Ripple[] = [];
  private labels: FloatingLabel[] = [];
  private headAngle = 0;
  private deathTime = -10;

  private disposed = false;
  private engine: SnakeEngine;

  constructor(canvas: HTMLCanvasElement, engine: SnakeEngine) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas is not supported by this browser.');
    this.ctx = ctx;
    this.background = document.createElement('canvas');
    this.engine = engine;
    this.resize();
  }

  resize() {
    if (this.disposed) return;
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    if (!this.width || !this.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.cell = Math.min(this.width / (COLS + 1.9), this.height / (ROWS + 1.9));
    this.offsetX = (this.width - COLS * this.cell) / 2;
    this.offsetY = (this.height - ROWS * this.cell) / 2;
    this.drawBackground();
  }

  reset() {
    this.particles = [];
    this.ripples = [];
    this.labels = [];
    this.deathTime = -10;

    this.headAngle = this.engine.state.direction === 'up' ? -Math.PI / 2
      : this.engine.state.direction === 'down' ? Math.PI / 2
      : this.engine.state.direction === 'left' ? Math.PI : 0;
  }

  onEvent(event: GameEvent) {
    const time = this.engine.visualTime;
    switch (event.type) {
      case 'start':
        this.reset();
        break;
      case 'go':
        this.addRipple({ x: COLS / 2, y: ROWS / 2 }, COLORS.lavender, 4);
        break;
      case 'eat': {
        this.burst(event.cell, 23, [COLORS.orange, COLORS.cream, COLORS.lavender], 2.6);
        this.addRipple(event.cell, COLORS.orange, 2.5);
        this.labels.push({ ...this.toPixel(event.cell), life: 1.05, text: `+${event.points}`, color: COLORS.cream });
        break;
      }
      case 'level':
        this.addRipple({ x: COLS / 2, y: ROWS / 2 }, COLORS.lavender, 10);
        this.burst({ x: COLS / 2, y: ROWS / 2 }, 35, [COLORS.lavender, COLORS.orange], 5);
        break;
      case 'death':
        this.deathTime = time;
        this.burst(event.cell, 45, [COLORS.lavender, COLORS.orange, '#f0b8bb'], 3.3);
        this.addRipple(event.cell, COLORS.orange, 4.5);
        break;
      case 'win':
        this.burst({ x: COLS / 2, y: ROWS / 2 }, 120, [COLORS.lavender, COLORS.orange, COLORS.cream], 12);
        this.addRipple({ x: COLS / 2, y: ROWS / 2 }, COLORS.cream, 13);
        break;
    }
  }

  private toPixel(cell: Cell): Point {
    return { x: this.offsetX + (cell.x + 0.5) * this.cell, y: this.offsetY + (cell.y + 0.5) * this.cell };
  }

  private burst(cell: Cell, count: number, colors: string[], speed: number) {
    const point = this.toPixel(cell);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const force = (0.5 + Math.random()) * speed * this.cell;
      const life = 0.35 + Math.random() * 0.7;
      this.particles.push({
        ...point, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force,
        life, maxLife: life, size: 1 + Math.random() * this.cell * 0.11,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
    if (this.particles.length > 220) this.particles.splice(0, this.particles.length - 220);
  }

  private addRipple(cell: Cell, color: string, radius: number) {
    this.ripples.push({ ...this.toPixel(cell), life: 0.8, maxLife: 0.8, color, radius: radius * this.cell });
  }

  private drawBackground() {
    const w = this.width;
    const h = this.height;
    const dpr = this.dpr;
    this.background.width = Math.round(w * dpr);
    this.background.height = Math.round(h * dpr);
    const ctx = this.background.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#12131d';
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w * 0.49, h * 0.49, 0, w * 0.49, h * 0.49, w * 0.7);
    glow.addColorStop(0, '#201c30');
    glow.addColorStop(0.6, '#171622');
    glow.addColorStop(1, '#10121b');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    const c = this.cell;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = this.offsetX + (x + 0.5) * c;
        const py = this.offsetY + (y + 0.5) * c;
        ctx.fillStyle = `rgba(187,171,211,${0.11 + noise(x * 30 + y) * 0.055})`;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.6, c * 0.034), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const center = this.toPixel({ x: COLS / 2 - 0.5, y: ROWS / 2 - 0.5 });
    ctx.strokeStyle = 'rgba(182,154,215,0.09)';
    ctx.lineWidth = 1;
    [5.6, 7.2, 8.8].forEach((radius, index) => {
      ctx.setLineDash(index === 1 ? [2, 7] : []);
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius * c, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    [[3, 3], [24, 3], [3, 16], [24, 16]].forEach(([x, y]) => {
      const point = this.toPixel({ x, y });
      const size = c * 0.28;
      ctx.strokeStyle = 'rgba(209,185,228,0.2)';
      ctx.beginPath();
      ctx.moveTo(point.x - size, point.y); ctx.lineTo(point.x + size, point.y);
      ctx.moveTo(point.x, point.y - size); ctx.lineTo(point.x, point.y + size);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(point.x, point.y, c * 0.75, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(209,185,228,0.035)';
      ctx.stroke();
    });
    const bounds = { x: this.offsetX - c * 0.25, y: this.offsetY - c * 0.25, width: COLS * c + c * 0.5, height: ROWS * c + c * 0.5 };
    ctx.strokeStyle = 'rgba(177,151,207,0.1)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
    const corner = c * 0.6;
    ctx.strokeStyle = 'rgba(212,190,233,0.45)';
    [[bounds.x, bounds.y, 1, 1], [bounds.x + bounds.width, bounds.y, -1, 1],
      [bounds.x, bounds.y + bounds.height, 1, -1], [bounds.x + bounds.width, bounds.y + bounds.height, -1, -1]].forEach(([x, y, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(x, y + sy * corner);
      ctx.lineTo(x, y);
      ctx.lineTo(x + sx * corner, y);
      ctx.stroke();
    });
    const vignette = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.7);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(5,6,13,0.23)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  draw(delta: number) {
    if (!this.width || !this.height || this.disposed) return;
    const dt = Math.min(delta, 60) / 1000;
    const ctx = this.ctx;
    const time = this.engine.visualTime;
    const state = this.engine.state;
    ctx.globalAlpha = 1;
    ctx.drawImage(this.background, 0, 0, this.width, this.height);
    this.drawMotes(time);
    if (state.phase === 'ready') {
      this.drawFood({ x: 21, y: 6.8 }, time);
      this.drawAttractSnake(time);
    } else {
      if (state.mode === 'endless') this.drawPortals(time);
      if (state.food.x >= 0) this.drawFood(state.food, time);
      this.drawActualSnake(time, dt);
      if (state.phase === 'over' && time - this.deathTime < 0.45) {
        const intensity = (1 - (time - this.deathTime) / 0.45) * 0.16;
        ctx.fillStyle = `rgba(248,151,126,${intensity})`;
        ctx.fillRect(0, 0, this.width, this.height);
      }
    }
    this.drawEffects(dt);

  }

  private drawMotes(time: number) {
    const ctx = this.ctx;
    const c = this.cell;
    for (let i = 0; i < 29; i++) {
      const x = this.offsetX + (0.5 + noise(i + 5) * (COLS - 1)) * c + Math.sin(time * 0.22 + i * 2) * c * 0.2;
      const y = this.offsetY + (0.5 + noise(i + 50) * (ROWS - 1)) * c + Math.cos(time * 0.19 + i) * c * 0.24;
      const alpha = 0.12 + (Math.sin(time * 0.8 + i * 1.7) + 1) * 0.1;
      ctx.fillStyle = `rgba(218,196,238,${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, i % 5 === 0 ? Math.max(1.2, c * 0.07) : Math.max(0.7, c * 0.035), 0, Math.PI * 2);
      ctx.fill();
      if (i % 7 === 0) {
        ctx.strokeStyle = `rgba(204,179,230,${alpha * 0.45})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(x, y, c * 0.19, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  private drawPortals(time: number) {
    const ctx = this.ctx;
    const c = this.cell;
    ctx.save();
    ctx.strokeStyle = `rgba(190,156,231,${0.18 + Math.sin(time * 1.5) * 0.04})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 6]);
    ctx.lineDashOffset = -time * 9;
    ctx.strokeRect(this.offsetX - c * 0.1, this.offsetY - c * 0.1, COLS * c + c * 0.2, ROWS * c + c * 0.2);
    ctx.restore();
  }

  private traceRoundedPath(points: Point[]) {
    const ctx = this.ctx;
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const next = points[i + 1];
      const current = points[i];
      ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  private drawAttractSnake(time: number) {
    const points: Point[] = [];
    for (let i = 0; i <= 16; i++) {
      const x = 3.8 + i * 0.88;
      const y = 16.25 + Math.sin(i * 0.55 + 0.35 + Math.sin(time * 0.55) * 0.17) * 1.08 - i * 0.02;
      points.push(this.toPixel({ x, y }));
    }
    const last = points[points.length - 1];
    const before = points[points.length - 2];
    this.drawSnake(points, Math.atan2(last.y - before.y, last.x - before.x), time, true, false);
  }

  private drawActualSnake(time: number, dt: number) {
    const state = this.engine.state;
    const alpha = this.engine.interpolation;
    const dead = state.phase === 'over';
    const wrapped = state.mode === 'endless';
    const unwrapped: Cell[] = [];
    const points = state.snake.map((cell, i) => {
      let current = { ...cell };
      const previousCell = state.previousSnake[Math.min(i, state.previousSnake.length - 1)] || cell;
      let previous = { ...previousCell };
      if (wrapped) {
        if (i > 0) {
          const before = unwrapped[i - 1];
          while (current.x - before.x > COLS / 2) current.x -= COLS;
          while (before.x - current.x > COLS / 2) current.x += COLS;
          while (current.y - before.y > ROWS / 2) current.y -= ROWS;
          while (before.y - current.y > ROWS / 2) current.y += ROWS;
        }
        while (previous.x - current.x > COLS / 2) previous.x -= COLS;
        while (current.x - previous.x > COLS / 2) previous.x += COLS;
        while (previous.y - current.y > ROWS / 2) previous.y -= ROWS;
        while (current.y - previous.y > ROWS / 2) previous.y += ROWS;
      }
      unwrapped.push(current);
      let x = lerp(previous.x, current.x, alpha);
      let y = lerp(previous.y, current.y, alpha);
      if (dead && time - this.deathTime < 0.4) {
        x += Math.sin(time * 85 + i * 0.6) * (0.4 - (time - this.deathTime)) * 0.14;
        y += Math.cos(time * 74 + i * 0.5) * (0.4 - (time - this.deathTime)) * 0.1;
      }
      const point = this.toPixel({ x, y });
      if (state.phase === 'countdown') point.y += Math.sin(time * 3 + i * 0.15) * this.cell * 0.065;
      return point;
    });
    const angles = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
    const target = angles[state.direction];
    const difference = ((target - this.headAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.headAngle += difference * Math.min(1, dt * 17);
    // The drawing routine runs from the tapered tail to the living head.
    points.reverse();
    const head = points[points.length - 1];
    const ctx = this.ctx;
    ctx.save();
    if (dead) ctx.globalAlpha = 0.75;
    if (!wrapped) {
      this.drawSnake(points, this.headAngle, time, false, dead);
    } else {
      const clip = { x: this.offsetX - this.cell * 0.1, y: this.offsetY - this.cell * 0.1, right: this.offsetX + (COLS + 0.1) * this.cell, bottom: this.offsetY + (ROWS + 0.1) * this.cell };
      const minX = Math.min(...points.map((p) => p.x));
      const maxX = Math.max(...points.map((p) => p.x));
      const minY = Math.min(...points.map((p) => p.y));
      const maxY = Math.max(...points.map((p) => p.y));
      const tileW = COLS * this.cell;
      const tileH = ROWS * this.cell;
      const firstX = Math.floor((clip.x - this.cell - maxX) / tileW);
      const lastX = Math.ceil((clip.right + this.cell - minX) / tileW);
      const firstY = Math.floor((clip.y - this.cell - maxY) / tileH);
      const lastY = Math.ceil((clip.bottom + this.cell - minY) / tileH);
      ctx.save();
      ctx.beginPath();
      ctx.rect(clip.x, clip.y, clip.right - clip.x, clip.bottom - clip.y);
      ctx.clip();
      for (let xShift = firstX; xShift <= lastX; xShift++) {
        for (let yShift = firstY; yShift <= lastY; yShift++) {
          const dx = xShift * tileW;
          const dy = yShift * tileH;
          const translated = points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
          const visibleHead = head.x + dx > clip.x - this.cell && head.x + dx < clip.right + this.cell && head.y + dy > clip.y - this.cell && head.y + dy < clip.bottom + this.cell;
          this.drawSnake(translated, this.headAngle, time, false, dead, visibleHead);
        }
      }
      ctx.restore();
    }
    ctx.restore();
    if (dead && state.impactCell) {
      const point = this.toPixel(state.impactCell);
      ctx.strokeStyle = `rgba(248,161,108,${Math.max(0, 0.7 - (time - this.deathTime) * 0.5)})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(point.x - this.cell * 0.5, point.y - this.cell * 0.5, this.cell, this.cell);
    }
  }

  private drawSnake(points: Point[], angle: number, time: number, demo: boolean, dead: boolean, withHead = true) {
    const ctx = this.ctx;
    const c = this.cell;
    if (!points.length) return;
    const first = points[0];
    const last = points[points.length - 1];
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(172,128,226,0.28)';
    ctx.shadowBlur = c * 0.65;
    this.traceRoundedPath(points);
    ctx.strokeStyle = '#5c4476';
    ctx.lineWidth = c * (demo ? 0.94 : 0.86);
    ctx.stroke();
    ctx.shadowBlur = 0;
    const bodyGradient = ctx.createLinearGradient(first.x, first.y, last.x + 1, last.y + 1);
    bodyGradient.addColorStop(0, '#8665a8');
    bodyGradient.addColorStop(0.5, '#b69ad7');
    bodyGradient.addColorStop(1, '#c6ade7');
    this.traceRoundedPath(points);
    ctx.strokeStyle = bodyGradient;
    ctx.lineWidth = c * (demo ? 0.79 : 0.72);
    ctx.stroke();
    for (let i = 0; i < points.length - 1; i++) {
      const point = points[i];
      const taper = Math.min(1, 0.4 + (i / Math.max(1, points.length - 1)) * 1.4);
      const radius = c * 0.435 * taper * (demo ? 1.08 : 1);
      const gradient = ctx.createRadialGradient(point.x - radius * 0.32, point.y - radius * 0.4, radius * 0.04, point.x + radius * 0.13, point.y + radius * 0.2, radius * 1.12);
      gradient.addColorStop(0, i > points.length * 0.55 ? '#e3d3f5' : '#ccb4e5');
      gradient.addColorStop(0.55, '#bc9bd9');
      gradient.addColorStop(1, '#9975ba');
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, radius, radius * 0.93, angle, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.strokeStyle = 'rgba(109,79,143,0.38)';
      ctx.lineWidth = Math.max(0.8, c * 0.035);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(point.x - radius * 0.08, point.y - radius * 0.1, radius * 0.7, radius * 0.66, angle, Math.PI * 1.13, Math.PI * 1.76);
      ctx.strokeStyle = 'rgba(255,243,255,0.33)';
      ctx.lineWidth = Math.max(1, c * 0.045);
      ctx.stroke();
      if (i % 3 === 1 && i > 2) {
        ctx.beginPath();
        ctx.arc(point.x - radius * 0.13, point.y - radius * 0.15, c * 0.04, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,243,255,0.5)';
        ctx.fill();
      }
    }
    if (withHead) this.drawHead(last, angle, time, demo, dead);
    ctx.restore();
  }

  private drawHead(point: Point, angle: number, time: number, demo: boolean, dead: boolean) {
    const ctx = this.ctx;
    const c = this.cell * (demo ? 1.13 : 1);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(angle);
    const gradient = ctx.createLinearGradient(-c * 0.4, -c * 0.5, c * 0.5, c * 0.5);
    gradient.addColorStop(0, '#f0e6ff');
    gradient.addColorStop(0.45, '#d8c1ee');
    gradient.addColorStop(1, '#ac87cd');
    ctx.shadowColor = 'rgba(209,173,242,0.2)';
    ctx.shadowBlur = c * 0.4;
    ctx.beginPath();
    ctx.roundRect(-c * 0.58, -c * 0.49, c * 1.15, c * 0.98, c * 0.44);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1, c * 0.035);
    ctx.strokeStyle = '#b192cc';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-c * 0.08, -c * 0.31, c * 0.31, c * 0.1, -0.13, Math.PI, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,251,255,0.62)';
    ctx.lineWidth = c * 0.045;
    ctx.stroke();
    [-1, 1].forEach((side) => {
      const x = c * 0.16;
      const y = c * 0.22 * side;
      if (dead) {
        ctx.strokeStyle = '#46334f';
        ctx.lineWidth = c * 0.06;
        ctx.beginPath();
        ctx.moveTo(x - c * 0.085, y - c * 0.085); ctx.lineTo(x + c * 0.085, y + c * 0.085);
        ctx.moveTo(x + c * 0.085, y - c * 0.085); ctx.lineTo(x - c * 0.085, y + c * 0.085);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(x, y, c * 0.1, c * 0.125, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#292036';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + c * 0.025, y - c * 0.045, c * 0.03, 0, Math.PI * 2);
        ctx.fillStyle = '#fff4ff';
        ctx.fill();
      }
    });
    ctx.fillStyle = 'rgba(98,68,119,0.68)';
    [-1, 1].forEach((side) => {
      ctx.beginPath(); ctx.arc(c * 0.45, side * c * 0.12, c * 0.035, 0, Math.PI * 2); ctx.fill();
    });
    if (!dead && ((demo && Math.sin(time * 1.7) > 0.55) || (!demo && Math.sin(time * 1.2) > 0.91))) {
      ctx.strokeStyle = '#edb4c7';
      ctx.lineWidth = c * 0.075;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c * 0.52, 0); ctx.lineTo(c * 0.91, 0);
      ctx.moveTo(c * 0.91, 0); ctx.lineTo(c * 1.04, -c * 0.1);
      ctx.moveTo(c * 0.91, 0); ctx.lineTo(c * 1.04, c * 0.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawFood(cell: Cell, time: number) {
    const ctx = this.ctx;
    const point = this.toPixel(cell);
    const c = this.cell;
    const pulse = 1 + Math.sin(time * 3) * 0.085;
    ctx.save();
    ctx.translate(point.x, point.y + Math.sin(time * 2.1) * c * 0.07);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, c * 2.6);
    halo.addColorStop(0, 'rgba(248,149,87,0.3)');
    halo.addColorStop(0.35, 'rgba(244,127,79,0.12)');
    halo.addColorStop(1, 'rgba(244,127,79,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, c * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(245,161,105,0.22)';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([1, 4]);
    ctx.lineDashOffset = -time * 3;
    ctx.beginPath(); ctx.arc(0, 0, c * 1.13, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.rotate(Math.sin(time * 0.7) * 0.2 + 0.18);
    ctx.scale(pulse, pulse);
    const radius = c * 0.65;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 - Math.PI / 2;
      const r = i % 2 === 0 ? radius : radius * 0.27;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const gradient = ctx.createLinearGradient(-radius, -radius, radius, radius);
    gradient.addColorStop(0, '#ffe0aa');
    gradient.addColorStop(0.5, '#ffb078');
    gradient.addColorStop(1, '#e67b54');
    ctx.fillStyle = gradient;
    ctx.shadowColor = 'rgba(255,168,106,0.5)';
    ctx.shadowBlur = c * 0.45;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,222,178,0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.72); ctx.lineTo(0, radius * 0.72);
    ctx.moveTo(-radius * 0.72, 0); ctx.lineTo(radius * 0.72, 0);
    ctx.strokeStyle = 'rgba(255,240,202,0.4)';
    ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      const angle = time * 0.7 + i * (Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * c * 1.45, Math.sin(angle) * c * 1.45, c * 0.05, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,190,138,${0.35 + Math.sin(time * 2 + i) * 0.15})`;
      ctx.fill();
    }
    ctx.restore();
  }

  private drawEffects(dt: number) {
    const ctx = this.ctx;
    this.ripples = this.ripples.filter((ripple) => {
      ripple.life -= dt;
      if (ripple.life <= 0) return false;
      const progress = 1 - ripple.life / ripple.maxLife;
      ctx.globalAlpha = (1 - progress) * 0.5;
      ctx.strokeStyle = ripple.color;
      ctx.lineWidth = 1.5 * (1 - progress) + 0.3;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, Math.max(0.1, ripple.radius * progress), 0, Math.PI * 2);
      ctx.stroke();
      return true;
    });
    this.particles = this.particles.filter((particle) => {
      particle.life -= dt;
      if (particle.life <= 0) return false;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.pow(0.18, dt);
      particle.vy *= Math.pow(0.18, dt);
      ctx.globalAlpha = Math.min(1, particle.life / particle.maxLife * 1.5);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * Math.min(1, particle.life / particle.maxLife * 2), 0, Math.PI * 2);
      ctx.fill();
      return true;
    });
    this.labels = this.labels.filter((label) => {
      label.life -= dt;
      if (label.life <= 0) return false;
      const progress = 1.05 - label.life;
      ctx.globalAlpha = Math.min(1, label.life * 2);
      ctx.fillStyle = label.color;
      ctx.font = `600 ${Math.max(12, this.cell * 0.5)}px 'IBM Plex Mono', monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(label.text, label.x, label.y - this.cell * 1.1 - progress * this.cell * 1.2);
      return true;
    });
    ctx.globalAlpha = 1;
  }

  dispose() {
    this.disposed = true;
    this.particles = [];
    this.ripples = [];
    this.labels = [];
  }
}
