import { CELL, COLS, FIELD, ROWS, VIEW_H, VIEW_W, type Cell, type SnakeState } from "./core";
import { clamp, easeOutBack, lerp, rgba, type RGB, type Theme } from "./themes";

const TAU = Math.PI * 2;

export interface View {
  state: SnakeState;
  theme: Theme;
  time: number;
  dt: number;
  death: number;
  paused: boolean;
}

interface Particle {
  kind: "ember" | "spark" | "ring" | "text" | "streak";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: RGB;
  drag: number;
  grav: number;
  grow: number;
  text?: string;
}

interface Star {
  x: number;
  y: number;
  r: number;
  base: number;
  speed: number;
  phase: number;
  dim: number;
  hero: boolean;
}

const GOLD: RGB = [255, 208, 104];
const EMBER_STOPS: Array<[number, RGB]> = [
  [0.0, [255, 248, 222]],
  [0.06, [255, 222, 140]],
  [0.2, [255, 168, 74]],
  [0.42, [255, 104, 62]],
  [0.62, [224, 62, 92]],
  [0.8, [158, 52, 146]],
  [1.0, [96, 48, 140]],
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emberColor(u: number): RGB {
  const t = clamp(u, 0, 1);
  for (let i = 1; i < EMBER_STOPS.length; i++) {
    const [p1, c1] = EMBER_STOPS[i];
    const [p0, c0] = EMBER_STOPS[i - 1];
    if (t <= p1) {
      const k = (t - p0) / (p1 - p0);
      return [
        Math.round(lerp(c0[0], c1[0], k)),
        Math.round(lerp(c0[1], c1[1], k)),
        Math.round(lerp(c0[2], c1[2], k)),
      ];
    }
  }
  return EMBER_STOPS[EMBER_STOPS.length - 1][1];
}

function mixRgbLocal(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function rrPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const SKY_W = 960;
const SKY_H = 540;
const GLOW_SCALE = 0.16;

interface AuroraBand {
  y: number;
  amp: number;
  amp2: number;
  f1: number;
  f2: number;
  speed: number;
  height: number;
  phase: number;
  alpha: number;
}

const AURORA: AuroraBand[] = [
  { y: 0.15, amp: 44, amp2: 16, f1: 0.0042, f2: 0.0113, speed: 0.2, height: 250, phase: 0.0, alpha: 0.3 },
  { y: 0.24, amp: 58, amp2: 22, f1: 0.0031, f2: 0.0082, speed: -0.15, height: 320, phase: 2.1, alpha: 0.22 },
  { y: 0.36, amp: 34, amp2: 14, f1: 0.0055, f2: 0.0131, speed: 0.26, height: 230, phase: 4.2, alpha: 0.16 },
  { y: 0.09, amp: 26, amp2: 10, f1: 0.0067, f2: 0.017, speed: -0.22, height: 190, phase: 1.1, alpha: 0.13 },
];

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private sky: HTMLCanvasElement;
  private skyCtx: CanvasRenderingContext2D;
  private glow: HTMLCanvasElement;
  private glowCtx: CanvasRenderingContext2D;
  private stars: Star[] = [];
  private particles: Particle[] = [];
  private skyKey = "";
  private shake = 0;
  private flash = 0;
  private emberClock = 0;
  private vignette: CanvasGradient | null = null;

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D is not available");
    this.ctx = ctx;

    this.sky = document.createElement("canvas");
    this.sky.width = SKY_W;
    this.sky.height = SKY_H;
    this.skyCtx = this.sky.getContext("2d")!;

    this.glow = document.createElement("canvas");
    this.glow.width = VIEW_W * GLOW_SCALE;
    this.glow.height = VIEW_H * GLOW_SCALE;
    this.glowCtx = this.glow.getContext("2d")!;

    const rand = mulberry32(20240617);
    for (let i = 0; i < 300; i++) {
      const x = rand() * VIEW_W;
      const y = rand() * VIEW_H;
      const inside =
        x > FIELD.x + 12 && x < FIELD.x + FIELD.w - 12 && y > FIELD.y + 12 && y < FIELD.y + FIELD.h - 12;
      const hero = rand() < 0.07;
      this.stars.push({
        x,
        y,
        r: hero ? 2.2 + rand() * 1.1 : 0.9 + rand() * 1.1,
        base: hero ? 0.85 : 0.35 + rand() * 0.5,
        speed: 0.4 + rand() * 1.6,
        phase: rand() * TAU,
        dim: inside ? 1 : 0.42,
        hero,
      });
    }
  }

  /** Instantly redraw the sky cache (call after context loss or theme change). */
  private syncSky(theme: Theme): void {
    const q = (c: RGB) => `${Math.round(c[0] / 6)},${Math.round(c[1] / 6)},${Math.round(c[2] / 6)}`;
    const key = [q(theme.skyTop), q(theme.skyMid), q(theme.skyBottom), q(theme.nebulaA), q(theme.nebulaB), q(theme.sun), Math.round(theme.sunAmount * 24)].join("|");
    if (key === this.skyKey) return;
    this.skyKey = key;

    const g = this.skyCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, SKY_W, SKY_H);
    g.setTransform(SKY_W / VIEW_W, 0, 0, SKY_H / VIEW_H, 0, 0);

    const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, rgba(theme.skyTop));
    grad.addColorStop(0.5, rgba(theme.skyMid));
    grad.addColorStop(1, rgba(theme.skyBottom));
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);

    // Distant sun / horizon warmth.
    if (theme.sunAmount > 0.01) {
      const sy = VIEW_H * 1.04;
      const sg = g.createRadialGradient(VIEW_W * 0.5, sy, 0, VIEW_W * 0.5, sy, VIEW_H * 1.0);
      sg.addColorStop(0, rgba(theme.sun, 0.62 * theme.sunAmount));
      sg.addColorStop(0.35, rgba(theme.sun, 0.26 * theme.sunAmount));
      sg.addColorStop(1, rgba(theme.sun, 0));
      g.fillStyle = sg;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    // Nebula clouds.
    g.save();
    g.globalCompositeOperation = "lighter";
    const blobs: Array<[number, number, number, RGB, number]> = [
      [0.16, 0.24, 0.62, theme.nebulaA, 0.26],
      [0.82, 0.28, 0.55, theme.nebulaB, 0.2],
      [0.5, 0.78, 0.7, theme.nebulaA, 0.17],
      [0.95, 0.85, 0.45, theme.nebulaB, 0.18],
      [0.04, 0.74, 0.44, theme.nebulaB, 0.13],
      [0.62, 0.06, 0.36, theme.nebulaA, 0.16],
    ];
    for (const [bx, by, br, col, alpha] of blobs) {
      const cx = bx * VIEW_W;
      const cy = by * VIEW_H;
      const r = br * VIEW_W;
      const ng = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      ng.addColorStop(0, rgba(col, alpha));
      ng.addColorStop(0.45, rgba(col, alpha * 0.42));
      ng.addColorStop(1, rgba(col, 0));
      g.fillStyle = ng;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    g.restore();

    // The playfield is a window: everything outside of it falls into shadow.
    g.beginPath();
    g.rect(0, 0, VIEW_W, VIEW_H);
    rrPath(g, FIELD.x, FIELD.y, FIELD.w, FIELD.h, 30);
    g.fillStyle = "rgba(3,5,13,0.62)";
    g.fill("evenodd");

    // soft inner shadow so the window seems recessed into the sky
    g.save();
    g.beginPath();
    rrPath(g, FIELD.x, FIELD.y, FIELD.w, FIELD.h, 30);
    g.clip();
    const edge = 130;
    const sides: Array<[number, number, number, number, number, number, number, number]> = [
      [FIELD.x, FIELD.y, FIELD.x, FIELD.y + edge, FIELD.x, FIELD.y, 0, edge],
      [FIELD.x, FIELD.y + FIELD.h, FIELD.x, FIELD.y + FIELD.h - edge, FIELD.x, FIELD.y + FIELD.h - edge, 0, edge],
      [FIELD.x, FIELD.y, FIELD.x + edge, FIELD.y, FIELD.x, FIELD.y, edge, 0],
      [FIELD.x + FIELD.w, FIELD.y, FIELD.x + FIELD.w - edge, FIELD.y, FIELD.x + FIELD.w - edge, FIELD.y, edge, 0],
    ];
    for (const [x0, y0, x1, y1, rx, ry, w, h] of sides) {
      const sg = g.createLinearGradient(x0, y0, x1, y1);
      sg.addColorStop(0, "rgba(2,3,10,0.34)");
      sg.addColorStop(1, "rgba(2,3,10,0)");
      g.fillStyle = sg;
      g.fillRect(rx, ry, w || FIELD.w, h || FIELD.h);
    }
    g.restore();
  }

  frame(view: View, dt: number): void {
    const { ctx } = this;
    const theme = view.theme;
    this.syncSky(theme);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(this.sky, 0, 0, VIEW_W, VIEW_H);

    this.drawAurora(view.time, theme);
    this.drawStars(view.time, theme);

    const sh = this.shake;
    ctx.save();
    if (sh > 0.05) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);

    this.drawFieldFrame(theme);
    this.drawCellDots(theme);
    this.drawFood(view);
    this.drawBonus(view);
    this.drawSnake(view, dt);
    this.drawParticles(dt);
    ctx.restore();

    // Flash + cinematic vignette.
    if (this.flash > 0.002) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(255,224,186,${this.flash.toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }
    if (!this.vignette) {
      const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.34, VIEW_W / 2, VIEW_H / 2, VIEW_H * 1.0);
      vg.addColorStop(0, "rgba(2,3,10,0)");
      vg.addColorStop(0.72, "rgba(2,3,10,0.28)");
      vg.addColorStop(1, "rgba(2,3,10,0.72)");
      this.vignette = vg;
    }
    ctx.fillStyle = this.vignette;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    this.shake *= Math.exp(-9 * dt);
    if (this.shake < 0.03) this.shake = 0;
    this.flash *= Math.exp(-7 * dt);
    if (this.flash < 0.002) this.flash = 0;
  }

  private drawAurora(time: number, theme: Theme): void {
    const amount = theme.auroraAmount;
    if (amount < 0.02) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const b of AURORA) {
      const baseY = b.y * VIEW_H;
      const span = 42;
      ctx.beginPath();
      for (let x = -span; x <= VIEW_W + span; x += 32) {
        const y =
          baseY +
          b.amp * Math.sin(x * b.f1 + time * b.speed + b.phase) +
          b.amp2 * Math.sin(x * b.f2 - time * b.speed * 1.7 + b.phase * 1.7);
        if (x === -span) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(VIEW_W + span, baseY - b.height);
      ctx.lineTo(-span, baseY - b.height);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, baseY - b.height, 0, baseY + b.amp + b.amp2);
      grad.addColorStop(0, rgba(theme.aurora, 0));
      grad.addColorStop(0.55, rgba(theme.aurora, b.alpha * amount * 0.35));
      grad.addColorStop(1, rgba(theme.aurora, b.alpha * amount));
      ctx.fillStyle = grad;
      ctx.fill();

      // Bright lower hem of the curtain.
      ctx.beginPath();
      for (let x = -span; x <= VIEW_W + span; x += 32) {
        const y =
          baseY +
          b.amp * Math.sin(x * b.f1 + time * b.speed + b.phase) +
          b.amp2 * Math.sin(x * b.f2 - time * b.speed * 1.7 + b.phase * 1.7);
        if (x === -span) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(theme.aurora, 0.3 * amount * (b.alpha / 0.3));
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawStars(time: number, theme: Theme): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const col = theme.starColor;
    for (const s of this.stars) {
      const twinkle = 0.62 + 0.38 * Math.sin(time * s.speed + s.phase);
      const a = clamp(theme.starAlpha * s.base * twinkle * s.dim, 0, 1);
      if (a < 0.02) continue;
      if (s.hero) {
        const rr = s.r * 9;
        const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, rr);
        grad.addColorStop(0, rgba(col, a * 0.5));
        grad.addColorStop(0.4, rgba(col, a * 0.12));
        grad.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(s.x - rr, s.y - rr, rr * 2, rr * 2);
        ctx.fillStyle = rgba([255, 255, 255], a * 0.9);
        ctx.fillRect(s.x - s.r * 0.5, s.y - s.r * 0.5, s.r, s.r);
        ctx.fillStyle = rgba(col, a * 0.42);
        ctx.fillRect(s.x - s.r * 2.4, s.y - 0.6, s.r * 4.8, 1.2);
        ctx.fillRect(s.x - 0.6, s.y - s.r * 2.4, 1.2, s.r * 4.8);
      } else {
        ctx.fillStyle = rgba(col, a);
        const size = s.r * 1.7;
        ctx.fillRect(s.x - size / 2, s.y - size / 2, size, size);
      }
    }
    ctx.restore();
  }

  private drawFieldFrame(theme: Theme): void {
    const ctx = this.ctx;
    const { x, y, w, h } = FIELD;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const [lw, a] of [
      [18, 0.03],
      [10, 0.055],
      [5, 0.09],
    ] as Array<[number, number]>) {
      ctx.beginPath();
      rrPath(ctx, x, y, w, h, 30);
      ctx.lineWidth = lw;
      ctx.strokeStyle = rgba(theme.frame, a);
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    rrPath(ctx, x, y, w, h, 30);
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = rgba(theme.frame, 0.6);
    ctx.stroke();

    // Corner brackets and diamonds.
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const sx of [0, 1]) {
      for (const sy of [0, 1]) {
        const cx = sx ? x + w : x;
        const cy = sy ? y + h : y;
        const dx = sx ? -1 : 1;
        const dy = sy ? -1 : 1;
        const inset = 21;
        const len = 46;
        ctx.beginPath();
        ctx.moveTo(cx + dx * (inset + len), cy + dy * inset);
        ctx.lineTo(cx + dx * inset, cy + dy * inset);
        ctx.lineTo(cx + dx * inset, cy + dy * (inset + len));
        ctx.lineWidth = 2;
        ctx.strokeStyle = rgba(theme.frame, 0.42);
        ctx.stroke();

        ctx.save();
        ctx.translate(cx + dx * 10, cy + dy * 10);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = rgba(theme.frame, 0.72);
        ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
        ctx.restore();
      }
    }
    // Mid-edge ornaments.
    const marks: Array<[number, number]> = [
      [x + w / 2, y],
      [x + w / 2, y + h],
      [x, y + h / 2],
      [x + w, y + h / 2],
    ];
    for (const [mx, my] of marks) {
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = rgba(theme.frame, 0.5);
      ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawCellDots(theme: Theme): void {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let gy = 0; gy < ROWS; gy++) {
      for (let gx = 0; gx < COLS; gx++) {
        const px = FIELD.x + (gx + 0.5) * CELL;
        const py = FIELD.y + (gy + 0.5) * CELL;
        ctx.rect(px - 1.1, py - 1.1, 2.2, 2.2);
      }
    }
    ctx.fillStyle = rgba(theme.starColor, 0.11);
    ctx.fill();
  }

  private drawFood(view: View): void {
    const s = view.state;
    const f = s.food;
    if (!f) return;
    const age = clamp(f.age / 320, 0, 1);
    if (age <= 0) return;
    const scale = easeOutBack(age);
    const { x, y } = this.spot(f.x, f.y);
    this.drawSparkle(x, y, view.time, scale, s.food.age / 1000, view.theme.food, 25, 0.34);
  }

  private drawBonus(view: View): void {
    const b = view.state.bonus;
    if (!b) return;
    const { x, y } = this.spot(b.x, b.y);
    const t = view.time;
    const appear = clamp(b.age / 260, 0, 1);
    const frac = clamp(b.ttl / b.max, 0, 1);
    const ctx = this.ctx;

    // Warning pulse when it is about to vanish.
    const blink = frac < 0.28 ? 0.55 + 0.45 * Math.sin(t * 18) : 1;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 108 * appear);
    halo.addColorStop(0, rgba(GOLD, 0.44 * blink));
    halo.addColorStop(0.4, rgba(GOLD, 0.16 * blink));
    halo.addColorStop(1, rgba(GOLD, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(x - 110, y - 110, 220, 220);
    ctx.restore();

    this.drawSparkle(x, y, t, appear * (1 + 0.06 * Math.sin(t * 5.2)), b.age / 1000, GOLD, 37, 0.5, t * 0.8);

    ctx.save();
    ctx.globalAlpha = appear;
    ctx.beginPath();
    ctx.arc(x, y, 43, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.strokeStyle = rgba(GOLD, 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 43, 0, TAU);
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(GOLD, 0.16);
    ctx.stroke();
    ctx.restore();
  }

  /** Shared four-point star sprite for food and bonus stars. */
  private drawSparkle(
    x: number,
    y: number,
    time: number,
    scale: number,
    age: number,
    color: RGB,
    radius: number,
    glow: number,
    spinBase = 0
  ): void {
    const ctx = this.ctx;
    const pulse = 1 + 0.08 * Math.sin(time * 3.3 + x * 0.01);
    const R = radius * scale * pulse;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(x, y, 0, x, y, R * 3.1);
    halo.addColorStop(0, rgba(color, glow));
    halo.addColorStop(0.34, rgba(color, glow * 0.34));
    halo.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(x - R * 3.1, y - R * 3.1, R * 6.2, R * 6.2);

    const white: RGB = [255, 252, 238];
    const layers: Array<[number, number, string, number]> = [
      [0.52, 0.42, rgba(color, 0.55), spinBase + Math.PI / 4],
      [1.0, 1.0, rgba(white, 0.92), spinBase * 0.6 + time * 0.22],
    ];
    for (const [rMul, aMul, style, rot] of layers) {
      ctx.beginPath();
      const rr = R * rMul;
      const inner = rr * 0.2;
      for (let i = 0; i < 8; i++) {
        const ang = rot + (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? rr : inner;
        const px = x + Math.cos(ang) * rad;
        const py = y + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.globalAlpha = aMul;
      ctx.fillStyle = style;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1.6, R * 0.2), 0, TAU);
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.fill();
    ctx.restore();

    // Thin ring that fades as the star ages, hinting that it is alive.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, R * 1.18 + Math.sin(time * 2 + age) * 1.6), 0, TAU);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = rgba(color, 0.2);
    ctx.stroke();
    ctx.restore();
  }

  private spot(gx: number, gy: number): { x: number; y: number } {
    return { x: FIELD.x + (gx + 0.5) * CELL, y: FIELD.y + (gy + 0.5) * CELL };
  }

  private centerline(
    ctx: CanvasRenderingContext2D,
    pts: Array<{ x: number; y: number }>,
    upto = pts.length
  ): void {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < upto; i++) ctx.lineTo(pts[i].x, pts[i].y);
  }

  private drawSnake(view: View, dt: number): void {
    const s = view.state;
    const cells = s.cells;
    const n = cells.length;
    if (!n) return;
    const alpha = clamp(1 - view.death * 2.4, 0, 1);
    if (alpha <= 0.01) return;
    const ctx = this.ctx;
    const t = s.alive ? clamp(s.acc / s.stepMs, 0, 1) : 1;
    const time = view.time;

    // ---- interpolated cell centres
    const raw: Array<{ x: number; y: number; u: number }> = [];
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      const p = s.prev[i] ?? c;
      raw.push({
        x: FIELD.x + (p.x + (c.x - p.x) * t + 0.5) * CELL,
        y: FIELD.y + (p.y + (c.y - p.y) * t + 0.5) * CELL,
        u: n > 1 ? i / (n - 1) : 0,
      });
    }

    // ---- one Chaikin pass rounds every corner of the centreline
    let pts: Array<{ x: number; y: number; u: number }> = [raw[0]];
    for (let i = 0; i < n - 1; i++) {
      const a = raw[i];
      const b = raw[i + 1];
      if (i > 0)
        pts.push({
          x: a.x * 0.75 + b.x * 0.25,
          y: a.y * 0.75 + b.y * 0.25,
          u: a.u * 0.75 + b.u * 0.25,
        });
      pts.push({
        x: a.x * 0.25 + b.x * 0.75,
        y: a.y * 0.25 + b.y * 0.75,
        u: a.u * 0.25 + b.u * 0.75,
      });
    }
    pts.push(raw[n - 1]);
    if (pts.length > 72) {
      const thinned: typeof pts = [];
      for (let i = 0; i < pts.length; i += 2) thinned.push(pts[i]);
      if (thinned[thinned.length - 1] !== pts[pts.length - 1]) thinned.push(pts[pts.length - 1]);
      pts = thinned;
    }
    const m = pts.length;

    // ---- radius + normal per point
    const rad = new Float32Array(m);
    const nrx = new Float32Array(m);
    const nry = new Float32Array(m);
    for (let i = 0; i < m; i++) {
      const u = pts[i].u;
      let r = CELL * 0.445 * (1 - 0.62 * Math.pow(u, 1.35));
      r *= 1 + 0.028 * Math.sin(time * 6.2 - u * 14);
      rad[i] = r;
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(m - 1, i + 1)];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      nrx[i] = -dy;
      nry[i] = dx;
    }

    const head = pts[0];
    const back = pts[Math.min(m - 1, 2)];
    let hdx = head.x - back.x;
    let hdy = head.y - back.y;
    const hl = Math.hypot(hdx, hdy) || 1;
    hdx /= hl;
    hdy /= hl;

    // ---- bloom into the quarter-res buffer, then add it back
    const g = this.glowCtx;
    const gw = this.glow.width;
    const gh = this.glow.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, gw, gh);
    g.setTransform(GLOW_SCALE, 0, 0, GLOW_SCALE, 0, 0);
    g.lineJoin = "round";
    g.lineCap = "round";
    const gp = pts.map((p) => ({ x: p.x, y: p.y }));
    this.centerline(g, gp);
    g.lineWidth = CELL * 1.25;
    g.strokeStyle = "rgba(255,104,40,0.42)";
    g.stroke();
    g.lineWidth = CELL * 0.6;
    g.strokeStyle = "rgba(255,196,120,0.6)";
    g.stroke();
    g.lineWidth = CELL * 0.22;
    g.strokeStyle = "rgba(255,240,210,0.85)";
    g.stroke();
    const hgw = g.createRadialGradient(head.x, head.y, 0, head.x, head.y, 128);
    hgw.addColorStop(0, "rgba(255,214,150,0.85)");
    hgw.addColorStop(0.4, "rgba(255,150,70,0.34)");
    hgw.addColorStop(1, "rgba(255,120,50,0)");
    g.fillStyle = hgw;
    g.fillRect(head.x - 128, head.y - 128, 256, 256);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.5 * alpha;
    ctx.drawImage(this.glow, 0, 0, VIEW_W, VIEW_H);
    ctx.restore();

    // ---- body: a single smooth tube, clipped so the gradient can be painted inside
    const outline = (): void => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x + nrx[0] * rad[0], pts[0].y + nry[0] * rad[0]);
      for (let i = 1; i < m; i++) ctx.lineTo(pts[i].x + nrx[i] * rad[i], pts[i].y + nry[i] * rad[i]);
      // tail cap
      const tl = pts[m - 1];
      const tb = pts[Math.max(0, m - 2)];
      let tx = tl.x - tb.x;
      let ty = tl.y - tb.y;
      const tlen = Math.hypot(tx, ty) || 1;
      tx /= tlen;
      ty /= tlen;
      ctx.quadraticCurveTo(
        tl.x + tx * rad[m - 1] * 1.25,
        tl.y + ty * rad[m - 1] * 1.25,
        tl.x - nrx[m - 1] * rad[m - 1],
        tl.y - nry[m - 1] * rad[m - 1]
      );
      for (let i = m - 2; i >= 0; i--) ctx.lineTo(pts[i].x - nrx[i] * rad[i], pts[i].y - nry[i] * rad[i]);
      // head cap (hidden beneath the head itself)
      ctx.quadraticCurveTo(head.x + hdx * rad[0] * 1.1, head.y + hdy * rad[0] * 1.1, pts[0].x + nrx[0] * rad[0], pts[0].y + nry[0] * rad[0]);
      ctx.closePath();
    };

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.save();
    outline();
    ctx.clip();

    ctx.fillStyle = rgba(emberColor(1), 1);
    ctx.fillRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 0; i < m - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const u = (a.u + b.u) * 0.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineWidth = CELL * 1.6;
      ctx.strokeStyle = rgba(emberColor(0.2 + 0.8 * u), 1);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < m - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const r = (rad[i] + rad[i + 1]) * 0.5;
      const u = (a.u + b.u) * 0.5;
      // broad gloss along one flank
      ctx.beginPath();
      ctx.moveTo(a.x - nrx[i] * r * 0.46, a.y - nry[i] * r * 0.46);
      ctx.lineTo(b.x - nrx[i + 1] * r * 0.46, b.y - nry[i + 1] * r * 0.46);
      ctx.lineWidth = r * 0.44;
      ctx.strokeStyle = rgba(mixRgbLocal(emberColor(0.2 + 0.8 * u), [255, 214, 158], 0.45), 0.13);
      ctx.stroke();
      // hairline specular
      ctx.beginPath();
      ctx.moveTo(a.x - nrx[i] * r * 0.7, a.y - nry[i] * r * 0.7);
      ctx.lineTo(b.x - nrx[i + 1] * r * 0.7, b.y - nry[i + 1] * r * 0.7);
      ctx.lineWidth = r * 0.14;
      ctx.strokeStyle = `rgba(255,244,216,${(0.22 - 0.12 * u).toFixed(3)})`;
      ctx.stroke();
      // cool rim on the far flank
      ctx.beginPath();
      ctx.moveTo(a.x + nrx[i] * r * 0.82, a.y + nry[i] * r * 0.82);
      ctx.lineTo(b.x + nrx[i + 1] * r * 0.82, b.y + nry[i + 1] * r * 0.82);
      ctx.lineWidth = r * 0.22;
      ctx.strokeStyle = rgba(mixRgbLocal(emberColor(0.2 + 0.8 * u), [56, 22, 84], 0.68), 0.42);
      ctx.stroke();
    }

    // slow pulses of light travelling up the spine
    ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < 3; k++) {
      const pos = ((time * 0.32 + k / 3) % 1) * (m - 1);
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const i0 = Math.min(m - 2, idx);
      const px = pts[i0].x + (pts[i0 + 1].x - pts[i0].x) * frac;
      const py = pts[i0].y + (pts[i0 + 1].y - pts[i0].y) * frac;
      const rr = rad[i0] * 2.4;
      const pg = ctx.createRadialGradient(px, py, 0, px, py, rr);
      pg.addColorStop(0, "rgba(255,236,190,0.3)");
      pg.addColorStop(0.5, "rgba(255,180,110,0.1)");
      pg.addColorStop(1, "rgba(255,150,80,0)");
      ctx.fillStyle = pg;
      ctx.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }

    // faint scale rings
    ctx.globalCompositeOperation = "source-over";
    if (rad[0] > 14) {
      for (let i = 1; i < m; i++) {
        const p = pts[i];
        const r = rad[i];
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r * 0.86, r * 0.66, Math.atan2(nry[i], nrx[i]) + Math.PI / 2, 0, Math.PI);
        ctx.lineWidth = 1;
        ctx.strokeStyle = `rgba(64,18,48,${(0.06 + 0.07 * p.u).toFixed(3)})`;
        ctx.stroke();
      }
    }
    ctx.restore();

    // rim: a dark contour first, then a hairline of light just inside it
    ctx.save();
    outline();
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = "rgba(28,8,34,0.3)";
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(255,238,200,0.2)";
    ctx.stroke();
    ctx.restore();

    // ---- head
    const r0 = rad[0] * 1.03;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(head.x, head.y);
    ctx.rotate(Math.atan2(hdy, hdx));

    const headPath = (sc: number): void => {
      ctx.beginPath();
      ctx.moveTo(r0 * 1.62 * sc, 0);
      ctx.bezierCurveTo(r0 * 1.6 * sc, r0 * 0.4 * sc, r0 * 1.02 * sc, r0 * 0.76 * sc, r0 * 0.34 * sc, r0 * 0.82 * sc);
      ctx.bezierCurveTo(-r0 * 0.46 * sc, r0 * 0.9 * sc, -r0 * 1.0 * sc, r0 * 0.6 * sc, -r0 * 1.0 * sc, 0);
      ctx.bezierCurveTo(-r0 * 1.0 * sc, -r0 * 0.6 * sc, -r0 * 0.46 * sc, -r0 * 0.9 * sc, r0 * 0.34 * sc, -r0 * 0.82 * sc);
      ctx.bezierCurveTo(r0 * 1.02 * sc, -r0 * 0.76 * sc, r0 * 1.6 * sc, -r0 * 0.4 * sc, r0 * 1.62 * sc, 0);
      ctx.closePath();
    };

    // flicking tongue
    const flick = Math.sin(time * 2.6);
    if (s.alive && flick > 0.74) {
      const out = (flick - 0.74) / 0.26;
      const len = r0 * (0.55 + 0.85 * out);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(255,120,130,0.85)";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(r0 * 1.2, 0);
      ctx.lineTo(r0 * 1.2 + len * 0.62, 0);
      ctx.moveTo(r0 * 1.2 + len * 0.62, 0);
      ctx.lineTo(r0 * 1.2 + len, -len * 0.34);
      ctx.moveTo(r0 * 1.2 + len * 0.62, 0);
      ctx.lineTo(r0 * 1.2 + len, len * 0.34);
      ctx.stroke();
      ctx.restore();
    }

    // swept-back flames as a crest
    ctx.save();
    for (const pass of [0, 1]) {
      for (const side of [-1, 1]) {
        const wob = 0.88 + 0.12 * Math.sin(time * 6.4 + side * 1.3);
        const reach = pass === 0 ? 3.5 : 2.5;
        const tipX = -r0 * (reach + 0.35 * Math.sin(time * 4.9 + side * 1.4));
        const tipY = side * r0 * 1.55 * wob * (pass === 0 ? 1.06 : 0.86);
        ctx.beginPath();
        ctx.moveTo(r0 * 0.1, side * r0 * 0.5);
        ctx.quadraticCurveTo(-r0 * 1.0, side * r0 * 1.15, tipX, tipY);
        ctx.quadraticCurveTo(-r0 * 1.15, side * r0 * 0.42, -r0 * 0.5, side * r0 * 0.1);
        ctx.closePath();
        const fg = ctx.createLinearGradient(r0 * 0.1, side * r0 * 0.4, tipX, tipY);
        if (pass === 0) {
          fg.addColorStop(0, "rgba(255,150,120,0.6)");
          fg.addColorStop(0.45, "rgba(226,62,120,0.42)");
          fg.addColorStop(1, "rgba(150,44,150,0)");
        } else {
          fg.addColorStop(0, "rgba(255,214,142,0.78)");
          fg.addColorStop(0.5, "rgba(255,140,80,0.46)");
          fg.addColorStop(1, "rgba(255,96,70,0)");
        }
        ctx.fillStyle = fg;
        ctx.fill();
      }
    }
    ctx.restore();

    // head silhouette
    ctx.save();
    ctx.translate(0, r0 * 0.13);
    headPath(1.06);
    ctx.fillStyle = "rgba(26,8,30,0.3)";
    ctx.fill();
    ctx.restore();

    const hgrad = ctx.createLinearGradient(r0 * 1.6, 0, -r0, 0);
    hgrad.addColorStop(0, rgba(mixRgbLocal(emberColor(0.2), [255, 244, 210], 0.22), 1));
    hgrad.addColorStop(0.34, rgba(emberColor(0.24), 1));
    hgrad.addColorStop(0.72, rgba(emberColor(0.32), 1));
    hgrad.addColorStop(1, rgba(emberColor(0.42), 1));
    headPath(1);
    ctx.fillStyle = hgrad;
    ctx.fill();

    ctx.save();
    headPath(1);
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    const sheen = ctx.createLinearGradient(0, -r0, 0, r0);
    sheen.addColorStop(0, "rgba(255,242,206,0.26)");
    sheen.addColorStop(0.42, "rgba(255,214,164,0.05)");
    sheen.addColorStop(1, "rgba(88,16,58,0.3)");
    ctx.fillStyle = sheen;
    ctx.fillRect(-r0 * 1.2, -r0 * 1.2, r0 * 2.8, r0 * 2.4);
    ctx.restore();

    // brow ridges and eyes
    for (const side of [-1, 1]) {
      const ex = r0 * 0.62;
      const ey = side * r0 * 0.4;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(side * 0.42);
      ctx.beginPath();
      ctx.ellipse(0, 0, r0 * 0.235, r0 * 0.135, 0, 0, TAU);
      ctx.fillStyle = "rgba(24,6,20,0.95)";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r0 * 0.06, -r0 * 0.01, r0 * 0.1, r0 * 0.065, 0, 0, TAU);
      ctx.fillStyle = "rgba(255,246,212,0.97)";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r0 * 0.075, 0, r0 * 0.036, r0 * 0.05, 0, 0, TAU);
      ctx.fillStyle = "rgba(22,6,18,0.92)";
      ctx.fill();
      ctx.restore();

      // nostril
      ctx.beginPath();
      ctx.ellipse(r0 * 1.34, side * r0 * 0.17, r0 * 0.035, r0 * 0.028, 0, 0, TAU);
      ctx.fillStyle = "rgba(70,24,40,0.55)";
      ctx.fill();
    }

    // mouth line
    ctx.beginPath();
    ctx.moveTo(r0 * 1.5, r0 * 0.05);
    ctx.quadraticCurveTo(r0 * 1.05, r0 * 0.36, r0 * 0.5, r0 * 0.36);
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(84,26,44,0.5)";
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // ---- drifting embers from the tail
    if (s.alive && alpha > 0.5) {
      this.emberClock += dt;
      const interval = 0.055;
      while (this.emberClock > interval) {
        this.emberClock -= interval;
        const tail = pts[m - 1];
        if (this.particles.length < 420) {
          this.particles.push({
            kind: "ember",
            x: tail.x + (Math.random() - 0.5) * 8,
            y: tail.y + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 20,
            vy: -8 - Math.random() * 22,
            life: 0.45 + Math.random() * 0.4,
            max: 0.9,
            size: 1.1 + Math.random() * 1.7,
            color: emberColor(0.72 + Math.random() * 0.28),
            drag: 1.6,
            grav: -6,
            grow: 0,
          });
        }
      }
    }
  }

  // ------------------------------------------------------------ effects API

  shakeBy(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  flashBy(amount: number): void {
    this.flash = Math.max(this.flash, amount);
  }

  burstEat(cell: Cell, theme: Theme, chain: number, bonus: boolean, gained: number): void {
    const { x, y } = this.spot(cell.x, cell.y);
    const color = bonus ? GOLD : theme.food;
    const ringR = bonus ? 70 : 52;
    this.particles.push({
      kind: "ring",
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0.55,
      max: 0.55,
      size: 18,
      color,
      drag: 0,
      grav: 0,
      grow: ringR,
    });
    const count = bonus ? 30 : 16;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * TAU;
      const sp = 60 + Math.random() * (bonus ? 300 : 170);
      this.particles.push({
        kind: bonus ? "streak" : "spark",
        x: x + Math.cos(ang) * 4,
        y: y + Math.sin(ang) * 4,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 20,
        life: 0.35 + Math.random() * 0.5,
        max: 0.85,
        size: 1.4 + Math.random() * (bonus ? 2.8 : 1.8),
        color: bonus ? GOLD : [255, 230, 176],
        drag: 2.4,
        grav: 40,
        grow: 0,
      });
    }
    this.particles.push({
      kind: "text",
      x,
      y: y - 18,
      vx: 0,
      vy: -48,
      life: 0.95,
      max: 0.95,
      size: bonus ? 38 : chain > 1 ? 32 : 27,
      color: bonus ? GOLD : [255, 236, 196],
      drag: 1.2,
      grav: 0,
      grow: 0,
      text: `+${gained}${chain > 1 && !bonus ? ` ×${chain}` : ""}`,
    });
  }

  /** Shatter the serpent into embers. */
  explode(state: SnakeState): void {
    const n = state.cells.length;
    for (let i = 0; i < n; i++) {
      const c = state.cells[i];
      const { x, y } = this.spot(c.x, c.y);
      const u = n > 1 ? i / (n - 1) : 0;
      const col = emberColor(u);
      const pieces = i === 0 ? 8 : 3;
      for (let k = 0; k < pieces; k++) {
        const ang = Math.random() * TAU;
        const sp = 40 + Math.random() * (i === 0 ? 420 : 260);
        this.particles.push({
          kind: Math.random() < 0.45 ? "streak" : "ember",
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 30,
          life: 0.6 + Math.random() * 1.1,
          max: 1.7,
          size: 2 + Math.random() * 4.5,
          color: col,
          drag: 1.5,
          grav: -16,
          grow: 0,
        });
      }
    }
    this.particles.push({
      kind: "ring",
      x: this.spot(state.cells[0].x, state.cells[0].y).x,
      y: this.spot(state.cells[0].x, state.cells[0].y).y,
      vx: 0,
      vy: 0,
      life: 0.7,
      max: 0.7,
      size: 24,
      color: [255, 196, 130],
      drag: 0,
      grav: 0,
      grow: 260,
    });
  }

  /** A soft shower of sparks when a new chapter of the night begins. */
  chapterBurst(theme: Theme): void {
    for (let i = 0; i < 46; i++) {
      const x = FIELD.x + Math.random() * FIELD.w;
      const y = FIELD.y + FIELD.h * (0.1 + Math.random() * 0.5);
      this.particles.push({
        kind: "ember",
        x,
        y,
        vx: (Math.random() - 0.5) * 26,
        vy: 30 + Math.random() * 70,
        life: 1.2 + Math.random() * 1.2,
        max: 2.4,
        size: 1.6 + Math.random() * 3,
        color: i % 3 === 0 ? theme.frame : theme.starColor,
        drag: 0.3,
        grav: 12,
        grow: 0,
      });
    }
  }

  private drawParticles(dt: number): void {
    const ctx = this.ctx;
    const alive: Particle[] = [];
    ctx.save();
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx -= p.vx * p.drag * dt;
      p.vy -= p.vy * p.drag * dt;
      p.vy += p.grav * dt;
      alive.push(p);

      const f = clamp(p.life / p.max, 0, 1);
      if (p.kind === "ember" || p.kind === "spark") {
        ctx.globalCompositeOperation = "lighter";
        const a = p.kind === "spark" ? f : Math.pow(f, 1.4);
        ctx.fillStyle = rgba(p.color, a * 0.9);
        const s = p.size * (0.5 + 0.5 * f);
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, 0, TAU);
        ctx.fill();
        if (s > 3) {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 3.4);
          g.addColorStop(0, rgba(p.color, a * 0.35));
          g.addColorStop(1, rgba(p.color, 0));
          ctx.fillStyle = g;
          ctx.fillRect(p.x - s * 3.4, p.y - s * 3.4, s * 6.8, s * 6.8);
        }
      } else if (p.kind === "streak") {
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = rgba(p.color, f * 0.85);
        ctx.lineWidth = p.size;
        ctx.lineCap = "round";
        const len = clamp(Math.hypot(p.vx, p.vy) * 0.045, 4, 34);
        const l = Math.hypot(p.vx, p.vy) || 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - (p.vx / l) * len, p.y - (p.vy / l) * len);
        ctx.stroke();
      } else if (p.kind === "ring") {
        ctx.globalCompositeOperation = "lighter";
        const r = p.size + p.grow * (1 - f) * (1 - f);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.lineWidth = 1.2 + 3.4 * f * f;
        ctx.strokeStyle = rgba(p.color, f * 0.6);
        ctx.stroke();
      } else if (p.kind === "text" && p.text) {
        ctx.globalCompositeOperation = "source-over";
        const a = clamp(f * 1.6, 0, 1);
        ctx.font = `600 ${p.size}px Jost, ui-sans-serif, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = `rgba(6,6,16,${0.55 * a})`;
        ctx.fillText(p.text, p.x + 1.5, p.y + 2);
        ctx.fillStyle = rgba(p.color, a);
        ctx.fillText(p.text, p.x, p.y);
      }
    }
    ctx.restore();
    this.particles = alive;
  }
}
