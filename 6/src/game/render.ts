import { GameEngine } from './engine';
import { drawGlow, glowSprite } from './sprites';
import { GRID, type Layout, type Point } from './types';

type RGB = [number, number, number];

interface Palette {
  bgInner: RGB;
  bgOuter: RGB;
  nebulaA: RGB;
  nebulaB: RGB;
  boardInner: RGB;
  boardOuter: RGB;
  ring: RGB;
  star: RGB;
}

const KEYS: Palette[] = [
  {
    bgInner: [16, 29, 50],
    bgOuter: [4, 7, 15],
    nebulaA: [46, 96, 168],
    nebulaB: [92, 62, 138],
    boardInner: [16, 28, 46],
    boardOuter: [8, 15, 27],
    ring: [214, 182, 126],
    star: [140, 228, 255],
  },
  {
    bgInner: [14, 36, 52],
    bgOuter: [4, 9, 16],
    nebulaA: [42, 140, 152],
    nebulaB: [76, 74, 156],
    boardInner: [14, 32, 46],
    boardOuter: [7, 16, 26],
    ring: [222, 190, 130],
    star: [158, 242, 255],
  },
  {
    bgInner: [34, 24, 52],
    bgOuter: [8, 5, 16],
    nebulaA: [132, 72, 150],
    nebulaB: [182, 92, 92],
    boardInner: [28, 20, 44],
    boardOuter: [12, 9, 23],
    ring: [232, 184, 126],
    star: [190, 224, 255],
  },
  {
    bgInner: [46, 22, 34],
    bgOuter: [10, 5, 11],
    nebulaA: [170, 72, 76],
    nebulaB: [196, 126, 62],
    boardInner: [36, 18, 30],
    boardOuter: [15, 8, 15],
    ring: [244, 196, 130],
    star: [255, 214, 190],
  },
];

const rgb = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function paletteFor(stars: number): Palette {
  const p = Math.min(1, stars / 25) * (KEYS.length - 1);
  const i = Math.min(KEYS.length - 2, Math.floor(p));
  const t = p - i;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  return {
    bgInner: mix(a.bgInner, b.bgInner, t),
    bgOuter: mix(a.bgOuter, b.bgOuter, t),
    nebulaA: mix(a.nebulaA, b.nebulaA, t),
    nebulaB: mix(a.nebulaB, b.nebulaB, t),
    boardInner: mix(a.boardInner, b.boardInner, t),
    boardOuter: mix(a.boardOuter, b.boardOuter, t),
    ring: mix(a.ring, b.ring, t),
    star: mix(a.star, b.star, t),
  };
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  depth: number;
  hue: number;
}

function makeStars(count: number): Star[] {
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const out: Star[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: rand(),
      y: rand(),
      r: 0.45 + rand() * 1.45,
      phase: rand() * Math.PI * 2,
      speed: 0.5 + rand() * 2.2,
      depth: 0.3 + rand() * 0.9,
      hue: rand(),
    });
  }
  return out;
}

const STARS = makeStars(190);
const GOLD_GLOW = () => glowSprite('rgba(255,245,210,0.95)', 'rgba(255,178,78,0.45)');
const BLUE_GLOW = () => glowSprite('rgba(240,255,255,0.95)', 'rgba(96,205,255,0.45)');
const ROSE_GLOW = () => glowSprite('rgba(255,245,235,0.95)', 'rgba(255,120,185,0.48)');
const AMBER_GLOW = () => glowSprite('rgba(255,235,185,0.9)', 'rgba(255,140,55,0.38)');

export function computeLayout(width: number, height: number): Layout {
  const compact = width < 1180;
  const boardPx = compact
    ? Math.min(height * 0.68, width * 0.88, 660)
    : Math.min(height * 0.705, width * 0.56, 790);
  const cell = boardPx / GRID;
  const cx = width * 0.5;
  const cy = height * (compact ? 0.51 : 0.515);
  return {
    width,
    height,
    boardPx,
    cell,
    boardLeft: cx - boardPx / 2,
    boardTop: cy - boardPx / 2,
    cx,
    cy,
    ringRadius: boardPx * 0.675,
    compact,
  };
}

