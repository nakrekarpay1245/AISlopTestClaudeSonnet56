import { GRID_H, GRID_W, FOOD_PROFILE, type SnakeGame } from "./engine";
import type { Food } from "./types";

const TAU = Math.PI * 2;

function hsl(h: number, s: number, l: number, a = 1) {
  return `hsla(${h}, ${s}%, ${l}%, ${a})`;
}

export interface RenderOpts {
  time: number;
  showGrid: boolean;
}

/**
 * Canvas renderer.
 *
 * Performance notes: everything that does not change between frames
 * (backdrop gradient, starfield, grid, floor glow, vignette, scanlines) is
 * pre-rendered into an offscreen canvas and blitted. Only moving elements are
 * drawn per frame, which keeps the frame cost low even at 1920x1080.
 */
export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private game: SnakeGame | null = null;

  /** Cached static layers */
  private bgCanvas: HTMLCanvasElement | null = null;
  private floorCanvas: HTMLCanvasElement | null = null;
  private lastBoardKey = "";

  constructor(private canvas: HTMLCanvasElement) {
    const c = canvas.getContext("2d", { alpha: false });
    if (!c) throw new Error("2D context unavailable");
    this.ctx = c;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.w = Math.max(1, Math.floor(rect.width));
    this.h = Math.max(1, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.bgCanvas = null;
    this.floorCanvas = null;
    this.lastBoardKey = "";
  }

  /**
   * Board fills the viewport. The grid is 28x20 but we letterbox the *aspect*
   * by expanding the cells: the play area keeps its ratio and is centred, with
   * a small margin so the frame and corner brackets stay visible.
   */
  cellSize() {
    const margin = 26;
    const cw = (this.w - margin * 2) / GRID_W;
    const ch = (this.h - margin * 2) / GRID_H;
    return Math.min(cw, ch);
  }

  private boardOrigin() {
    const cs = this.cellSize();
    return {
      ox: Math.floor((this.w - cs * GRID_W) / 2),
      oy: Math.floor((this.h - cs * GRID_H) / 2),
      cs,
    };
  }

  private makeLayer(w: number, h: number): {
    cv: HTMLCanvasElement;
    c: CanvasRenderingContext2D;
  } {
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.floor(w));
    cv.height = Math.max(1, Math.floor(h));
    const c = cv.getContext("2d")!;
    c.scale(this.dpr, this.dpr);
    return { cv, c };
  }

  // ------------------------------------------------------------ static bg

  private buildBackdrop() {
    const { w, h } = this;
    const { cv, c } = this.makeLayer(w, h);

    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#05060f");
    g.addColorStop(0.5, "#070a1a");
    g.addColorStop(1, "#03040b");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    // nebula blobs
    const blobs = [
      { x: 0.22, y: 0.28, h: 205, s: 60 },
      { x: 0.82, y: 0.7, h: 300, s: 55 },
      { x: 0.55, y: 0.15, h: 165, s: 45 },
    ];
    c.globalCompositeOperation = "lighter";
    blobs.forEach((b, i) => {
      const px = b.x * w;
      const py = b.y * h;
      const r = Math.max(w, h) * (0.32 + i * 0.08);
      const rg = c.createRadialGradient(px, py, 0, px, py, r);
      rg.addColorStop(0, hsl(b.h, b.s, 22, 0.2));
      rg.addColorStop(1, hsl(b.h, b.s, 10, 0));
      c.fillStyle = rg;
      c.fillRect(0, 0, w, h);
    });
    c.globalCompositeOperation = "source-over";

    // starfield
    for (let i = 0; i < 120; i++) {
      const sx = ((i * 9301 + 49297) % 233280) / 233280;
      const sy = ((i * 4523 + 12345) % 233280) / 233280;
      const size = i % 9 === 0 ? 2 : 1;
      c.fillStyle = hsl(200, 60, 80, 0.22);
      c.fillRect(sx * w, sy * h, size, size);
    }

    this.bgCanvas = cv;
  }

  /** Floor + grid + vignette + scanlines, all static. */
  private buildFloor(showGrid: boolean) {
    const { ox, oy, cs } = this.boardOrigin();
    const { cv, c } = this.makeLayer(this.w, this.h);
    const bw = cs * GRID_W;
    const bh = cs * GRID_H;

    // floor glow
    const g = c.createRadialGradient(
      ox + bw / 2,
      oy + bh / 2,
      0,
      ox + bw / 2,
      oy + bh / 2,
      bw * 0.72,
    );
    g.addColorStop(0, hsl(210, 80, 13, 0.6));
    g.addColorStop(1, hsl(220, 70, 4, 0.92));
    c.fillStyle = g;
    c.fillRect(ox, oy, bw, bh);

    if (showGrid) {
      c.strokeStyle = hsl(200, 60, 50, 0.075);
      c.lineWidth = 1;
      c.beginPath();
      for (let x = 1; x < GRID_W; x++) {
        c.moveTo(ox + x * cs, oy);
        c.lineTo(ox + x * cs, oy + bh);
      }
      for (let y = 1; y < GRID_H; y++) {
        c.moveTo(ox, oy + y * cs);
        c.lineTo(ox + bw, oy + y * cs);
      }
      c.stroke();
    }

    // vignette
    const vg = c.createRadialGradient(
      this.w / 2,
      this.h / 2,
      Math.min(this.w, this.h) * 0.3,
      this.w / 2,
      this.h / 2,
      Math.max(this.w, this.h) * 0.76,
    );
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.74)");
    c.fillStyle = vg;
    c.fillRect(0, 0, this.w, this.h);

    // scanlines
    c.globalAlpha = 0.05;
    c.fillStyle = "#000";
    for (let y = 0; y < this.h; y += 3) c.fillRect(0, y, this.w, 1.5);
    c.globalAlpha = 1;

    this.floorCanvas = cv;
  }

  // ---------------------------------------------------------------- render

  render(game: SnakeGame, opts: RenderOpts) {
    this.game = game;
    const ctx = this.ctx;
    const { ox, oy, cs } = this.boardOrigin();
    const t = opts.time;
    const s = game.state;

    if (!this.bgCanvas) this.buildBackdrop();

    const boardKey = `${this.w}x${this.h}x${cs}x${ox}x${oy}x${opts.showGrid}`;
    if (!this.floorCanvas || this.lastBoardKey !== boardKey) {
      this.buildFloor(opts.showGrid);
      this.lastBoardKey = boardKey;
    }

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // backdrop
    ctx.drawImage(this.bgCanvas!, 0, 0, this.w, this.h);

    // screen shake
    let shakeX = 0;
    let shakeY = 0;
    if (s.shake > 0) {
      const m = s.shake * s.shake * 13;
      shakeX = (Math.random() - 0.5) * m;
      shakeY = (Math.random() - 0.5) * m;
    }
    ctx.translate(shakeX, shakeY);

    // floor layer
    ctx.drawImage(this.floorCanvas!, 0, 0, this.w, this.h);

    // ---- board content, clipped to the arena
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, cs * GRID_W, cs * GRID_H);
    ctx.clip();

    this.drawFrame(ctx, ox, oy, cs, t);
    this.drawWalls(ctx, ox, oy, cs, t);
    if (s.gate) this.drawGate(ctx, ox, oy, cs, t);
    this.drawTrails(ctx, ox, oy, cs);
    this.drawFood(ctx, ox, oy, cs, s.food, t);
    if (s.bonusFood) this.drawFood(ctx, ox, oy, cs, s.bonusFood, t);
    this.drawSnake(ctx, ox, oy, cs, game, t);
    this.drawPops(ctx, ox, oy, cs);

    ctx.restore();

    // rolling scan band (cheap, animated)
    this.drawScanBand(ctx, t);

    ctx.restore();
  }

  // ------------------------------------------------------------ board bits

  private drawFrame(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    cs: number,
    t: number,
  ) {
    const bw = cs * GRID_W;
    const bh = cs * GRID_H;
    ctx.save();
    ctx.strokeStyle = hsl(190, 100, 58, 0.8);
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - 1, oy - 1, bw + 2, bh + 2);
    ctx.restore();

    // corner brackets
    const L = Math.min(28, cs * 1.7);
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.save();
    ctx.strokeStyle = hsl(190, 100, 70, 0.95);
    ctx.lineWidth = 3;
    ctx.lineCap = "square";
    ctx.globalAlpha = 0.45 + pulse * 0.55;
    const corners: [number, number, number, number][] = [
      [ox - 7, oy - 7, 1, 1],
      [ox + bw + 7, oy - 7, -1, 1],
      [ox - 7, oy + bh + 7, 1, -1],
      [ox + bw + 7, oy + bh + 7, -1, -1],
    ];
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of corners) {
      ctx.moveTo(cx + dx * L, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * L);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawWalls(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    cs: number,
    t: number,
  ) {
    const grid = this.game?.state.grid;
    if (!grid) return;

    // Draw the barrier as a continuous surface: fill every wall cell fully so
    // the boundary reads as one solid neon wall rather than floating tiles.
    const solid = new Path2D();
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (grid[x + y * GRID_W] !== 1) continue;
        solid.rect(ox + x * cs, oy + y * cs, cs, cs);
      }
    }

    ctx.save();
    // dark core with a magenta inner bloom
    ctx.fillStyle = hsl(330, 75, 14, 0.96);
    ctx.fill(solid);

    ctx.shadowBlur = 20;
    ctx.shadowColor = hsl(330, 100, 60, 0.85);
    ctx.strokeStyle = hsl(330, 100, 60, 0.9);
    ctx.lineWidth = Math.max(1.5, cs * 0.075);
    ctx.stroke(solid);
    ctx.shadowBlur = 0;

    // bright animated rim tracing the inner edge of the barrier
    const rim = new Path2D();
    const pulse = 0.55 + 0.45 * Math.sin(t * 2.2);
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        if (grid[x + y * GRID_W] !== 1) continue;
        const px = ox + x * cs;
        const py = oy + y * cs;
        // only draw edges that border an open cell
        if (
          y === 0 ||
          grid[x + (y - 1) * GRID_W] !== 1
        )
          rim.moveTo(px, py + cs);
        if (y === GRID_H - 1 || grid[x + (y + 1) * GRID_W] !== 1)
          rim.moveTo(px, py);
        if (x === 0 || grid[x - 1 + y * GRID_W] !== 1)
          rim.moveTo(px + cs, py);
        if (x === GRID_W - 1 || grid[x + 1 + y * GRID_W] !== 1)
          rim.moveTo(px, py);
      }
    }
    ctx.globalAlpha = 0.4 + pulse * 0.5;
    ctx.strokeStyle = hsl(348, 100, 74, 1);
    ctx.lineWidth = Math.max(1.5, cs * 0.085);
    ctx.stroke(rim);
    ctx.restore();
  }

  private drawGate(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    cs: number,
    t: number,
  ) {
    const g = this.game?.state.gate;
    if (!g) return;
    const px = ox + g.x * cs;
    const py = oy + g.y * cs;
    ctx.save();
    ctx.translate(px + cs / 2, py + cs / 2);
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = hsl(285, 100, 62, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.4, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = hsl(300, 100, 70, 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.56, t * 2, t * 2 + 3.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.56, t * 2 + Math.PI, t * 2 + Math.PI + 3.6);
    ctx.stroke();
    ctx.restore();
  }

  private drawFood(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    cs: number,
    food: Food,
    t: number,
  ) {
    const p = FOOD_PROFILE[food.kind];
    const cx = ox + (food.x + 0.5) * cs;
    const cy = oy + (food.y + 0.5) * cs;
    const bob = Math.sin(t * 3 + food.phase) * cs * 0.07;
    const ttlPulse =
      food.ttl > 0 && food.ttl < 8 ? 0.5 + 0.5 * Math.sin(t * 12) : 1;

    ctx.save();
    ctx.translate(cx, cy + bob);

    // glow
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = hsl(p.hue, 100, 58, 0.22 * ttlPulse);
    ctx.beginPath();
    ctx.arc(0, 0, cs * 0.95, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";

    // diamond
    const r = cs * 0.3;
    ctx.rotate(t * 1.1 + food.phase);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r * 1.25);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fillStyle = hsl(p.hue, 100, 56, 0.97);
    ctx.shadowBlur = 16;
    ctx.shadowColor = hsl(p.hue, 100, 60, 0.9);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hsl(p.hue2, 100, 86, 0.92);
    ctx.lineWidth = Math.max(1, cs * 0.055);
    ctx.stroke();

    // facet
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.52);
    ctx.lineTo(r * 0.4, 0);
    ctx.lineTo(0, r * 0.52);
    ctx.lineTo(-r * 0.4, 0);
    ctx.closePath();
    ctx.fillStyle = hsl(p.hue2, 100, 92, 0.9);
    ctx.fill();
    ctx.restore();
  }

  private drawSnake(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    cs: number,
    game: SnakeGame,
    t: number,
  ) {
    const s = game.state;
    const body = s.snake;
    const n = body.length;

    // body segments, tail -> head
    for (let i = n - 1; i >= 0; i--) {
      const seg = body[i];
      const p = ox + seg.x * cs;
      const py = oy + seg.y * cs;
      const k = i / Math.max(1, n - 1);
      const hue = 172 - k * 20;
      const light = 42 + (1 - k) * 20;
      const inset = cs * (0.08 + k * 0.05);
      const size = cs - inset * 2;

      ctx.fillStyle = hsl(hue, 95, light, 0.97);
      ctx.shadowBlur = 12;
      ctx.shadowColor = hsl(hue, 100, 55, 0.8);
      this.roundRect(ctx, p + inset, py + inset, size, size, cs * 0.27);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = hsl(hue, 100, 88, 0.32);
      this.roundRect(
        ctx,
        p + inset + size * 0.16,
        py + inset + size * 0.1,
        size * 0.68,
        size * 0.28,
        size * 0.15,
      );
      ctx.fill();
    }

    // head + eyes
    const head = body[0];
    const hx = ox + head.x * cs;
    const hy = oy + head.y * cs;
    const bob = Math.sin(t * 6) * cs * 0.03;
    ctx.save();
    ctx.translate(hx + cs / 2, hy + cs / 2 + bob);

    const dirV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[
      s.dir
    ] as [number, number];
    const perp: [number, number] = [-dirV[1], dirV[0]];
    const eyeOff = cs * 0.2;
    const fwd = cs * 0.15;
    for (const side of [-1, 1]) {
      const ex = dirV[0] * fwd + perp[0] * eyeOff * side;
      const ey = dirV[1] * fwd + perp[1] * eyeOff * side;
      ctx.beginPath();
      ctx.arc(ex, ey, cs * 0.12, 0, TAU);
      ctx.fillStyle = "#eafcff";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(
        ex + dirV[0] * cs * 0.05,
        ey + dirV[1] * cs * 0.05,
        cs * 0.055,
        0,
        TAU,
      );
      ctx.fillStyle = "#04121a";
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTrails(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    cs: number,
  ) {
    const trails = this.game?.trails;
    if (!trails || !trails.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    trails.forEach((tr) => {
      const cx = ox + (tr.x + 0.5) * cs;
      const cy = oy + (tr.y + 0.5) * cs;
      const r = cs * 0.45 * tr.life;
      ctx.fillStyle = hsl(tr.hue, 100, 62, 0.32 * tr.life);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
  }

  private drawPops(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    cs: number,
  ) {
    const pops = this.game?.pops;
    if (!pops || !pops.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    pops.forEach((p) => {
      const cx = ox + (p.x + 0.5) * cs;
      const cy = oy + (p.y + 0.5) * cs;
      const r = cs * p.size * (1.4 - p.life * 0.5);
      ctx.strokeStyle = hsl(p.hue, 100, 70, p.life * 0.85);
      ctx.lineWidth = Math.max(1.5, cs * 0.09 * p.life);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.stroke();
    });
    ctx.restore();
  }

  private drawScanBand(ctx: CanvasRenderingContext2D, t: number) {
    const { w, h } = this;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const bandY = ((t * 70) % (h + 300)) - 150;
    const g = ctx.createLinearGradient(0, bandY - 100, 0, bandY + 100);
    g.addColorStop(0, "rgba(120,220,255,0)");
    g.addColorStop(0.5, "rgba(120,220,255,0.05)");
    g.addColorStop(1, "rgba(120,220,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, bandY - 100, w, 200);
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}
