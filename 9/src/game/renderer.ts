import type { AbyssGame } from './engine';
import { STAGES } from './engine';
import { GRID_H, GRID_W, type Enemy, type Point } from './types';

type Layout = { x: number; y: number; cell: number; w: number; h: number };
type RGB = { r: number; g: number; b: number };

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (x: number, y = 0, z = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
const hexRgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};
const rgba = (hex: string, alpha: number) => {
  const { r, g, b } = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
};

const dust = Array.from({ length: 125 }, (_, i) => ({
  x: hash(i, 2),
  y: hash(i, 7),
  size: 0.35 + hash(i, 9) * 1.5,
  speed: 0.15 + hash(i, 4) * 0.7,
  drift: hash(i, 13) * TAU,
  depth: hash(i, 18),
}));

function layout(g: AbyssGame): Layout {
  const top = clamp(g.height * 0.14, 104, 150);
  const bottom = clamp(g.height * 0.065, 48, 70);
  const side = clamp(g.width * 0.052, 26, 100);
  const cell = Math.max(8, Math.min((g.width - side * 2) / GRID_W, (g.height - top - bottom) / GRID_H));
  const w = cell * GRID_W;
  const h = cell * GRID_H;
  return { x: (g.width - w) / 2, y: top + (g.height - top - bottom - h) / 2, cell, w, h };
}

function roundedPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawOcean(g: AbyssGame, color: string) {
  const { ctx, width: w, height: h, time } = g;
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#07131e');
  base.addColorStop(0.45, '#030b13');
  base.addColorStop(1, '#01060c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.68, h * 0.37, 0, w * 0.68, h * 0.37, Math.max(w, h) * 0.72);
  glow.addColorStop(0, rgba(color, 0.075));
  glow.addColorStop(0.48, rgba(color, 0.018));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1;
  for (let j = 0; j < 8; j++) {
    const yy = h * (0.08 + j * 0.13);
    ctx.beginPath();
    for (let x = -40; x <= w + 40; x += 35) {
      const y = yy + Math.sin(x * 0.006 + time * (0.12 + j * 0.008) + j) * (20 + j * 3) + Math.sin(x * 0.014 - time * 0.08) * 7;
      if (x === -40) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(color, 0.075 - j * 0.004);
    ctx.stroke();
  }
  ctx.restore();

  for (const p of dust) {
    const y = ((p.y - time * 0.006 * p.speed + 2) % 1) * h;
    const x = (p.x + Math.sin(time * 0.09 * p.speed + p.drift) * 0.014) * w;
    const alpha = 0.1 + p.depth * 0.32;
    ctx.fillStyle = p.depth > 0.78 ? rgba(color, alpha) : `rgba(176,209,215,${alpha * 0.65})`;
    ctx.beginPath();
    ctx.arc(x, y, p.size * (0.5 + p.depth), 0, TAU);
    ctx.fill();
  }
}

function drawVignette(g: AbyssGame) {
  const { ctx, width: w, height: h } = g;
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.24, w / 2, h / 2, Math.max(w, h) * 0.69);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.72, 'rgba(0,3,8,0.13)');
  v.addColorStop(1, 'rgba(0,2,7,0.72)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function drawAttractSerpent(g: AbyssGame) {
  const { ctx, width: w, height: h, time } = g;
  const points: Point[] = [];
  for (let i = 0; i < 46; i++) {
    const u = time * 0.12 - i * 0.026 + 0.7;
    points.push({
      x: w * (0.57 + Math.cos(u) * 0.39),
      y: h * (0.53 + Math.sin(u * 1.35) * 0.29),
    });
  }
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#4cf4d4';
  ctx.shadowBlur = 32;
  ctx.strokeStyle = 'rgba(41,206,187,0.23)';
  ctx.lineWidth = Math.max(18, h * 0.036);
  tracePath(ctx, points);
  ctx.stroke();
  ctx.shadowBlur = 0;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1e7b85');
  grad.addColorStop(0.55, '#50e7ca');
  grad.addColorStop(1, '#b4fff0');
  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(9, h * 0.019);
  tracePath(ctx, points);
  ctx.stroke();
  points.forEach((p, i) => {
    if (i % 2) return;
    const r = Math.max(2, h * 0.011 * (1 - i / 65));
    ctx.fillStyle = i % 4 ? 'rgba(184,255,239,0.14)' : 'rgba(2,32,43,0.24)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fill();
  });
  const head = points[0];
  const angle = Math.atan2(head.y - points[1].y, head.x - points[1].x);
  ctx.translate(head.x, head.y);
  ctx.rotate(angle);
  ctx.fillStyle = '#7df5dc';
  ctx.shadowColor = '#64ffdd';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.ellipse(0, 0, h * 0.025, h * 0.018, 0, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#effff7';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(h * 0.007, s * h * 0.012, h * 0.004, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#06232c';
    ctx.beginPath();
    ctx.arc(h * 0.0085, s * h * 0.012, h * 0.002, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#effff7';
  }
  ctx.restore();
}

function tracePath(ctx: CanvasRenderingContext2D, points: Point[]) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  if (points.length === 1) return;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2;
    const my = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
  }
  ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
}