// ---------- Offscreen scene cache (static layers rebuilt only on resize / palette shift) ----------

interface SceneCache {
  key: string;
  bg: HTMLCanvasElement;
  board: HTMLCanvasElement;
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
}

let scene: SceneCache | null = null;

function offscreen(w: number, h: number, dpr: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * dpr));
  c.height = Math.max(1, Math.round(h * dpr));
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  return { c, g };
}

function getScene(L: Layout, stars: number): SceneCache {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const key = `${L.width}|${L.height}|${Math.floor(stars * 2)}|${dpr}`;
  if (scene && scene.key === key) return scene;

  const pal = paletteFor(stars);
  const { width: w, height: h, cx, cy, ringRadius: R, cell } = L;

  // Background gradient + nebulae + vignette
  const bg = offscreen(w, h, dpr);
  {
    const g = bg.g;
    const grad = g.createRadialGradient(cx, cy * 0.9, 0, cx, cy, Math.max(w, h) * 0.78);
    grad.addColorStop(0, rgb(pal.bgInner));
    grad.addColorStop(0.55, rgb(mix(pal.bgInner, pal.bgOuter, 0.65)));
    grad.addColorStop(1, rgb(pal.bgOuter));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    g.globalCompositeOperation = 'lighter';
    const blobs = [
      { x: cx - w * 0.26, y: cy - h * 0.2, r: Math.max(w, h) * 0.42, c: pal.nebulaA, a: 0.095 },
      { x: cx + w * 0.27, y: cy + h * 0.22, r: Math.max(w, h) * 0.4, c: pal.nebulaB, a: 0.085 },
      { x: cx, y: cy - h * 0.32, r: Math.max(w, h) * 0.3, c: pal.nebulaA, a: 0.05 },
    ];
    for (const b of blobs) {
      const ng = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      ng.addColorStop(0, rgb(b.c, b.a));
      ng.addColorStop(1, rgb(b.c, 0));
      g.fillStyle = ng;
      g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }
    g.globalCompositeOperation = 'source-over';

    const v = g.createRadialGradient(cx, cy, Math.min(w, h) * 0.28, cx, cy, Math.max(w, h) * 0.76);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  }

  // Bake the static astrolabe halo, concentric rings, spokes and cardinal stars into bg
  {
    const g = bg.g;
    g.save();
    g.translate(cx, cy);
    const halo = g.createRadialGradient(0, 0, R * 0.4, 0, 0, R * 1.22);
    halo.addColorStop(0, rgb(pal.ring, 0.045));
    halo.addColorStop(0.7, rgb(pal.ring, 0.02));
    halo.addColorStop(1, rgb(pal.ring, 0));
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 0, R * 1.22, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = rgb(pal.ring, 0.08);
    g.lineWidth = 0.8;
    for (const f of [0.76, 0.715]) {
      g.beginPath();
      g.arc(0, 0, R * f, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.strokeStyle = rgb(pal.ring, i % 3 === 0 ? 0.1 : 0.045);
      g.beginPath();
      g.moveTo(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72);
      g.lineTo(Math.cos(a) * R * 1.06, Math.sin(a) * R * 1.06);
      g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
      drawFourPointStar(g, Math.cos(a) * R * 1.03, Math.sin(a) * R * 1.03, 8, rgb(pal.ring, 0.45));
    }
    g.restore();
  }

  // Board slab (shadow, bevel, obsidian chart, grid, corners)
  const pad = Math.max(10, cell * 0.36);
  const boardX = L.boardLeft - pad - 10;
  const boardY = L.boardTop - pad - 14;
  const boardW = L.boardPx + pad * 2 + 20;
  const boardH = L.boardPx + pad * 2 + 30;
  const board = offscreen(boardW, boardH, dpr);
  {
    const g = board.g;
    const x = L.boardLeft - boardX;
    const y = L.boardTop - boardY;
    const ox = x - pad;
    const oy = y - pad;
    const S = L.boardPx;
    const os = S + pad * 2;
    const gold = pal.ring;
    const bx = x + S / 2;
    const by = y + S / 2;

    for (let i = 4; i >= 1; i--) {
      g.fillStyle = `rgba(0,0,0,${0.08 * (5 - i)})`;
      g.fillRect(ox + i * 1.2, oy + i * 3.4, os, os);
    }

    const frame = g.createLinearGradient(ox, oy, ox + os, oy + os);
    frame.addColorStop(0, rgb(mix(gold, [20, 24, 34], 0.72)));
    frame.addColorStop(0.28, rgb(mix(gold, [14, 18, 28], 0.88)));
    frame.addColorStop(0.72, rgb(mix(gold, [8, 11, 20], 0.93)));
    frame.addColorStop(1, rgb(mix(gold, [26, 24, 30], 0.78)));
    g.fillStyle = frame;
    g.fillRect(ox, oy, os, os);

    g.strokeStyle = rgb(gold, 0.38);
    g.lineWidth = 1;
    g.strokeRect(ox + 0.5, oy + 0.5, os - 1, os - 1);
    g.strokeStyle = rgb(gold, 0.14);
    g.strokeRect(ox + pad * 0.42, oy + pad * 0.42, os - pad * 0.84, os - pad * 0.84);

    const inner = g.createRadialGradient(bx, by, S * 0.05, bx, by, S * 0.78);
    inner.addColorStop(0, rgb(pal.boardInner));
    inner.addColorStop(1, rgb(pal.boardOuter));
    g.fillStyle = inner;
    g.fillRect(x, y, S, S);

    g.save();
    g.beginPath();
    g.rect(x, y, S, S);
    g.clip();

    g.strokeStyle = rgb(gold, 0.055);
    g.lineWidth = 1;
    for (const f of [0.52, 0.76, 1.02, 1.35]) {
      g.beginPath();
      g.arc(bx, by, S * f, 0, Math.PI * 2);
      g.stroke();
    }

    g.strokeStyle = 'rgba(170,205,235,0.045)';
    g.beginPath();
    for (let i = 1; i < GRID; i++) {
      const gx = Math.round(x + i * cell) + 0.5;
      const gy = Math.round(y + i * cell) + 0.5;
      g.moveTo(gx, y);
      g.lineTo(gx, y + S);
      g.moveTo(x, gy);
      g.lineTo(x + S, gy);
    }
    g.stroke();

    g.strokeStyle = rgb(gold, 0.11);
    g.lineWidth = 0.8;
    g.beginPath();
    for (let iy = 2; iy < GRID; iy += 4) {
      for (let ix = 2; ix < GRID; ix += 4) {
        const px = x + ix * cell;
        const py = y + iy * cell;
        g.moveTo(px - 3, py);
        g.lineTo(px + 3, py);
        g.moveTo(px, py - 3);
        g.lineTo(px, py + 3);
      }
    }
    g.stroke();
    g.restore();

    g.strokeStyle = rgb(gold, 0.26);
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, S - 1, S - 1);

    const bLen = cell * 0.95;
    const corners: [number, number, number, number][] = [
      [ox + 3, oy + 3, 1, 1],
      [ox + os - 3, oy + 3, -1, 1],
      [ox + 3, oy + os - 3, 1, -1],
      [ox + os - 3, oy + os - 3, -1, -1],
    ];
    g.strokeStyle = rgb(gold, 0.65);
    g.lineWidth = 1.6;
    g.beginPath();
    for (const [cxp, cyp, sx, sy] of corners) {
      g.moveTo(cxp + sx * bLen, cyp);
      g.lineTo(cxp, cyp);
      g.lineTo(cxp, cyp + sy * bLen);
    }
    g.stroke();
    for (const [cxp, cyp, sx, sy] of corners) {
      drawFourPointStar(g, cxp + sx * bLen * 0.42, cyp + sy * bLen * 0.42, 3.2, rgb(gold, 0.5));
    }
  }

  const built: SceneCache = {
    key,
    bg: bg.c,
    board: board.c,
    boardX,
    boardY,
    boardW,
    boardH,
  };
  scene = built;
  return built;
}

