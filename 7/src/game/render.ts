/**
 * YILDIZ YILANI — canvas presentation. Everything on screen is painted here:
 * star-atlas sky, constellation trace, glowing serpent, stardust and flashes.
 */
import {
  GRID_W,
  GRID_H,
  paletteFor,
  rgba,
  mixRgb,
  levelName,
  toRoman,
  STAR_RGB,
  COMET_RGB,
  VOID_RGB,
  DEATH_DUR,
  type Palette,
  type RGB,
} from './config';
import type { GameEvent, GameState } from './engine';

const TAU = Math.PI * 2;
const WHITE: RGB = [255, 255, 255];
const FONT_DISPLAY = '"Cinzel", "Trajan Pro", Georgia, "Times New Roman", serif';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const Clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rounded-rectangle path (begins a new path). */
function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

/** Four-pointed concave star (the game's signature shape). */
function starPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
): void {
  const k = r * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(k, -k, r, 0);
  ctx.quadraticCurveTo(k, k, 0, r);
  ctx.quadraticCurveTo(-k, k, -r, 0);
  ctx.quadraticCurveTo(-k, -k, 0, -r);
  ctx.closePath();
  ctx.restore();
}

export interface View {
  W: number;
  H: number;
  dpr: number;
  /** field rect in CSS pixels */
  fx: number;
  fy: number;
  fw: number;
  fh: number;
  cell: number;
  /** true while the title is up: the sky bleeds over the whole screen */
  full: boolean;
}

export function computeView(
  canvas: HTMLCanvasElement,
  winW: number,
  winH: number,
  full = false,
): View {
  const W = Math.max(320, Math.floor(winW));
  const H = Math.max(240, Math.floor(winH));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pw = Math.round(W * dpr);
  const ph = Math.round(H * dpr);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  if (full) {
    const c = Math.min(W / GRID_W, H / GRID_H);
    const fw = c * GRID_W;
    const fh = c * GRID_H;
    return { W, H, dpr, fx: (W - fw) / 2, fy: (H - fh) / 2, fw, fh, cell: c, full: true };
  }
  const cell = Math.min((W * 0.86) / GRID_W, (H * 0.78) / GRID_H);
  const fw = cell * GRID_W;
  const fh = cell * GRID_H;
  return {
    W,
    H,
    dpr,
    fx: (W - fw) / 2,
    fy: H * 0.52 - fh / 2,
    fw,
    fh,
    cell,
    full: false,
  };
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  rgb: RGB;
  drag: number;
  spark: boolean;
}

interface Ring {
  x: number;
  y: number;
  r0: number;
  r1: number;
  life: number;
  max: number;
  rgb: RGB;
  width: number;
}

interface FloatText {
  x: number;
  y: number;
  vy: number;
  life: number;
  max: number;
  text: string;
  rgb: RGB;
  size: number;
}

interface Twinkle {
  u: number;
  v: number;
  r: number;
  ph: number;
  sp: number;
  rgb: RGB;
  big: boolean;
}