function drawArenaFloor(g: AbyssGame, l: Layout, color: string) {
  const { ctx, time } = g;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 45;
  roundedPath(ctx, l.x, l.y, l.w, l.h, l.cell * 0.4);
  ctx.fillStyle = '#050e16';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.clip();

  const floor = ctx.createRadialGradient(l.x + l.w * 0.5, l.y + l.h * 0.45, 0, l.x + l.w * 0.5, l.y + l.h * 0.45, l.w * 0.65);
  floor.addColorStop(0, rgba(color, 0.038));
  floor.addColorStop(0.5, 'rgba(5,18,27,0.34)');
  floor.addColorStop(1, 'rgba(1,7,13,0.7)');
  ctx.fillStyle = floor;
  ctx.fillRect(l.x, l.y, l.w, l.h);

  ctx.lineWidth = 1;
  for (let x = 0; x <= GRID_W; x++) {
    ctx.strokeStyle = x % 5 === 0 ? rgba(color, 0.045) : 'rgba(133,187,194,0.018)';
    ctx.beginPath();
    ctx.moveTo(l.x + x * l.cell, l.y);
    ctx.lineTo(l.x + x * l.cell, l.y + l.h);
    ctx.stroke();
  }
  for (let y = 0; y <= GRID_H; y++) {
    ctx.strokeStyle = y % 4 === 0 ? rgba(color, 0.045) : 'rgba(133,187,194,0.018)';
    ctx.beginPath();
    ctx.moveTo(l.x, l.y + y * l.cell);
    ctx.lineTo(l.x + l.w, l.y + y * l.cell);
    ctx.stroke();
  }
  for (let y = 2; y < GRID_H; y += 4) {
    for (let x = 3; x < GRID_W; x += 5) {
      const pulse = 0.04 + (Math.sin(time * 0.6 + x * 2 + y) + 1) * 0.018;
      ctx.fillStyle = rgba(color, pulse);
      ctx.beginPath();
      ctx.arc(l.x + x * l.cell, l.y + y * l.cell, 1, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  roundedPath(ctx, l.x, l.y, l.w, l.h, l.cell * 0.4);
  ctx.strokeStyle = rgba(color, 0.18);
  ctx.lineWidth = 1;
  ctx.stroke();
  roundedPath(ctx, l.x - 5, l.y - 5, l.w + 10, l.h + 10, l.cell * 0.48);
  ctx.strokeStyle = 'rgba(129,185,193,0.06)';
  ctx.stroke();

  const bracket = l.cell * 0.9;
  ctx.strokeStyle = rgba(color, 0.55);
  ctx.lineWidth = 1.5;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = sx === 1 ? l.x : l.x + l.w;
    const y = sy === 1 ? l.y : l.y + l.h;
    ctx.beginPath();
    ctx.moveTo(x + sx * 10, y + sy * bracket);
    ctx.lineTo(x + sx * 10, y + sy * 10);
    ctx.lineTo(x + sx * bracket, y + sy * 10);
    ctx.stroke();
  }
}

function drawObstacles(g: AbyssGame, l: Layout, color: string) {
  const { ctx } = g;
  for (const p of g.obstacles) {
    const cx = l.x + (p.x + 0.5) * l.cell;
    const cy = l.y + (p.y + 0.5) * l.cell;
    const seed = hash(p.x, p.y);
    const sides = 7;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(seed * TAU);
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = l.cell * 0.3;
    ctx.shadowOffsetY = l.cell * 0.14;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = i / sides * TAU;
      const r = l.cell * (0.39 + hash(p.x, p.y, i) * 0.1);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const rock = ctx.createRadialGradient(-l.cell * 0.16, -l.cell * 0.2, 0, 0, 0, l.cell * 0.55);
    rock.addColorStop(0, '#28404a');
    rock.addColorStop(0.38, '#142b36');
    rock.addColorStop(1, '#07121c');
    ctx.fillStyle = rock;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(112,158,165,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = rgba(color, 0.21);
    ctx.beginPath();
    ctx.moveTo(-l.cell * 0.23, -l.cell * 0.12);
    ctx.lineTo(-l.cell * 0.02, l.cell * 0.02);
    ctx.lineTo(l.cell * 0.11, l.cell * 0.28);
    ctx.moveTo(-l.cell * 0.02, l.cell * 0.02);
    ctx.lineTo(l.cell * 0.24, -l.cell * 0.13);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = hash(p.x, p.y, i + 20) * TAU;
      const r = l.cell * 0.29;
      ctx.fillStyle = i === 0 ? rgba(color, 0.32) : 'rgba(101,139,144,0.3)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, l.cell * (0.025 + hash(p.y, i) * 0.035), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawTelegraphs(g: AbyssGame, l: Layout) {
  const { ctx, time } = g;
  const b = g.boss;
  if (b && (b.phase === 'lineTell' || b.phase === 'lineFire')) {
    const fire = b.phase === 'lineFire';
    const lanes = b.axis === 'cross' ? [{ axis: 'row', lane: b.lane }, { axis: 'col', lane: b.lane2 }] : [{ axis: b.axis, lane: b.lane }];
    for (const item of lanes) {
      const horizontal = item.axis === 'row';
      const x = horizontal ? l.x : l.x + item.lane * l.cell;
      const y = horizontal ? l.y + item.lane * l.cell : l.y;
      const w = horizontal ? l.w : l.cell;
      const h = horizontal ? l.cell : l.h;
      ctx.save();
      if (fire) {
        ctx.shadowColor = b.final ? '#ff765f' : '#b798ff';
        ctx.shadowBlur = l.cell * 0.65;
        ctx.fillStyle = b.final ? 'rgba(255,100,75,0.4)' : 'rgba(172,139,255,0.38)';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,238,223,0.68)';
        if (horizontal) ctx.fillRect(x, y + h * 0.43, w, h * 0.14);
        else ctx.fillRect(x + w * 0.43, y, w * 0.14, h);
      } else {
        const pulse = 0.045 + (Math.sin(time * 18) + 1) * 0.025;
        ctx.fillStyle = b.final ? `rgba(255,114,88,${pulse})` : `rgba(185,151,255,${pulse})`;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = b.final ? 'rgba(255,157,116,0.68)' : 'rgba(203,176,255,0.64)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([l.cell * 0.28, l.cell * 0.22]);
        ctx.lineDashOffset = -time * l.cell * 2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      }
      ctx.restore();
    }
  }
  if (b && b.phase === 'radialTell') {
    const cx = l.x + b.x * l.cell;
    const cy = l.y + b.y * l.cell;
    const count = (b.final ? 16 : 12) + (b.maxHp - b.hp) * 2;
    const r = l.cell * (2.4 + Math.sin(time * 12) * 0.18);
    ctx.save();
    ctx.strokeStyle = b.final ? 'rgba(255,152,104,0.48)' : 'rgba(191,158,255,0.5)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + b.cycle * 0.23;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a) * r * 1.5, cy + Math.sin(a) * r * 1.5);
      ctx.stroke();
    }
    if (b.final && b.cycle % 2 === 1 && g.snake[0]) {
      const head = g.snake[0];
      const aim = Math.atan2(head.y + 0.5 - b.y, head.x + 0.5 - b.x);
      ctx.strokeStyle = 'rgba(255,187,132,0.6)';
      ctx.setLineDash([3, 5]);
      for (let i = -2; i <= 2; i++) {
        const a = aim + i * 0.14;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * l.cell * 2.2, cy + Math.sin(a) * l.cell * 2.2);
        ctx.lineTo(cx + Math.cos(a) * l.cell * 7, cy + Math.sin(a) * l.cell * 7);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  for (const e of g.enemies) {
    if (e.spawn > 0) continue;
    const cx = l.x + (e.x + 0.5) * l.cell;
    const cy = l.y + (e.y + 0.5) * l.cell;
    if (e.kind === 'turret' && e.state === 'aim') {
      const tx = l.x + (e.targetX + 0.5) * l.cell;
      const ty = l.y + (e.targetY + 0.5) * l.cell;
      ctx.save();
      ctx.strokeStyle = `rgba(255,116,108,${0.35 + Math.sin(time * 22) * 0.14})`;
      ctx.setLineDash([3, 7]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(tx, ty, l.cell * 0.35, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    if (e.kind === 'mine' && (e.state === 'armed' || e.state === 'blast')) {
      const blast = e.state === 'blast';
      ctx.save();
      if (blast) {
        ctx.fillStyle = 'rgba(255,105,82,0.3)';
        ctx.shadowColor = '#ff694f';
        ctx.shadowBlur = l.cell;
        ctx.fillRect(cx - l.cell * 2.5, cy - l.cell * 0.5, l.cell * 5, l.cell);
        ctx.fillRect(cx - l.cell * 0.5, cy - l.cell * 2.5, l.cell, l.cell * 5);
      } else {
        ctx.fillStyle = `rgba(255,112,86,${0.035 + Math.sin(time * 16) * 0.012})`;
        ctx.fillRect(cx - l.cell * 2.5, cy - l.cell * 0.5, l.cell * 5, l.cell);
        ctx.fillRect(cx - l.cell * 0.5, cy - l.cell * 2.5, l.cell, l.cell * 5);
        const radius = l.cell * (2.1 + e.timer * 1.1);
        ctx.strokeStyle = `rgba(255,134,100,${0.25 + Math.sin(time * 20) * 0.14})`;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function drawFood(g: AbyssGame, l: Layout, color: string) {
  const { ctx, time } = g;
  const f = g.food;
  if (!f) return;
  const x = l.x + (f.x + 0.5) * l.cell;
  const y = l.y + (f.y + 0.5) * l.cell;
  const surge = f.kind === 'surge';
  const c = surge ? '#ffd17d' : color;
  const pulse = 1 + Math.sin(time * 4.5 + f.x) * 0.07;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, l.cell * 1.45);
  aura.addColorStop(0, rgba(c, 0.24));
  aura.addColorStop(0.35, rgba(c, 0.09));
  aura.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, l.cell * 1.45, 0, TAU);
  ctx.fill();
  ctx.rotate(time * (surge ? 1.1 : 0.55));
  ctx.strokeStyle = rgba(c, 0.64);
  ctx.lineWidth = Math.max(1, l.cell * 0.035);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, l.cell * (surge ? 0.48 : 0.4), i * TAU / 3, i * TAU / 3 + 1.15);
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = rgba(c, 0.32);
    ctx.beginPath();
    ctx.ellipse(l.cell * 0.31, 0, l.cell * 0.19, l.cell * 0.075, 0.35, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  const core = ctx.createRadialGradient(-l.cell * 0.06, -l.cell * 0.08, 0, 0, 0, l.cell * 0.28);
  core.addColorStop(0, '#f2fff9');
  core.addColorStop(0.28, surge ? '#ffe9ae' : '#baffef');
  core.addColorStop(0.7, c);
  core.addColorStop(1, rgba(c, 0.12));
  ctx.fillStyle = core;
  ctx.shadowColor = c;
  ctx.shadowBlur = l.cell * 0.35;
  ctx.beginPath();
  ctx.arc(0, 0, l.cell * (surge ? 0.25 : 0.21), 0, TAU);
  ctx.fill();
  ctx.restore();
  if (surge) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,215,139,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, l.cell * 0.62, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(f.ttl / 9));
    ctx.stroke();
    ctx.restore();
  }
}

function drawHunter(g: AbyssGame, e: Enemy, l: Layout) {
  const { ctx } = g;
  const points = [{ x: e.x, y: e.y }, ...e.trail].map((p) => ({ x: l.x + (p.x + 0.5) * l.cell, y: l.y + (p.y + 0.5) * l.cell }));
  if (points.length < 2) points.push({ x: points[0].x - l.cell * 0.2, y: points[0].y });
  const scale = e.spawn > 0 ? clamp(1 - e.spawn / 1.35) : 1;
  ctx.save();
  ctx.globalAlpha = 0.25 + scale * 0.75;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,80,108,0.18)';
  ctx.shadowColor = '#ff536f';
  ctx.shadowBlur = l.cell * 0.4;
  ctx.lineWidth = l.cell * 0.56;
  tracePath(ctx, points);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#6f263e';
  ctx.lineWidth = l.cell * 0.42;
  tracePath(ctx, points);
  ctx.stroke();
  ctx.strokeStyle = '#d75468';
  ctx.lineWidth = l.cell * 0.17;
  tracePath(ctx, points);
  ctx.stroke();
  points.forEach((p, i) => {
    if (i === 0) return;
    ctx.fillStyle = i % 2 ? '#ff8a87' : '#3b1b33';
    ctx.beginPath();
    ctx.arc(p.x, p.y, l.cell * 0.055, 0, TAU);
    ctx.fill();
  });
  const h = points[0];
  const angle = Math.atan2(h.y - points[1].y, h.x - points[1].x);
  ctx.translate(h.x, h.y);
  ctx.rotate(angle);
  ctx.fillStyle = '#9f3e55';
  ctx.beginPath();
  ctx.moveTo(l.cell * 0.42, 0);
  ctx.lineTo(-l.cell * 0.26, -l.cell * 0.3);
  ctx.lineTo(-l.cell * 0.18, l.cell * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd39a';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(l.cell * 0.08, s * l.cell * 0.19, l.cell * 0.055, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#240d1c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(l.cell * 0.28, -l.cell * 0.1);
  ctx.lineTo(l.cell * 0.35, 0);
  ctx.lineTo(l.cell * 0.28, l.cell * 0.1);
  ctx.stroke();
  ctx.restore();
}

function drawEnemies(g: AbyssGame, l: Layout) {
  const { ctx, time } = g;
  for (const e of g.enemies) {
    if (e.kind === 'hunter') {
      drawHunter(g, e, l);
      continue;
    }
    const cx = l.x + (e.x + 0.5) * l.cell;
    const cy = l.y + (e.y + 0.5) * l.cell;
    const spawnScale = e.spawn > 0 ? clamp(1 - e.spawn / 1.35) : 1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(spawnScale, spawnScale);
    ctx.globalAlpha = 0.3 + spawnScale * 0.7;
    if (e.spawn > 0) {
      ctx.strokeStyle = 'rgba(255,151,123,0.65)';
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, l.cell * (0.6 + e.spawn * 0.5), 0, TAU);
      ctx.stroke();
    }
    if (e.kind === 'mine') {
      ctx.rotate(time * 0.35 + e.id);
      const armed = e.state !== 'idle';
      ctx.fillStyle = armed ? '#a84440' : '#3e3741';
      ctx.strokeStyle = armed ? '#ff9877' : '#88646b';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 10; i++) {
        ctx.rotate(TAU / 10);
        ctx.beginPath();
        ctx.moveTo(l.cell * 0.18, -l.cell * 0.08);
        ctx.lineTo(l.cell * (armed ? 0.54 : 0.46), 0);
        ctx.lineTo(l.cell * 0.18, l.cell * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      const core = ctx.createRadialGradient(-l.cell * 0.07, -l.cell * 0.09, 0, 0, 0, l.cell * 0.3);
      core.addColorStop(0, armed ? '#ffd0a0' : '#9b7881');
      core.addColorStop(0.4, armed ? '#ff6f57' : '#60434f');
      core.addColorStop(1, '#1b1723');
      ctx.fillStyle = core;
      ctx.shadowColor = armed ? '#ff5e4b' : 'transparent';
      ctx.shadowBlur = armed ? l.cell * 0.45 : 0;
      ctx.beginPath();
      ctx.arc(0, 0, l.cell * 0.28, 0, TAU);
      ctx.fill();
    } else {
      const angle = Math.atan2(e.targetY - e.y, e.targetX - e.x);
      ctx.rotate(angle);
      ctx.fillStyle = '#252b3b';
      ctx.strokeStyle = '#876272';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate(i * TAU / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-l.cell * 0.38, -l.cell * 0.16);
        ctx.lineTo(-l.cell * 0.47, l.cell * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.moveTo(l.cell * 0.46, 0);
      ctx.lineTo(-l.cell * 0.2, -l.cell * 0.3);
      ctx.lineTo(-l.cell * 0.2, l.cell * 0.3);
      ctx.closePath();
      const shell = ctx.createLinearGradient(-l.cell * 0.2, -l.cell * 0.3, l.cell * 0.4, l.cell * 0.3);
      shell.addColorStop(0, '#714356');
      shell.addColorStop(0.5, '#322d40');
      shell.addColorStop(1, '#181d2b');
      ctx.fillStyle = shell;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = e.state === 'aim' ? '#ffb08c' : '#bd6674';
      ctx.shadowColor = '#ff6e74';
      ctx.shadowBlur = e.state === 'aim' ? l.cell * 0.5 : l.cell * 0.15;
      ctx.beginPath();
      ctx.arc(l.cell * 0.08, 0, l.cell * 0.09, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBoss(g: AbyssGame, l: Layout) {
  const b = g.boss;
  if (!b || b.hp <= 0) return;
  const { ctx, time } = g;
  const cx = l.x + b.x * l.cell;
  const cy = l.y + b.y * l.cell;
  const unit = l.cell;
  const open = b.phase === 'vulnerable';
  const final = b.final;
  const main = final ? '#d56765' : '#8f79cf';
  const bright = final ? '#ffbf83' : '#c9b2ff';
  ctx.save();
  ctx.translate(cx, cy);

  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + Math.sin(time * 0.35 + i) * 0.11;
    const length = unit * (2.45 + Math.sin(time * 0.7 + i * 2) * 0.32);
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = final ? 'rgba(91,37,53,0.85)' : 'rgba(45,38,76,0.9)';
    ctx.lineWidth = unit * 0.32;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(unit * 1.2, 0);
    ctx.bezierCurveTo(unit * 1.75, -unit * 0.4, length * 0.75, unit * 0.5, length, Math.sin(time + i) * unit * 0.28);
    ctx.stroke();
    ctx.strokeStyle = rgba(final ? '#e27470' : '#9b85d9', 0.28);
    ctx.lineWidth = unit * 0.07;
    ctx.stroke();
    ctx.restore();
  }

  ctx.shadowColor = rgba(main, open ? 0.48 : 0.22);
  ctx.shadowBlur = unit * (open ? 1.1 : 0.55);
  const shell = ctx.createRadialGradient(-unit * 0.6, -unit * 0.7, unit * 0.1, 0, 0, unit * 2.05);
  shell.addColorStop(0, final ? '#86545a' : '#5d5285');
  shell.addColorStop(0.38, final ? '#482d3c' : '#322c50');
  shell.addColorStop(0.8, final ? '#211c2a' : '#17182c');
  shell.addColorStop(1, '#090e19');
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.arc(0, 0, unit * 1.9, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;

  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU + time * (final ? -0.035 : 0.025);
    const inner = unit * (open ? 1.05 : 0.68);
    const outer = unit * (1.74 + Math.sin(i * 4.3) * 0.08);
    ctx.save();
    ctx.rotate(a);
    const plate = ctx.createLinearGradient(inner, 0, outer, 0);
    plate.addColorStop(0, rgba(bright, open ? 0.32 : 0.14));
    plate.addColorStop(0.55, final ? '#4c2b3a' : '#37304f');
    plate.addColorStop(1, '#111522');
    ctx.fillStyle = plate;
    ctx.strokeStyle = rgba(bright, 0.24);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(inner, -unit * 0.18);
    ctx.quadraticCurveTo(outer * 0.9, -unit * 0.32, outer, 0);
    ctx.quadraticCurveTo(outer * 0.9, unit * 0.32, inner, unit * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(226,219,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(inner + unit * 0.15, 0);
    ctx.lineTo(outer - unit * 0.12, 0);
    ctx.stroke();
    ctx.restore();
  }

  const coreRadius = unit * (open ? 0.92 + Math.sin(time * 6) * 0.07 : 0.64);
  const core = ctx.createRadialGradient(-coreRadius * 0.25, -coreRadius * 0.3, 0, 0, 0, coreRadius);
  core.addColorStop(0, open ? '#fff4cf' : '#bfa9dd');
  core.addColorStop(0.22, open ? bright : main);
  core.addColorStop(0.62, final ? '#7e3747' : '#4c377b');
  core.addColorStop(1, '#100f20');
  ctx.fillStyle = core;
  ctx.shadowColor = bright;
  ctx.shadowBlur = open ? unit * 0.85 : unit * 0.18;
  ctx.beginPath();
  ctx.arc(0, 0, coreRadius, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;

  const head = g.snake[0];
  const look = head ? Math.atan2(head.y + 0.5 - b.y, head.x + 0.5 - b.x) : time * 0.1;
  ctx.rotate(look);
  ctx.fillStyle = open ? '#35192d' : '#090b15';
  ctx.beginPath();
  ctx.ellipse(coreRadius * 0.14, 0, coreRadius * (open ? 0.22 : 0.48), coreRadius * (open ? 0.58 : 0.12), 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,240,0.7)';
  ctx.beginPath();
  ctx.arc(coreRadius * 0.24, -coreRadius * 0.25, coreRadius * 0.09, 0, TAU);
  ctx.fill();

  if (b.hitFlash > 0) {
    ctx.globalAlpha = b.hitFlash * 0.45;
    ctx.fillStyle = '#fff2df';
    ctx.beginPath();
    ctx.arc(0, 0, unit * 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function snakeColors(skin: string) {
  if (skin === 'ivory') return { head: '#fffce8', mid: '#c4e8dc', tail: '#568f98', glow: '#b7ffe7', dark: '#173d47' };
  if (skin === 'ember') return { head: '#fff0b5', mid: '#ff9c69', tail: '#a93c64', glow: '#ffab76', dark: '#52243d' };
  return { head: '#c9fff1', mid: '#43dfc5', tail: '#17768a', glow: '#55f6da', dark: '#07333f' };
}

function interpolatedSnake(g: AbyssGame, alpha: number, l: Layout): Point[] {
  return g.snake.map((p, i) => {
    const old = g.prevSnake[i] || g.prevSnake[g.prevSnake.length - 1] || p;
    return {
      x: l.x + (lerp(old.x, p.x, alpha) + 0.5) * l.cell,
      y: l.y + (lerp(old.y, p.y, alpha) + 0.5) * l.cell,
    };
  });
}

function drawSnake(g: AbyssGame, l: Layout, alpha: number) {
  if (!g.snake.length) return;
  const { ctx, time } = g;
  const points = interpolatedSnake(g, alpha, l);
  if (points.length < 2) return;
  const c = snakeColors(g.skin);
  const reversed = [...points].reverse();
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(c.glow, 0.18);
  ctx.shadowColor = c.glow;
  ctx.shadowBlur = l.cell * 0.55;
  ctx.lineWidth = l.cell * 0.78;
  tracePath(ctx, reversed);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = l.cell * 0.66;
  tracePath(ctx, reversed);
  ctx.stroke();
  const body = ctx.createLinearGradient(l.x, l.y, l.x + l.w, l.y + l.h);
  body.addColorStop(0, c.tail);
  body.addColorStop(0.55, c.mid);
  body.addColorStop(1, c.head);
  ctx.strokeStyle = body;
  ctx.lineWidth = l.cell * 0.49;
  tracePath(ctx, reversed);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(239,255,248,0.12)';
  ctx.lineWidth = l.cell * 0.12;
  tracePath(ctx, reversed);
  ctx.stroke();

  for (let i = points.length - 1; i >= 1; i--) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const angle = Math.atan2(prev.y - p.y, prev.x - p.x);
    const taper = i > points.length - 5 ? clamp((points.length - i) / 5, 0.25, 1) : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    if (i % 3 === 0 && i < points.length - 2) {
      ctx.fillStyle = rgba(c.glow, 0.28);
      ctx.beginPath();
      ctx.moveTo(-l.cell * 0.12, 0);
      ctx.lineTo(-l.cell * 0.34, -l.cell * 0.39 * taper);
      ctx.lineTo(l.cell * 0.14, -l.cell * 0.21 * taper);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = i % 2 ? 'rgba(237,255,248,0.18)' : 'rgba(2,40,49,0.24)';
    ctx.lineWidth = Math.max(0.7, l.cell * 0.025);
    ctx.beginPath();
    ctx.arc(0, 0, l.cell * 0.21 * taper, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(241,255,246,0.22)';
    ctx.beginPath();
    ctx.arc(l.cell * 0.07, -l.cell * 0.19 * taper, l.cell * 0.026, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  const h = points[0];
  const neck = points[1];
  const angle = Math.atan2(h.y - neck.y, h.x - neck.x);
  ctx.translate(h.x, h.y);
  ctx.rotate(angle);
  ctx.fillStyle = rgba(c.glow, 0.38);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-l.cell * 0.15, s * l.cell * 0.18);
    ctx.lineTo(-l.cell * 0.45, s * l.cell * 0.48);
    ctx.lineTo(l.cell * 0.08, s * l.cell * 0.29);
    ctx.closePath();
    ctx.fill();
  }
  const hg = ctx.createRadialGradient(l.cell * 0.16, -l.cell * 0.17, 0, 0, 0, l.cell * 0.53);
  hg.addColorStop(0, c.head);
  hg.addColorStop(0.5, c.mid);
  hg.addColorStop(1, c.dark);
  ctx.fillStyle = hg;
  ctx.shadowColor = c.glow;
  ctx.shadowBlur = l.cell * 0.32;
  ctx.beginPath();
  ctx.ellipse(l.cell * 0.04, 0, l.cell * 0.48, l.cell * 0.36, 0, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(240,255,247,0.26)';
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#effff8';
    ctx.beginPath();
    ctx.ellipse(l.cell * 0.17, s * l.cell * 0.25, l.cell * 0.09, l.cell * 0.065, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#06232d';
    ctx.beginPath();
    ctx.ellipse(l.cell * 0.205, s * l.cell * 0.25, l.cell * 0.035, l.cell * 0.052, 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = rgba(c.dark, 0.75);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(l.cell * 0.35, -l.cell * 0.11);
  ctx.quadraticCurveTo(l.cell * 0.43, 0, l.cell * 0.35, l.cell * 0.11);
  ctx.stroke();
  if (g.invulnerable > 0) {
    ctx.rotate(-angle);
    ctx.strokeStyle = `rgba(202,255,241,${0.35 + Math.sin(time * 18) * 0.2})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, l.cell * (0.65 + Math.sin(time * 7) * 0.06), 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectiles(g: AbyssGame, l: Layout) {
  const { ctx } = g;
  for (const p of g.projectiles) {
    const x = l.x + p.x * l.cell;
    const y = l.y + p.y * l.cell;
    const c = p.hue === 'red' ? '#ff8b78' : '#c6a0ff';
    const angle = Math.atan2(p.vy, p.vx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = rgba(c, 0.32);
    ctx.lineWidth = l.cell * p.size * 1.2;
    ctx.beginPath();
    ctx.moveTo(-l.cell * 0.65, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.fillStyle = c;
    ctx.shadowColor = c;
    ctx.shadowBlur = l.cell * 0.35;
    ctx.beginPath();
    ctx.moveTo(l.cell * p.size, 0);
    ctx.lineTo(-l.cell * p.size * 0.55, -l.cell * p.size * 0.62);
    ctx.lineTo(-l.cell * p.size * 0.55, l.cell * p.size * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,244,226,0.72)';
    ctx.beginPath();
    ctx.arc(l.cell * p.size * 0.2, 0, l.cell * p.size * 0.24, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawEffects(g: AbyssGame, l: Layout) {
  const { ctx } = g;
  for (const p of g.pulses) {
    const t = clamp(p.age / p.duration);
    const ease = 1 - Math.pow(1 - t, 3);
    const x = l.x + p.x * l.cell;
    const y = l.y + p.y * l.cell;
    const r = ease * p.radius * l.cell;
    ctx.save();
    ctx.strokeStyle = `rgba(145,255,231,${(1 - t) * 0.68})`;
    ctx.lineWidth = Math.max(1, l.cell * 0.1 * (1 - t));
    ctx.shadowColor = '#70f7df';
    ctx.shadowBlur = l.cell * 0.3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(210,255,243,${(1 - t) * 0.24})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.88, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of g.particles) {
    const t = clamp(p.life / p.maxLife);
    const x = l.x + p.x * l.cell;
    const y = l.y + p.y * l.cell;
    ctx.save();
    ctx.globalAlpha = t;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    if (p.kind === 'line') {
      ctx.lineWidth = Math.max(1, p.size * l.cell * 0.45);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - p.vx * l.cell * 0.045, y - p.vy * l.cell * 0.045);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.6, p.size * l.cell * t), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSideMarkings(g: AbyssGame, l: Layout, color: string) {
  const { ctx, width, height } = g;
  ctx.save();
  ctx.strokeStyle = 'rgba(138,181,188,0.11)';
  ctx.fillStyle = rgba(color, 0.24);
  ctx.lineWidth = 1;
  const left = Math.max(22, l.x - 48);
  for (let i = 0; i < 13; i++) {
    const y = l.y + i / 12 * l.h;
    ctx.beginPath();
    ctx.moveTo(left - (i % 3 === 0 ? 8 : 0), y);
    ctx.lineTo(left + 7, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(width - 37, height * 0.34);
  ctx.lineTo(width - 37, height * 0.66);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(width - 37, height * (0.4 + i * 0.065), 1.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function renderGame(g: AbyssGame, alpha: number) {
  const { ctx } = g;
  const scaleX = g.canvas.width / g.width;
  const scaleY = g.canvas.height / g.height;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.imageSmoothingEnabled = true;
  const color = STAGES[g.stageIndex]?.color || STAGES[0].color;
  drawOcean(g, color);
  if (g.status === 'menu') {
    drawAttractSerpent(g);
    drawVignette(g);
    return;
  }
  const l = layout(g);
  const shakeX = Math.sin(g.time * 91) * g.shake * 0.45;
  const shakeY = Math.cos(g.time * 77) * g.shake * 0.35;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawArenaFloor(g, l, color);
  ctx.save();
  roundedPath(ctx, l.x, l.y, l.w, l.h, l.cell * 0.4);
  ctx.clip();
  drawTelegraphs(g, l);
  drawFood(g, l, color);
  drawObstacles(g, l, color);
  drawBoss(g, l);
  drawEnemies(g, l);
  drawSnake(g, l, alpha);
  drawProjectiles(g, l);
  drawEffects(g, l);
  ctx.restore();
  drawSideMarkings(g, l, color);
  ctx.restore();
  if (g.flash > 0) {
    ctx.fillStyle = `rgba(184,255,235,${g.flash * 0.1})`;
    ctx.fillRect(0, 0, g.width, g.height);
  }
  drawVignette(g);
}