// ---------- Per-frame rendering ----------

export function render(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  L: Layout,
  mouse: Point
): void {
  const pal = paletteFor(engine.stars);
  const t = engine.time;
  const sc = getScene(L, engine.stars);

  ctx.save();
  if (engine.shake > 0.1) {
    ctx.translate((Math.random() - 0.5) * engine.shake, (Math.random() - 0.5) * engine.shake);
  }

  ctx.drawImage(sc.bg, 0, 0, L.width, L.height);
  drawTwinklingStars(ctx, L, t, mouse);
  drawRotatingAstrolabe(ctx, L, pal, t);

  ctx.drawImage(sc.board, sc.boardX, sc.boardY, sc.boardW, sc.boardH);
  drawBoardShimmer(ctx, L, pal, t);
  drawBoardLighting(ctx, engine, L);
  drawRipples(ctx, engine, L);
  drawFood(ctx, engine, L, pal, t);
  drawSnake(ctx, engine, L, t);
  drawParticles(ctx, engine, L);
  drawFloatTexts(ctx, engine, L);
  drawFlash(ctx, L, pal, engine.flash);

  ctx.restore();
}

function drawRotatingAstrolabe(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  pal: Palette,
  t: number
): void {
  const { cx, cy, ringRadius: R } = L;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.014);

  ctx.strokeStyle = rgb(pal.ring, 0.2);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgb(pal.ring, 0.1);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.955, 0, Math.PI * 2);
  ctx.stroke();

  for (const [mod, r0, alpha, lw] of [
    [1, 0.947, 0.11, 0.7],
    [5, 0.938, 0.22, 0.7],
    [10, 0.925, 0.4, 1.2],
  ] as const) {
    ctx.strokeStyle = rgb(pal.ring, alpha);
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i < 120; i++) {
      if (i % mod !== 0) continue;
      const a = (i / 120) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * R * r0, Math.sin(a) * R * r0);
      ctx.lineTo(Math.cos(a) * R * 0.982, Math.sin(a) * R * 0.982);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = rgb(pal.ring, 0.32);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = R * 0.9;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    const ca = Math.cos(a + Math.PI / 2);
    const sa = Math.sin(a + Math.PI / 2);
    const pt = (u: number, v: number): [number, number] => [x + u * ca - v * sa, y + u * sa + v * ca];
    const [x0, y0] = pt(0, -5);
    const [x1, y1] = pt(3.2, 0);
    const [x2, y2] = pt(0, 5);
    const [x3, y3] = pt(-3.2, 0);
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.closePath();
  }
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-t * 0.022);
  ctx.strokeStyle = rgb(pal.ring, 0.16);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const start = (i / 8) * Math.PI * 2 + 0.12;
    ctx.moveTo(Math.cos(start) * R * 0.83, Math.sin(start) * R * 0.83);
    ctx.arc(0, 0, R * 0.83, start, start + Math.PI / 4 - 0.24);
  }
  ctx.stroke();
  ctx.restore();
}