const PARTICLE_CAP = 560;

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement;
  private field: HTMLCanvasElement;
  private bgKey = '';
  private fieldKey = '';
  private palId: number | null = null;
  private bgPrev: HTMLCanvasElement | null = null;
  private fieldPrev: HTMLCanvasElement | null = null;
  private palFade = 1;
  private banner: { name: string; numeral: string; life: number; max: number } | null = null;
  private twinkles: Twinkle[] = [];
  private glows = new Map<string, HTMLCanvasElement>();
  private sprites = new Map<string, HTMLCanvasElement>();
  private voidCore: HTMLCanvasElement | null = null;
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private texts: FloatText[] = [];
  private flash = 0;
  private flashRgb: RGB = [255, 255, 255];
  private dustT = 0;
  private trailT = 0;
  private cometT = 0;
  private dyingT = 0;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    this.bg = document.createElement('canvas');
    this.field = document.createElement('canvas');
  }

  dispose(): void {
    this.particles.length = 0;
    this.rings.length = 0;
    this.texts.length = 0;
    this.twinkles.length = 0;
    this.glows.clear();
    this.sprites.clear();
    this.voidCore = null;
    this.bgKey = '';
    this.fieldKey = '';
    this.palId = null;
    this.bgPrev = null;
    this.fieldPrev = null;
    this.banner = null;
  }

  /** Clear transient effects (called on every fresh run). */
  reset(): void {
    this.particles.length = 0;
    this.rings.length = 0;
    this.texts.length = 0;
    this.flash = 0;
    this.dustT = 0;
    this.trailT = 0;
    this.cometT = 0;
    this.dyingT = 0;
    this.banner = null;
  }

  /* ── events → effects ─────────────────────────────────────────────── */

  handleEvent(ev: GameEvent, state: GameState): void {
    const pal = paletteFor(state.level);
    switch (ev.type) {
      case 'start': {
        const h = state.cells[0];
        if (!h) break;
        this.ring(h.x + 0.5, h.y + 0.5, 0.4, 3.2, pal.accentRgb, 0.13, 0.7);
        this.burst(h.x + 0.5, h.y + 0.5, 26, pal.accentRgb, 4.6, 0.7);
        break;
      }
      case 'attractEat': {
        if (!ev.pos) break;
        this.burst(ev.pos.x + 0.5, ev.pos.y + 0.5, 10, STAR_RGB, 2.6, 0.5);
        break;
      }
      case 'eat': {
        if (!ev.pos) break;
        const gx = ev.pos.x + 0.5;
        const gy = ev.pos.y + 0.5;
        this.burst(gx, gy, 26, STAR_RGB, 4.2, 0.62);
        this.burst(gx, gy, 8, WHITE, 5.8, 0.4, 0.055);
        this.ring(gx, gy, 0.3, 1.75, STAR_RGB, 0.12, 0.42);
        this.texts.push({
          x: gx,
          y: gy - 0.5,
          vy: -0.9,
          life: 0.95,
          max: 0.95,
          text: `+${ev.points ?? 0}`,
          rgb: [255, 241, 214],
          size: 0.6,
        });
        break;
      }
      case 'cometSpawn': {
        if (!ev.pos) break;
        this.ring(ev.pos.x + 0.5, ev.pos.y + 0.5, 0.4, 2.6, COMET_RGB, 0.11, 0.7);
        this.burst(ev.pos.x + 0.5, ev.pos.y + 0.5, 16, COMET_RGB, 3.4, 0.7, 0.05);
        break;
      }
      case 'cometGone': {
        if (!ev.pos) break;
        this.burst(ev.pos.x + 0.5, ev.pos.y + 0.5, 10, COMET_RGB, 1.4, 0.5, 0.04);
        break;
      }
      case 'cometEat': {
        if (!ev.pos) break;
        const gx = ev.pos.x + 0.5;
        const gy = ev.pos.y + 0.5;
        this.burst(gx, gy, 46, COMET_RGB, 6.4, 0.95, 0.075);
        this.burst(gx, gy, 22, WHITE, 8.5, 0.7, 0.05);
        this.ring(gx, gy, 0.3, 4.0, COMET_RGB, 0.2, 0.65);
        this.ring(gx, gy, 0.3, 2.4, WHITE, 0.1, 0.45);
        this.flash = Math.max(this.flash, 0.07);
        this.flashRgb = mixRgb(COMET_RGB, WHITE, 0.4);
        this.texts.push({
          x: gx,
          y: gy - 0.5,
          vy: -1.05,
          life: 1.15,
          max: 1.15,
          text: `+${ev.points ?? 0}`,
          rgb: [214, 242, 255],
          size: 0.82,
        });
        break;
      }
      case 'levelup': {
        const lv = ev.level ?? state.level;
        this.banner = {
          name: levelName(lv),
          numeral: toRoman(lv),
          life: 2.5,
          max: 2.5,
        };
        this.flash = Math.max(this.flash, 0.3);
        this.flashRgb = mixRgb(pal.accentRgb, WHITE, 0.55);
        this.ring(GRID_W / 2, GRID_H / 2, 1, 16, pal.accentRgb, 0.26, 1.5);
        this.ring(GRID_W / 2, GRID_H / 2, 1, 11, mixRgb(pal.accentRgb, WHITE, 0.5), 0.1, 1.1);
        for (let i = 0; i < 52; i++) {
          this.particles.push({
            x: Math.random() * GRID_W,
            y: Math.random() * GRID_H,
            vx: (Math.random() - 0.5) * 0.5,
            vy: -0.25 - Math.random() * 0.7,
            life: 1.2 + Math.random() * 1.4,
            max: 2.4,
            size: 0.03 + Math.random() * 0.045,
            rgb: i % 3 === 0 ? WHITE : pal.accentRgb,
            drag: 0.5,
            spark: i % 4 === 0,
          });
        }
        this.trim();
        break;
      }
      case 'voidSpawn': {
        if (!ev.pos) break;
        this.ring(ev.pos.x + 0.5, ev.pos.y + 0.5, 0.4, 2.8, VOID_RGB, 0.11, 0.7);
        break;
      }
      case 'death': {
        this.banner = null;
        const h = state.cells[0];
        if (!h) break;
        const gx = clamp(h.x + 0.5, 0.5, GRID_W - 0.5);
        const gy = clamp(h.y + 0.5, 0.5, GRID_H - 0.5);
        const winSky = ev.reason === 'win';
        this.burst(gx, gy, 86, winSky ? STAR_RGB : pal.accentRgb, 8, 1.15, 0.085);
        this.burst(gx, gy, 40, WHITE, 10.5, 0.75, 0.055);
        this.ring(gx, gy, 0.3, 7.0, pal.accentRgb, 0.17, 0.95);
        this.ring(gx, gy, 0.3, 4.0, WHITE, 0.11, 0.6);
        this.flash = Math.max(this.flash, winSky ? 0.3 : 0.17);
        this.flashRgb = winSky ? [255, 232, 180] : pal.accentRgb;
        break;
      }
      case 'comboEnd': {
        const h = state.cells[0];
        if (!h) break;
        this.burst(h.x + 0.5, h.y + 0.5, 7, [150, 160, 190], 1.2, 0.4, 0.035);
        break;
      }
      default:
        break;
    }
  }

  /* ── particles / rings / text ─────────────────────────────────────── */

  private trim(): void {
    if (this.particles.length > PARTICLE_CAP) {
      this.particles.splice(0, this.particles.length - PARTICLE_CAP);
    }
    if (this.rings.length > 40) this.rings.splice(0, this.rings.length - 40);
    if (this.texts.length > 24) this.texts.splice(0, this.texts.length - 24);
  }

  private burst(
    gx: number,
    gy: number,
    count: number,
    rgb: RGB,
    speed: number,
    life: number,
    size = 0.075,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const sp = speed * (0.22 + Math.random() * 0.95);
      const l = life * (0.55 + Math.random() * 0.85);
      this.particles.push({
        x: gx,
        y: gy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: l,
        max: l,
        size: size * (0.5 + Math.random() * 0.9),
        rgb,
        drag: 2.5,
        spark: Math.random() < 0.42,
      });
    }
    this.trim();
  }

  private ring(
    gx: number,
    gy: number,
    r0: number,
    r1: number,
    rgb: RGB,
    width: number,
    life: number,
  ): void {
    this.rings.push({ x: gx, y: gy, r0, r1, rgb, width, life, max: life });
    this.trim();
  }

  private glow(rgb: RGB): HTMLCanvasElement {
    const key = rgb.join(',');
    const cached = this.glows.get(key);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, rgba(mixRgb(rgb, WHITE, 0.35), 1));
    gr.addColorStop(0.18, rgba(rgb, 0.72));
    gr.addColorStop(0.45, rgba(rgb, 0.24));
    gr.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    this.glows.set(key, c);
    return c;
  }

  /** Pre-rendered four-pointed star used for the star nodes along the body. */
  private starSprite(rgb: RGB): HTMLCanvasElement {
    const key = `star:${rgb.join(',')}`;
    const cached = this.sprites.get(key);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(rgb, 0.42));
    gr.addColorStop(0.24, rgba(rgb, 0.16));
    gr.addColorStop(0.6, rgba(rgb, 0.045));
    gr.addColorStop(1, rgba(rgb, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = rgba(mixRgb(rgb, WHITE, 0.55), 1);
    starPath(g, 32, 32, 19, 0);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.beginPath();
    g.arc(32, 32, 3.6, 0, TAU);
    g.fill();
    this.sprites.set(key, c);
    return c;
  }

  /** Black radial sprite (with a soft violet rim) used as the core of a void. */
  private voidSprite(): HTMLCanvasElement {
    if (this.voidCore) return this.voidCore;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const gr = g.createRadialGradient(80, 80, 0, 80, 80, 80);
    gr.addColorStop(0, 'rgba(1,1,6,1)');
    gr.addColorStop(0.5, 'rgba(2,2,9,0.985)');
    gr.addColorStop(0.585, 'rgba(3,3,14,0.9)');
    gr.addColorStop(0.64, 'rgba(6,4,22,0.62)');
    gr.addColorStop(0.78, 'rgba(8,5,28,0.24)');
    gr.addColorStop(1, 'rgba(8,5,28,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(80, 80, 80, 0, TAU);
    g.fill();
    this.voidCore = c;
    return c;
  }

  private drawParticles(ctx: CanvasRenderingContext2D, cell: number, dt: number): void {
    ctx.globalCompositeOperation = 'lighter';
    let w = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.vy += 0.16 * dt;
      const k = clamp(p.life / p.max, 0, 1);
      const px = p.x * cell;
      const py = p.y * cell;
      const r = p.size * cell * (0.3 + 0.7 * k);
      ctx.fillStyle = rgba(p.rgb, Math.pow(k, 1.5) * 0.95);
      if (p.spark) {
        starPath(ctx, px, py, r * 1.9, 0);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.4, r), 0, TAU);
        ctx.fill();
      }
      this.particles[w++] = p;
    }
    this.particles.length = w;
  }

  private drawRings(ctx: CanvasRenderingContext2D, cell: number, dt: number): void {
    ctx.globalCompositeOperation = 'lighter';
    let w = 0;
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) continue;
      const k = clamp(r.life / r.max, 0, 1);
      const radius = lerp(r.r0, r.r1, 1 - Math.pow(k, 1.6));
      ctx.strokeStyle = rgba(r.rgb, Math.pow(k, 1.4) * 0.9);
      ctx.lineWidth = Math.max(0.6, r.width * cell * (0.25 + 0.75 * k));
      ctx.beginPath();
      ctx.arc(r.x * cell, r.y * cell, Math.max(0.5, radius * cell), 0, TAU);
      ctx.stroke();
      this.rings[w++] = r;
    }
    this.rings.length = w;
  }

  private drawTexts(ctx: CanvasRenderingContext2D, cell: number, dt: number): void {
    if (this.texts.length === 0) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let w = 0;
    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) continue;
      t.y += t.vy * dt;
      const k = clamp(t.life / t.max, 0, 1);
      const pop = 1 + 0.28 * Math.pow(clamp(k - 0.72, 0, 1) / 0.28, 2);
      const px = t.x * cell;
      const py = t.y * cell;
      const size = t.size * cell * pop;
      ctx.font = `700 ${size.toFixed(1)}px ${FONT_DISPLAY}`;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = size * 0.5;
      ctx.shadowOffsetY = Math.max(1, size * 0.06);
      ctx.fillStyle = rgba(t.rgb, Math.pow(k, 0.9));
      ctx.fillText(t.text, px, py);
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      this.texts[w++] = t;
    }
    this.texts.length = w;
  }

  /* ── static sky ───────────────────────────────────────────────────── */

  private ensureStatics(view: View, pal: Palette): void {
    const sizeKey = `${Math.round(view.W)}x${Math.round(view.H)}|${view.dpr}`;

    // A new palette arrives with every burç: keep the old sky around and
    // dissolve from it, so the whole heavens can change colour smoothly.
    if (this.palId !== pal.id) {
      if (this.palId !== null && this.bgKey.startsWith(sizeKey)) {
        this.bgPrev = this.bg;
        this.bg = document.createElement('canvas');
        this.bgKey = '';
        this.fieldPrev = view.full ? null : this.field;
        this.field = document.createElement('canvas');
        this.fieldKey = '';
        this.palFade = 0;
      }
      this.palId = pal.id;
    }

    const bgKey = `${sizeKey}|${pal.id}`;
    if (bgKey !== this.bgKey) {
      const sizeChanged = !this.bgKey || !this.bgKey.startsWith(sizeKey);
      this.bgKey = bgKey;
      this.buildBg(view, pal, sizeChanged);
    }
    if (view.full) return;
    const fKey = `${view.fw.toFixed(1)}x${view.fh.toFixed(1)}|${view.dpr}|${pal.id}`;
    if (fKey !== this.fieldKey) {
      this.fieldKey = fKey;
      this.buildField(view, pal);
    }
  }

  private buildBg(view: View, pal: Palette, regenTwinkles: boolean): void {
    const { W, H, dpr } = view;
    const c = this.bg;
    c.width = Math.max(1, Math.round(W * dpr));
    c.height = Math.max(1, Math.round(H * dpr));
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    const sky = g.createLinearGradient(0, 0, W * 0.35, H);
    sky.addColorStop(0, pal.sky[0]);
    sky.addColorStop(0.55, pal.sky[1]);
    sky.addColorStop(1, pal.sky[2]);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // nebula clouds
    const rng = mulberry32(1337 + pal.id * 97);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const cx = rng() * W;
      const cy = rng() * H;
      const r = (0.26 + rng() * 0.34) * Math.max(W, H);
      const col = pal.nebula[i % 3];
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, rgba(col, 0.4));
      gr.addColorStop(0.38, rgba(col, 0.16));
      gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    // stars
    if (regenTwinkles) this.twinkles = [];
    const srng = mulberry32(7331 + pal.id * 31);
    for (let i = 0; i < 560; i++) {
      const u = srng();
      const v = srng();
      const br = srng();
      const r = br > 0.985 ? 1.6 + srng() * 1.2 : 0.35 + srng() * 0.95;
      const a = 0.22 + srng() * 0.62;
      const tint = mixRgb(pal.starTint, pal.accentRgb, srng() * 0.32);
      const x = u * W;
      const y = v * H;
      if (r < 1.3) {
        g.fillStyle = rgba(tint, Math.min(0.95, a));
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      } else {
        const gr = g.createRadialGradient(x, y, 0, x, y, r * 7);
        gr.addColorStop(0, rgba(tint, 0.55));
        gr.addColorStop(0.35, rgba(tint, 0.16));
        gr.addColorStop(1, rgba(tint, 0));
        g.fillStyle = gr;
        g.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
        g.fillStyle = rgba(tint, 0.95);
        starPath(g, x, y, r * 4, 0);
        g.fill();
        g.beginPath();
        g.arc(x, y, r * 0.6, 0, TAU);
        g.fill();
      }
      if (regenTwinkles && i % 6 === 0) {
        this.twinkles.push({
          u,
          v,
          r: r * 1.15,
          ph: srng() * TAU,
          sp: 0.5 + srng() * 1.7,
          rgb: tint,
          big: r >= 1.3,
        });
      }
    }
    g.globalCompositeOperation = 'source-over';

    // vignette + scrims
    const vg = g.createRadialGradient(
      W * 0.5,
      H * 0.5,
      Math.min(W, H) * 0.32,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.78,
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.62)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);

    const top = g.createLinearGradient(0, 0, 0, H * 0.17);
    top.addColorStop(0, 'rgba(2,3,12,0.55)');
    top.addColorStop(1, 'rgba(2,3,12,0)');
    g.fillStyle = top;
    g.fillRect(0, 0, W, H * 0.17);

    const bot = g.createLinearGradient(0, H * 0.88, 0, H);
    bot.addColorStop(0, 'rgba(2,3,12,0)');
    bot.addColorStop(1, 'rgba(2,3,12,0.55)');
    g.fillStyle = bot;
    g.fillRect(0, H * 0.88, W, H * 0.12);
  }

  private buildField(view: View, pal: Palette): void {
    const { fw, fh, dpr, cell } = view;
    const c = this.field;
    c.width = Math.max(4, Math.round(fw * dpr));
    c.height = Math.max(4, Math.round(fh * dpr));
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, fw, fh);
    const rad = Math.min(fw, fh) * 0.035;

    // halo
    g.save();
    rr(g, 2, 2, fw - 4, fh - 4, rad);
    g.strokeStyle = rgba(pal.accentRgb, 0.035);
    g.lineWidth = Math.max(8, cell * 0.5);
    g.stroke();
    g.strokeStyle = rgba(pal.accentRgb, 0.05);
    g.lineWidth = Math.max(3, cell * 0.16);
    g.stroke();
    g.restore();

    // interior
    g.save();
    rr(g, 1.5, 1.5, fw - 3, fh - 3, rad);
    g.clip();

    const inner = g.createLinearGradient(0, 0, 0, fh);
    inner.addColorStop(0, 'rgba(5,7,22,0.4)');
    inner.addColorStop(1, 'rgba(2,3,12,0.56)');
    g.fillStyle = inner;
    g.fillRect(0, 0, fw, fh);

    const light = g.createLinearGradient(0, 0, 0, fh * 0.44);
    light.addColorStop(0, rgba(pal.accentRgb, 0.075));
    light.addColorStop(1, rgba(pal.accentRgb, 0));
    g.fillStyle = light;
    g.fillRect(0, 0, fw, fh * 0.44);

    // atlas grid
    g.lineWidth = Math.max(0.8, cell * 0.022);
    for (let i = 1; i < GRID_W; i++) {
      g.strokeStyle = rgba(pal.accentRgb, i % 4 === 0 ? 0.09 : 0.042);
      g.beginPath();
      g.moveTo(i * cell, 0);
      g.lineTo(i * cell, fh);
      g.stroke();
    }
    for (let j = 1; j < GRID_H; j++) {
      g.strokeStyle = rgba(pal.accentRgb, j % 4 === 0 ? 0.09 : 0.042);
      g.beginPath();
      g.moveTo(0, j * cell);
      g.lineTo(fw, j * cell);
      g.stroke();
    }
    g.fillStyle = rgba(pal.accentRgb, 0.17);
    const dot = Math.max(1, cell * 0.04);
    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        g.fillRect((x + 0.5) * cell - dot / 2, (y + 0.5) * cell - dot / 2, dot, dot);
      }
    }
    g.restore();

    // frame
    rr(g, 1.4, 1.4, fw - 2.8, fh - 2.8, rad);
    g.strokeStyle = rgba(pal.accentRgb, 0.42);
    g.lineWidth = 1.5;
    g.stroke();

    rr(g, cell * 0.42, cell * 0.42, fw - cell * 0.84, fh - cell * 0.84, rad * 0.7);
    g.strokeStyle = rgba(pal.accentRgb, 0.13);
    g.lineWidth = 1;
    g.stroke();

    const cs: [number, number][] = [
      [cell * 0.42, cell * 0.42],
      [fw - cell * 0.42, cell * 0.42],
      [cell * 0.42, fh - cell * 0.42],
      [fw - cell * 0.42, fh - cell * 0.42],
    ];
    for (const [x, y] of cs) {
      starPath(g, x, y, cell * 0.2, 0);
      g.fillStyle = rgba(pal.accentRgb, 0.62);
      g.fill();
    }
    const mids: [number, number][] = [
      [fw / 2, 1.4],
      [fw / 2, fh - 1.4],
      [1.4, fh / 2],
      [fw - 1.4, fh / 2],
    ];
    for (const [x, y] of mids) {
      starPath(g, x, y, cell * 0.26, 0);
      g.fillStyle = rgba(pal.accentRgb, 0.5);
      g.fill();
    }
  }

  /* ── dynamic layers ───────────────────────────────────────────────── */

  private drawTrace(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    cell: number,
    pal: Palette,
    tSec: number,
  ): void {
    const tr = state.trace;
    if (tr.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (tr.length > 1) {
      ctx.strokeStyle = rgba(pal.accent2Rgb, 0.17);
      ctx.lineWidth = Math.max(1, cell * 0.03);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < tr.length; i++) {
        const x = (tr[i].x + 0.5) * cell;
        const y = (tr[i].y + 0.5) * cell;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const stride = tr.length > 420 ? 2 : 1;
    for (let i = 0; i < tr.length; i += stride) {
      const p = tr[i];
      const x = (p.x + 0.5) * cell;
      const y = (p.y + 0.5) * cell;
      const newest = i === tr.length - 1;
      const tw = 0.75 + 0.25 * Math.sin(tSec * 1.8 + i * 1.7);
      const col = mixRgb(pal.accent2Rgb, WHITE, 0.55);
      ctx.fillStyle = rgba(col, (newest ? 0.9 : 0.5) * tw);
      ctx.beginPath();
      ctx.arc(x, y, cell * (newest ? 0.085 : 0.062), 0, TAU);
      ctx.fill();
      if (newest || (i % 6 === 0 && tr.length < 260)) {
        starPath(ctx, x, y, cell * (newest ? 0.36 : 0.22), 0);
        ctx.fillStyle = rgba(col, (newest ? 0.55 : 0.25) * tw);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawVoids(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    cell: number,
    pal: Palette,
    tSec: number,
  ): void {
    for (const v of state.voids) {
      const grow = smooth(v.age / 0.55);
      if (grow <= 0.02) continue;
      const x = (v.pos.x + 0.5) * cell;
      const y = (v.pos.y + 0.5) * cell;
      const r = cell * 0.53 * grow;

      ctx.globalCompositeOperation = 'source-over';
      const core = r * 3.2;
      ctx.drawImage(this.voidSprite(), x - core / 2, y - core / 2, core, core);

      ctx.globalCompositeOperation = 'lighter';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tSec * 0.55 + v.pos.x * 0.7);
      ctx.strokeStyle = rgba(VOID_RGB, 0.6 * grow);
      ctx.lineWidth = Math.max(1, cell * 0.04);
      ctx.setLineDash([cell * 0.1, cell * 0.14]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.03, 0, TAU);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = rgba(mixRgb(pal.accent2Rgb, WHITE, 0.35), 0.34 * grow);
      ctx.lineWidth = Math.max(1, cell * 0.028);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.86, 0, TAU);
      ctx.stroke();

      // danger shimmer when the serpent comes close
      const hd = state.cells[0];
      if (hd) {
        const md = Math.abs(hd.x - v.pos.x) + Math.abs(hd.y - v.pos.y);
        if (md <= 5) {
          const near = (1 - md / 5) * (0.55 + 0.45 * Math.sin(tSec * 9));
          ctx.strokeStyle = rgba(mixRgb(VOID_RGB, [255, 120, 150], 0.5), 0.55 * near * grow);
          ctx.lineWidth = Math.max(1, cell * 0.09);
          ctx.beginPath();
          ctx.arc(x, y, r * 1.5, 0, TAU);
          ctx.stroke();
        }
      }

      // accretion arcs
      for (let k = 0; k < 2; k++) {
        const a0 = tSec * (0.8 + k * 0.5) + v.pos.x + k * 2.4;
        ctx.strokeStyle = rgba(mixRgb(VOID_RGB, WHITE, 0.4), (0.5 - k * 0.16) * grow);
        ctx.lineWidth = Math.max(1, cell * 0.05);
        ctx.beginPath();
        ctx.arc(x, y, r * (1.18 + k * 0.22), a0, a0 + 0.9 + k * 0.5);
        ctx.stroke();
      }

      for (let k = 0; k < 2; k++) {
        const a = tSec * (0.95 + k * 0.55) + v.pos.x * 0.6 + k * 2.2 + v.pos.y;
        ctx.fillStyle = rgba(mixRgb(VOID_RGB, WHITE, 0.55), 0.75 * grow);
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 1.28, y + Math.sin(a) * r * 1.28, cell * 0.036, 0, TAU);
        ctx.fill();
      }
      if (v.age < 1) {
        const k = 1 - v.age;
        ctx.strokeStyle = rgba(VOID_RGB, 0.45 * k);
        ctx.lineWidth = Math.max(1, cell * 0.05);
        ctx.beginPath();
        ctx.arc(x, y, r * (1 + 1.9 * (1 - k)), 0, TAU);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawFood(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    cell: number,
    tSec: number,
  ): void {
    const f = state.food;
    if (!f) return;
    const x = (f.x + 0.5) * cell;
    const y = (f.y + 0.5) * cell;
    const pulse = 0.5 + 0.5 * Math.sin(tSec * 3.1);

    // the star brightens as the serpent nears it
    const hd = state.cells[0];
    let near = 0;
    if (hd) {
      const md = Math.abs(hd.x - f.x) + Math.abs(hd.y - f.y);
      near = Math.max(0, 1 - md / 6);
    }

    ctx.globalCompositeOperation = 'lighter';
    const gs = this.glow(STAR_RGB);
    const size = cell * (2.7 + 0.5 * pulse + 1.0 * near);
    ctx.globalAlpha = Math.min(1, 0.62 + 0.18 * pulse + 0.2 * near);
    ctx.drawImage(gs, x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;

    starPath(ctx, x, y, cell * (0.64 + 0.07 * pulse + 0.07 * near), tSec * 0.5);
    ctx.fillStyle = rgba([255, 240, 198], 0.95);
    ctx.fill();
    starPath(ctx, x, y, cell * (0.36 + 0.05 * pulse), -tSec * 0.7 + Math.PI / 4);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill();

    ctx.fillStyle = '#fffdf4';
    ctx.beginPath();
    ctx.arc(x, y, cell * 0.085, 0, TAU);
    ctx.fill();

    // little orbiting motes
    for (let k = 0; k < 2; k++) {
      const a = tSec * (1.3 + k * 0.4) + k * Math.PI;
      ctx.fillStyle = rgba([255, 231, 178], 0.7);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * cell * 0.7, y + Math.sin(a) * cell * 0.7, cell * 0.04, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawComet(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    cell: number,
    tSec: number,
  ): void {
    const c = state.comet;
    if (!c) return;
    const x = (c.pos.x + 0.5) * cell;
    const y = (c.pos.y + 0.5) * cell;
    const pulse = 0.5 + 0.5 * Math.sin(tSec * 5.4);
    const blink = c.ttl < 2 ? 0.6 + 0.4 * Math.sin(tSec * 16) : 1;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gs = this.glow(COMET_RGB);
    const size = cell * (3.8 + 0.6 * pulse);
    ctx.globalAlpha = (0.65 + 0.2 * pulse) * blink;
    ctx.drawImage(gs, x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;

    // tail
    const tailAng = -Math.PI * 0.78 + Math.sin(tSec * 0.8) * 0.16;
    const ax = Math.cos(tailAng);
    const ay = Math.sin(tailAng);
    for (let k = 0; k < 3; k++) {
      const len = cell * (1.6 + k * 0.6) * (0.85 + 0.15 * Math.sin(tSec * 3 + k));
      const grad = ctx.createLinearGradient(x, y, x + ax * len, y + ay * len);
      grad.addColorStop(0, rgba(COMET_RGB, (0.5 - k * 0.13) * blink));
      grad.addColorStop(1, rgba(COMET_RGB, 0));
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1, cell * (0.12 - k * 0.03));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + ax * cell * 0.1, y + ay * cell * 0.1);
      ctx.lineTo(x + ax * len, y + ay * len);
      ctx.stroke();
    }

    starPath(ctx, x, y, cell * (0.74 + 0.09 * pulse), tSec * 0.5);
    ctx.fillStyle = rgba([236, 247, 255], 0.95 * blink);
    ctx.fill();
    starPath(ctx, x, y, cell * 0.42, -tSec * 0.85 + Math.PI / 4);
    ctx.fillStyle = rgba([255, 255, 255], 0.9 * blink);
    ctx.fill();

    // timer ring
    const ratio = clamp(c.ttl / c.max, 0, 1);
    const ringR = cell * 0.6;
    ctx.strokeStyle = rgba([255, 255, 255], 0.085);
    ctx.lineWidth = Math.max(1.5, cell * 0.04);
    ctx.beginPath();
    ctx.arc(x, y, ringR, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba(COMET_RGB, 0.82);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, ringR, -Math.PI / 2, -Math.PI / 2 + TAU * ratio);
    ctx.stroke();
    ctx.restore();
  }

  private drawSnake(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    cell: number,
    pal: Palette,
    t: number,
    tSec: number,
  ): void {
    const L = state.cells.length;
    if (L === 0) return;

    const xs = new Float32Array(L);
    const ys = new Float32Array(L);
    for (let i = 0; i < L; i++) {
      const cur = state.cells[i];
      const old = state.oldCells[i] ?? cur;
      xs[i] = (old.x + (cur.x - old.x) * t + 0.5) * cell;
      ys[i] = (old.y + (cur.y - old.y) * t + 0.5) * cell;
    }

    const dying = state.phase === 'dying';
    const kDeath = dying ? clamp(state.deathTimer / DEATH_DUR, 0, 1) : 0;
    const fade = dying ? 1 - 0.92 * Math.pow(kDeath, 1.5) : 1;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // soft halo — only around the head region for very long serpents
    ctx.globalCompositeOperation = 'lighter';
    if (L > 1) {
      const haloEnd = L > 150 ? 22 : L;
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0]);
      for (let i = 1; i < haloEnd; i++) ctx.lineTo(xs[i], ys[i]);
      ctx.lineWidth = cell * 0.72;
      ctx.strokeStyle = rgba(pal.accentRgb, 0.055 * fade);
      ctx.stroke();
      ctx.lineWidth = cell * 0.38;
      ctx.strokeStyle = rgba(pal.accentRgb, 0.085 * fade);
      ctx.stroke();
    }

    // body ribbon, stroked in short chunks so long serpents stay cheap
    ctx.globalCompositeOperation = 'source-over';
    const CHUNK = L > 120 ? 6 : L > 40 ? 4 : 2;
    const span = Math.max(1, L - 1);
    for (let i = 0; i < L - 1; i += CHUNK) {
      const end = Math.min(L - 1, i + CHUNK);
      const f = (i + (end - i) * 0.5) / span;
      const w = cell * lerp(0.3, 0.08, Math.pow(f, 0.8));
      const col = mixRgb(pal.accentRgb, WHITE, Math.pow(1 - f, 1.5) * 0.62);
      ctx.strokeStyle = rgba(col, (0.97 - 0.22 * f) * fade);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(xs[i], ys[i]);
      for (let k = i + 1; k <= end; k++) ctx.lineTo(xs[k], ys[k]);
      ctx.stroke();
    }

    // spine: a thin pale light running along the upper flank
    if (L <= 110) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < L - 1; i += CHUNK) {
        const end = Math.min(L - 1, i + CHUNK);
        const f = (i + (end - i) * 0.5) / span;
        const w = cell * lerp(0.085, 0.02, Math.pow(f, 0.8));
        ctx.strokeStyle = rgba(mixRgb(pal.accentRgb, WHITE, 0.85), (0.3 - 0.18 * f) * fade);
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(xs[i] - cell * 0.055, ys[i] - cell * 0.06);
        for (let k = i + 1; k <= end; k++) {
          ctx.lineTo(xs[k] - cell * 0.055, ys[k] - cell * 0.06);
        }
        ctx.stroke();
      }
    }

    // star nodes along the body — it is a chain of stars, after all.
    // Blitted from a pre-rendered sprite so even a 600-cell serpent is cheap.
    ctx.globalCompositeOperation = 'lighter';
    const stepN = L > 200 ? 6 : L > 90 ? 4 : L > 40 ? 3 : 2;
    const nodeCol = mixRgb(pal.accentRgb, WHITE, 0.72);
    const sprite = this.starSprite(nodeCol);
    for (let i = 1; i < L; i += stepN) {
      const f = i / span;
      const tw = 0.5 + 0.5 * Math.sin(tSec * 2.6 - i * 0.55);
      const r = cell * (0.34 + 0.2 * tw) * (1 - 0.42 * f);
      ctx.globalAlpha = Clamp01((0.4 + 0.55 * tw) * (1 - 0.45 * f) * fade);
      ctx.drawImage(sprite, xs[i] - r, ys[i] - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;

    // head
    const hx = xs[0];
    const hy = ys[0];
    const d = state.dir;
    const ang = Math.atan2(d.y, d.x);
    const px = -d.y;
    const py = d.x;

    ctx.globalAlpha = 0.52 * fade;
    const gsz = cell * 3.5 * (1 + 0.05 * Math.sin(tSec * 2.2));
    ctx.drawImage(this.glow(pal.accentRgb), hx - gsz / 2, hy - gsz / 2, gsz, gsz);
    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = fade;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ang);
    // snout: an oval pointing where the serpent looks
    const rx = cell * 0.42;
    const ry = cell * 0.35;
    const hg = ctx.createRadialGradient(cell * 0.03, -cell * 0.05, 0, 0, 0, rx);
    hg.addColorStop(0, 'rgba(255,255,255,1)');
    hg.addColorStop(0.55, rgba(mixRgb(pal.accentRgb, WHITE, 0.45), 1));
    hg.addColorStop(1, rgba(pal.accentRgb, 0.96));
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(cell * 0.03, 0, rx, ry, 0, 0, TAU);
    ctx.fill();
    // soft underbelly shade for volume
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = rgba([12, 10, 30], 0.16 * fade);
    ctx.lineWidth = cell * 0.05;
    ctx.beginPath();
    ctx.ellipse(cell * 0.03, cell * 0.02, rx * 0.82, ry * 0.86, 0, Math.PI * 0.12, Math.PI * 0.9);
    ctx.stroke();
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';

    // eyes, set forward on the snout
    if (fade > 0.25) {
      ctx.globalAlpha = Math.min(1, fade * 1.4);
      ctx.fillStyle = 'rgba(5,7,20,0.96)';
      for (const s of [-1, 1]) {
        const ex = hx + d.x * cell * 0.15 + px * s * cell * 0.155;
        const ey = hy + d.y * cell * 0.15 + py * s * cell * 0.155;
        ctx.beginPath();
        ctx.ellipse(ex, ey, cell * 0.055, cell * 0.085, ang, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      for (const s of [-1, 1]) {
        const ex = hx + d.x * cell * 0.185 + px * s * cell * 0.155 - px * cell * 0.02;
        const ey = hy + d.y * cell * 0.185 + py * s * cell * 0.155 - py * cell * 0.02;
        ctx.beginPath();
        ctx.arc(ex, ey, cell * 0.021, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // tongue flick
    if (state.phase === 'playing') {
      const period = 1.9;
      const ph = tSec % period;
      if (ph < 0.28) {
        const ext = Math.sin((ph / 0.28) * Math.PI) * cell * 0.46;
        const bx = hx + d.x * cell * 0.34;
        const by = hy + d.y * cell * 0.34;
        const tx = bx + d.x * ext;
        const ty = by + d.y * ext;
        const fk = cell * 0.15;
        ctx.strokeStyle = 'rgba(255,118,148,0.88)';
        ctx.lineWidth = Math.max(1, cell * 0.05);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(tx, ty);
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + d.x * fk * 0.7 + px * fk * 0.5, ty + d.y * fk * 0.7 + py * fk * 0.5);
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + d.x * fk * 0.7 - px * fk * 0.5, ty + d.y * fk * 0.7 - py * fk * 0.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* ── master draw ──────────────────────────────────────────────────── */

  draw(state: GameState, view: View, dt: number, tSec: number): void {
    const pal = paletteFor(state.level);
    this.ensureStatics(view, pal);
    const ctx = this.ctx;
    const { W, H, dpr, fx, fy, fw, fh, cell } = view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    if (this.palFade < 1) this.palFade = Math.min(1, this.palFade + dt / 1.05);
    if (this.palFade >= 1) {
      this.bgPrev = null;
      this.fieldPrev = null;
    }

    ctx.drawImage(this.bg, 0, 0, W, H);
    if (this.bgPrev) {
      ctx.globalAlpha = 1 - smooth(this.palFade);
      ctx.drawImage(this.bgPrev, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    // live twinkles
    ctx.globalCompositeOperation = 'lighter';
    for (const tw of this.twinkles) {
      const x = tw.u * W;
      const y = tw.v * H;
      const a = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(tSec * tw.sp + tw.ph), 2);
      if (tw.big) {
        starPath(ctx, x, y, tw.r * 3.8, 0);
        ctx.fillStyle = rgba(tw.rgb, 0.55 * a);
        ctx.fill();
      } else {
        ctx.fillStyle = rgba(tw.rgb, 0.5 * a);
        ctx.beginPath();
        ctx.arc(x, y, tw.r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // field
    const sh = state.shake;
    const ox = (Math.random() - 0.5) * sh * cell * 0.55;
    const oy = (Math.random() - 0.5) * sh * cell * 0.55;
    ctx.globalCompositeOperation = 'source-over';
    if (!view.full) {
      ctx.drawImage(this.field, fx + ox, fy + oy, fw, fh);
      if (this.fieldPrev) {
        ctx.globalAlpha = 1 - smooth(this.palFade);
        ctx.drawImage(this.fieldPrev, fx + ox, fy + oy, fw, fh);
        ctx.globalAlpha = 1;
      }
    }

    const paused = state.phase === 'paused';
    const pdt = paused ? 0 : dt;
    const tick = Math.max(0.0001, state.tickInterval);
    const t = clamp(state.acc / tick, 0, 1);

    ctx.save();
    ctx.translate(fx + ox, fy + oy);
    if (!view.full) {
      rr(ctx, 1.5, 1.5, fw - 3, fh - 3, Math.min(fw, fh) * 0.035);
      ctx.clip();
    }

    this.drawTrace(ctx, state, cell, pal, tSec);
    this.drawVoids(ctx, state, cell, pal, tSec);
    this.drawFood(ctx, state, cell, tSec);
    this.drawComet(ctx, state, cell, tSec);
    if (state.phase !== 'gameover') this.drawSnake(ctx, state, cell, pal, t, tSec);

    // head stardust trail
    if (pdt > 0 && state.phase === 'playing' && state.cells.length > 0) {
      this.trailT += pdt;
      const h = state.cells[0];
      const o = state.oldCells[0] ?? h;
      const hx = o.x + (h.x - o.x) * t + 0.5;
      const hy = o.y + (h.y - o.y) * t + 0.5;
      let guard = 0;
      while (this.trailT > 0.055 && guard++ < 6) {
        this.trailT -= 0.055;
        const l = 0.4 + Math.random() * 0.45;
        this.particles.push({
          x: hx + (Math.random() - 0.5) * 0.3,
          y: hy + (Math.random() - 0.5) * 0.3,
          vx: -state.dir.x * (0.3 + Math.random() * 0.4) + (Math.random() - 0.5) * 0.4,
          vy: -state.dir.y * (0.3 + Math.random() * 0.4) + (Math.random() - 0.5) * 0.4,
          life: l,
          max: l,
          size: 0.028 + Math.random() * 0.03,
          rgb: mixRgb(pal.accentRgb, WHITE, 0.4),
          drag: 1.6,
          spark: false,
        });
      }
    }

    // comet dust
    if (pdt > 0 && state.comet && state.phase === 'playing') {
      this.cometT += pdt;
      const c = state.comet;
      let guard = 0;
      while (this.cometT > 0.05 && guard++ < 4) {
        this.cometT -= 0.05;
        const l = 0.4 + Math.random() * 0.4;
        this.particles.push({
          x: c.pos.x + 0.5 + (Math.random() - 0.5) * 0.4,
          y: c.pos.y + 0.5 + (Math.random() - 0.5) * 0.4,
          vx: -0.55 * (0.6 + Math.random() * 0.8),
          vy: 0.5 * (0.4 + Math.random() * 0.7),
          life: l,
          max: l,
          size: 0.025 + Math.random() * 0.035,
          rgb: COMET_RGB,
          drag: 1.1,
          spark: false,
        });
      }
    }

    // dissolving serpent
    if (pdt > 0 && state.phase === 'dying' && state.cells.length > 0) {
      this.dyingT += pdt;
      while (this.dyingT > 0.045) {
        this.dyingT -= 0.045;
        const idx = (Math.random() * state.cells.length) | 0;
        const c = state.cells[idx];
        const l = 0.5 + Math.random() * 0.7;
        this.particles.push({
          x: c.x + 0.5 + (Math.random() - 0.5) * 0.4,
          y: c.y + 0.5 + (Math.random() - 0.5) * 0.4,
          vx: (Math.random() - 0.5) * 1.3,
          vy: -0.2 - Math.random() * 1.1,
          life: l,
          max: l,
          size: 0.035 + Math.random() * 0.05,
          rgb: Math.random() < 0.5 ? pal.accentRgb : mixRgb(pal.accentRgb, WHITE, 0.6),
          drag: 0.9,
          spark: Math.random() < 0.5,
        });
      }
    }

    // ambient stardust
    if (pdt > 0) {
      this.dustT += pdt;
      let guard = 0;
      while (this.dustT > 0.2 && guard++ < 3) {
        this.dustT -= 0.2;
        const l = 4.5 + Math.random() * 4;
        this.particles.push({
          x: Math.random() * GRID_W,
          y: GRID_H + 0.4,
          vx: (Math.random() - 0.5) * 0.18,
          vy: -(0.12 + Math.random() * 0.22),
          life: l,
          max: l,
          size: 0.022 + Math.random() * 0.032,
          rgb: mixRgb(pal.accent2Rgb, WHITE, 0.3),
          drag: 0.02,
          spark: false,
        });
      }
      this.trim();
    }

    this.drawParticles(ctx, cell, pdt);
    this.drawRings(ctx, cell, pdt);
    this.drawTexts(ctx, cell, pdt);

    // burç banner: announced once per completed constellation
    if (this.banner && pdt > 0) {
      this.banner.life -= pdt;
      if (this.banner.life <= 0) this.banner = null;
    }
    if (this.banner && !view.full) {
      const b = this.banner;
      const k = clamp(b.life / b.max, 0, 1);
      const a = Math.min(1, Math.pow(k, 0.7) * 1.6) * Math.min(1, (1 - k) / 0.14);
      const rise = (1 - k) * cell * 0.35;
      const cx = fw / 2;
      const cy = fh * 0.84 + rise;
      ctx.globalCompositeOperation = 'source-over';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.globalAlpha = a;
      const glow = ctx.createLinearGradient(cx - fw * 0.26, 0, cx + fw * 0.26, 0);
      glow.addColorStop(0, 'rgba(3,5,18,0)');
      glow.addColorStop(0.5, 'rgba(3,5,18,0.72)');
      glow.addColorStop(1, 'rgba(3,5,18,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - fw * 0.26, cy - cell * 1.5, fw * 0.52, cell * 3);
      ctx.fillStyle = rgba(mixRgb(pal.accent2Rgb, WHITE, 0.3), 0.85);
      ctx.font = `600 ${(cell * 0.3).toFixed(1)}px ${FONT_DISPLAY}`;
      ctx.fillText(`BURÇ ${b.numeral}`, cx, cy - cell * 0.78);
      ctx.fillStyle = rgba(mixRgb(pal.accentRgb, WHITE, 0.3), 0.98);
      ctx.shadowColor = rgba(pal.accentRgb, 0.65);
      ctx.shadowBlur = cell * 0.9;
      ctx.font = `900 ${(cell * 0.78).toFixed(1)}px ${FONT_DISPLAY}`;
      ctx.fillText(b.name, cx, cy + cell * 0.18);
      ctx.restore();
    }

    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // impact flash
    if (this.flash > 0.002) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(this.flashRgb, this.flash);
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      this.flash = Math.max(0, this.flash - dt * 1.9);
    } else {
      this.flash = 0;
    }
  }
}