function drawTwinklingStars(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  t: number,
  mouse: Point
): void {
  const { width: w, height: h } = L;
  const px = (mouse.x - 0.5) * 26;
  const py = (mouse.y - 0.5) * 18;
  for (const s of STARS) {
    const sx = ((s.x * w - px * s.depth) % w + w) % w;
    const sy = ((s.y * h - py * s.depth) % h + h) % h;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
    const alpha = tw * (0.25 + s.depth * 0.45);
    ctx.fillStyle = s.hue > 0.78 ? `rgba(255,228,185,${alpha})` : s.hue > 0.45 ? `rgba(200,230,255,${alpha})` : `rgba(255,255,255,${alpha})`;
    if (s.r < 1.3) {
      ctx.fillRect(sx - s.r, sy - s.r, s.r * 2, s.r * 2);
    } else {
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.r > 1.6 && tw > 0.85) {
        ctx.strokeStyle = `rgba(255,245,220,${alpha * 0.4})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(sx - s.r * 3.2, sy);
        ctx.lineTo(sx + s.r * 3.2, sy);
        ctx.moveTo(sx, sy - s.r * 3.2);
        ctx.lineTo(sx, sy + s.r * 3.2);
        ctx.stroke();
      }
    }
  }
}

function drawBoardShimmer(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  pal: Palette,
  t: number
): void {
  const { boardLeft: x, boardTop: y, boardPx: S } = L;
  const sweep = ((t * 0.08) % 1) * (S * 1.6) - S * 0.3;
  const shimmer = ctx.createLinearGradient(x + sweep - 60, y, x + sweep + 60, y + S);
  shimmer.addColorStop(0, rgb(pal.ring, 0));
  shimmer.addColorStop(0.5, rgb(pal.ring, 0.025));
  shimmer.addColorStop(1, rgb(pal.ring, 0));
  ctx.fillStyle = shimmer;
  ctx.fillRect(x, y, S, S);
}

function drawBoardLighting(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  L: Layout
): void {
  const { boardLeft: x, boardTop: y, boardPx: S, cell } = L;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, S, S);
  ctx.clip();

  const alpha = engine.state === 'dead' ? engine.deathFade : 1;
  if (engine.segments.length && alpha > 0.01) {
    const a = engine.interp;
    const cur = engine.segments[0];
    const prev = engine.prevSegments[0] ?? cur;
    const hx = x + (prev.x + (cur.x - prev.x) * a + 0.5) * cell;
    const hy = y + (prev.y + (cur.y - prev.y) * a + 0.5) * cell;
    drawGlow(ctx, GOLD_GLOW(), hx, hy, cell * 9.5, 0.22 * alpha);
    drawGlow(ctx, AMBER_GLOW(), hx, hy, cell * 5.2, 0.18 * alpha);
  }
  const fx = x + (engine.food.x + 0.5) * cell;
  const fy = y + (engine.food.y + 0.5) * cell;
  const pulse = 0.85 + 0.15 * Math.sin(engine.time * 3.5);
  drawGlow(
    ctx,
    engine.food.kind === 'supernova' ? ROSE_GLOW() : BLUE_GLOW(),
    fx,
    fy,
    cell * 7 * pulse,
    0.34
  );

  ctx.restore();
}

function drawRipples(ctx: CanvasRenderingContext2D, engine: GameEngine, L: Layout): void {
  if (!engine.ripples.length) return;
  const { boardLeft: x, boardTop: y, cell } = L;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, L.boardPx, L.boardPx);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  for (const r of engine.ripples) {
    ctx.globalAlpha = Math.pow(r.life / r.maxLife, 1.4);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width * (cell / 34);
    ctx.beginPath();
    ctx.arc(x + r.x * cell, y + r.y * cell, r.radius * cell, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFood(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  L: Layout,
  pal: Palette,
  t: number
): void {
  const f = engine.food;
  const { boardLeft: bx, boardTop: by, cell } = L;
  const gx = bx + (f.x + 0.5) * cell;
  const gy = by + (f.y + 0.5) * cell;
  const age = Math.max(0, t - f.spawnTime);
  const arrive = Math.min(1, age / 0.32);
  const pop = 1 + 0.35 * Math.sin(arrive * Math.PI) * (1 - arrive) + (1 - arrive) * 0.55;
  const hover = Math.sin(t * 3.1) * cell * 0.09 - (1 - arrive) * cell * 1.2;
  const pulse = 0.9 + 0.1 * Math.sin(t * 4.2);
  const supernova = f.kind === 'supernova';
  const col = supernova ? ([255, 190, 220] as RGB) : pal.star;

  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.ellipse(gx, gy + cell * 0.22, Math.max(0.01, cell * 0.24 * arrive), Math.max(0.01, cell * 0.09 * arrive), 0, 0, Math.PI * 2);
  ctx.fill();

  const sy = gy + hover;
  drawGlow(
    ctx,
    supernova ? ROSE_GLOW() : BLUE_GLOW(),
    gx,
    sy,
    cell * (supernova ? 6 : 4.4) * pulse,
    0.72 * arrive
  );

  if (supernova) {
    const frac = Math.max(0, Math.min(1, f.ttl / 10.5));
    ctx.save();
    ctx.strokeStyle = 'rgba(255,190,225,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gx, sy, cell * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = frac < 0.3 ? '#ff7a8c' : '#ffd0aa';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(gx, sy, cell * 0.6, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(gx, sy);
  ctx.rotate(t * (supernova ? 1.3 : 0.75));
  const R = cell * (supernova ? 0.48 : 0.42) * pop;
  ctx.globalCompositeOperation = 'lighter';

  ctx.save();
  ctx.rotate(Math.PI / 4);
  drawFourPointStar(ctx, 0, 0, R * 0.72, rgb(col, 0.62));
  ctx.restore();

  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, rgb(col, 0.95));
  grad.addColorStop(1, rgb(col, 0.25));
  drawFourPointStar(ctx, 0, 0, R, grad);

  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (let i = 0; i < 3; i++) {
    const a = t * 1.9 + (i * Math.PI * 2) / 3;
    const r = cell * (0.44 + 0.06 * Math.sin(t * 2 + i));
    ctx.fillStyle = rgb(col, 0.65);
    ctx.beginPath();
    ctx.arc(gx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.65, cell * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSnake(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  L: Layout,
  t: number
): void {
  const n = engine.segments.length;
  if (!n) return;
  const { boardLeft: bx, boardTop: by, cell } = L;
  const alpha = engine.interp;
  const fade = engine.state === 'dead' ? engine.deathFade : 1;
  if (fade <= 0.005) return;

  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const cur = engine.segments[i];
    const prev = engine.prevSegments[i] ?? engine.prevSegments[engine.prevSegments.length - 1] ?? cur;
    pts.push({
      x: bx + (prev.x + (cur.x - prev.x) * alpha + 0.5) * cell,
      y: by + (prev.y + (cur.y - prev.y) * alpha + 0.5) * cell,
    });
  }

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const smoothPath = (from: number, to: number) => {
    ctx.beginPath();
    ctx.moveTo(pts[from].x, pts[from].y);
    for (let i = from - 1; i > to; i--) {
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i - 1].x) / 2, (pts[i].y + pts[i - 1].y) / 2);
    }
    ctx.lineTo(pts[to].x, pts[to].y);
  };

  ctx.globalCompositeOperation = 'lighter';
  smoothPath(0, n - 1);
  ctx.strokeStyle = 'rgba(255,155,60,0.075)';
  ctx.lineWidth = cell * 1.85;
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';

  for (let i = n - 1; i >= 1; i--) {
    const frac = i / Math.max(1, n - 1);
    const pulse = 1 + 0.045 * Math.sin(t * 6 - i * 0.8);
    const w = cell * (0.82 - frac * 0.44) * pulse * (1 + engine.eatPop * 0.08);
    const hue = 44 - frac * 26;
    const light = 69 - frac * 18;

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `hsla(${hue}, 95%, ${light}%, 0.16)`;
    ctx.lineWidth = w * 1.75;
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i - 1].x, pts[i - 1].y);
    ctx.stroke();

    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = `hsl(${hue + 3}, 98%, ${light + 1}%)`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i - 1].x, pts[i - 1].y);
    ctx.stroke();

    if (frac < 0.78) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,250,225,${0.52 * (1 - frac)})`;
      ctx.lineWidth = w * 0.28;
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i - 1].x, pts[i - 1].y);
      ctx.stroke();
    }
  }

  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,248,215,0.5)';
  for (let i = 2; i < n; i += 2) {
    const frac = i / (n - 1);
    ctx.globalAlpha = fade * (0.55 * (1 - frac * 0.7));
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, cell * (0.085 - frac * 0.04), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = fade;

  const h = pts[0];
  const p1 = pts[Math.min(1, n - 1)];
  const angle = n === 1 ? 0 : Math.atan2(h.y - p1.y, h.x - p1.x);
  const pop = 1 + engine.eatPop * 0.3;
  const headLen = cell * 0.66 * pop;
  const headWid = cell * 0.45 * pop;

  drawGlow(ctx, GOLD_GLOW(), h.x, h.y, cell * 4.3 * (1 + engine.eatPop * 0.4), 0.65);
  drawGlow(ctx, AMBER_GLOW(), h.x, h.y, cell * 2.2, 0.5);

  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';

  const hg = ctx.createRadialGradient(headLen * 0.15, 0, 0, 0, 0, headLen * 1.2);
  hg.addColorStop(0, '#fffef0');
  hg.addColorStop(0.35, '#ffe398');
  hg.addColorStop(0.75, '#ffad45');
  hg.addColorStop(1, '#e8702a');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(headLen * 1.12, 0);
  ctx.quadraticCurveTo(headLen * 0.35, headWid * 1.02, -headLen * 0.52, headWid * 0.72);
  ctx.quadraticCurveTo(-headLen * 0.82, 0, -headLen * 0.52, -headWid * 0.72);
  ctx.quadraticCurveTo(headLen * 0.35, -headWid * 1.02, headLen * 1.12, 0);
  ctx.closePath();
  ctx.fill();

  const ex = headLen * 0.32;
  const ey = headWid * 0.48;
  ctx.fillStyle = '#2a1408';
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.ellipse(ex, s * ey, cell * 0.058, cell * 0.075, s * 0.22, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(ex + cell * 0.038, s * ey - cell * 0.02);
    ctx.arc(ex + cell * 0.018, s * ey - cell * 0.02, cell * 0.02, 0, Math.PI * 2);
  }
  ctx.fill();

  if (Math.sin(t * 2.3) > 0.93) {
    ctx.strokeStyle = '#ffcf72';
    ctx.lineWidth = Math.max(1.2, cell * 0.045);
    ctx.beginPath();
    ctx.moveTo(headLen * 1.05, 0);
    ctx.lineTo(headLen * 1.45, 0);
    ctx.lineTo(headLen * 1.65, -cell * 0.09);
    ctx.moveTo(headLen * 1.45, 0);
    ctx.lineTo(headLen * 1.65, cell * 0.09);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, engine: GameEngine, L: Layout): void {
  if (!engine.particles.length) return;
  const { boardLeft: x, boardTop: y, cell } = L;
  ctx.save();
  for (const p of engine.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    const px = x + p.x * cell;
    const py = y + p.y * cell;
    const r = Math.max(0.6, p.size * cell * (0.4 + 0.6 * a));
    ctx.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
    if (p.glow && r > 1.6) {
      ctx.globalAlpha = a * 0.22;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloatTexts(ctx: CanvasRenderingContext2D, engine: GameEngine, L: Layout): void {
  if (!engine.floatTexts.length) return;
  const { boardLeft: x, boardTop: y, cell } = L;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of engine.floatTexts) {
    ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
    const size = Math.max(13, cell * 0.55 * ft.scale);
    ctx.font = `700 ${size}px Cinzel, Georgia, serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, x + ft.x * cell, y + ft.y * cell);
  }
  ctx.restore();
}

function drawFlash(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  pal: Palette,
  flash: number
): void {
  if (flash <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgb(mix(pal.ring, [255, 255, 255], 0.5), flash * 0.22);
  ctx.fillRect(0, 0, L.width, L.height);
  ctx.restore();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string | CanvasGradient
): void {
  const inner = r * 0.22;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + inner * 0.4, y - inner * 0.4, x + r, y);
  ctx.quadraticCurveTo(x + inner * 0.4, y + inner * 0.4, x, y + r);
  ctx.quadraticCurveTo(x - inner * 0.4, y + inner * 0.4, x - r, y);
  ctx.quadraticCurveTo(x - inner * 0.4, y - inner * 0.4, x, y - r);
  ctx.closePath();
  ctx.fill();
}
