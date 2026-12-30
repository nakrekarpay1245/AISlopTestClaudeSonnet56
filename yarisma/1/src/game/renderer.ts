import { STAGES } from './constants';
import { getTickProgress } from './engine';
import { Direction, DustMote, Fruit, GameState, Monolith } from '../types/game';

export interface BoardMetrics {
  canvasW: number;
  canvasH: number;
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  tileSize: number;
}

export function createDustMotes(count = 42): DustMote[] {
  const motes: DustMote[] = [];
  for (let i = 0; i < count; i++) {
    motes.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.012,
      vy: -0.005 - Math.random() * 0.014,
      size: 0.8 + Math.random() * 2.1,
      alpha: 0.14 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return motes;
}

export function updateDustMotes(motes: DustMote[], dtSec: number): void {
  for (const m of motes) {
    m.x += m.vx * dtSec;
    m.y += m.vy * dtSec;
    m.phase += dtSec * 1.4;
    if (m.y < -0.02) m.y = 1.02;
    if (m.x < -0.02) m.x = 1.02;
    if (m.x > 1.02) m.x = -0.02;
  }
}

export function computeBoardMetrics(
  canvasW: number,
  canvasH: number,
  cols: number,
  rows: number
): BoardMetrics {
  const topReserve = Math.max(72, Math.min(96, canvasH * 0.095));
  const bottomReserve = Math.max(26, Math.min(46, canvasH * 0.042));
  const sidePadding = Math.max(28, canvasW * 0.045);

  const availW = canvasW - sidePadding * 2;
  const availH = canvasH - topReserve - bottomReserve;

  const tileSize = Math.floor(Math.min(availW / cols, availH / rows));
  const boardW = tileSize * cols;
  const boardH = tileSize * rows;
  const boardX = Math.floor((canvasW - boardW) / 2);
  const boardY = Math.floor(topReserve + (availH - boardH) / 2);

  return { canvasW, canvasH, boardX, boardY, boardW, boardH, tileSize };
}

function dirToAngle(dir: Direction): number {
  switch (dir) {
    case 'RIGHT':
      return 0;
    case 'DOWN':
      return Math.PI / 2;
    case 'LEFT':
      return Math.PI;
    case 'UP':
      return -Math.PI / 2;
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  motes: DustMote[],
  cssW: number,
  cssH: number,
  nowSec: number
): BoardMetrics {
  const stage = STAGES[state.stageIndex] ?? STAGES[0];
  const metrics = computeBoardMetrics(cssW, cssH, state.cols, state.rows);
  const { boardX, boardY, boardW, boardH, tileSize } = metrics;

  ctx.save();

  // 1. Deep gallery backdrop
  const bgGrad = ctx.createRadialGradient(
    cssW * 0.5,
    cssH * 0.5,
    Math.min(cssW, cssH) * 0.1,
    cssW * 0.5,
    cssH * 0.5,
    Math.max(cssW, cssH) * 0.78
  );
  bgGrad.addColorStop(0, '#161b22');
  bgGrad.addColorStop(0.55, '#0d1015');
  bgGrad.addColorStop(1, '#060709');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, cssW, cssH);

  // Subtle warm kiln aura behind board
  const auraGrad = ctx.createRadialGradient(
    boardX + boardW / 2,
    boardY + boardH / 2,
    boardH * 0.15,
    boardX + boardW / 2,
    boardY + boardH / 2,
    Math.max(boardW, boardH) * 0.68
  );
  auraGrad.addColorStop(
    0,
    state.isSurging ? 'rgba(245, 200, 80, 0.12)' : 'rgba(212, 175, 55, 0.055)'
  );
  auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = auraGrad;
  ctx.fillRect(0, 0, cssW, cssH);

  // Ambient floating gold-leaf dust motes
  for (const m of motes) {
    const twinkle = 0.6 + 0.4 * Math.sin(m.phase);
    ctx.fillStyle = `rgba(242, 205, 108, ${(m.alpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(m.x * cssW, m.y * cssH, m.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Screen shake offset
  let shakeX = 0;
  let shakeY = 0;
  if (state.shakeMagnitude > 0.1) {
    shakeX = (Math.random() - 0.5) * state.shakeMagnitude * 2;
    shakeY = (Math.random() - 0.5) * state.shakeMagnitude * 2;
  }

  ctx.translate(shakeX, shakeY);

  // 2. Lacquerware outer frame
  const framePad = Math.max(10, Math.floor(tileSize * 0.28));
  const fx = boardX - framePad;
  const fy = boardY - framePad;
  const fw = boardW + framePad * 2;
  const fh = boardH + framePad * 2;

  // Outer drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = '#181410';
  roundRectPath(ctx, fx, fy, fw, fh, 14);
  ctx.fill();
  ctx.restore();

  // Lacquer border gradient
  const frameGrad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
  frameGrad.addColorStop(0, '#2a2117');
  frameGrad.addColorStop(0.5, '#191410');
  frameGrad.addColorStop(1, '#261e15');
  ctx.fillStyle = frameGrad;
  roundRectPath(ctx, fx, fy, fw, fh, 14);
  ctx.fill();

  // Hairline gold inlay border
  ctx.strokeStyle = state.isSurging ? 'rgba(255, 224, 128, 0.72)' : 'rgba(212, 175, 55, 0.36)';
  ctx.lineWidth = state.isSurging ? 2 : 1.25;
  roundRectPath(ctx, fx + 2, fy + 2, fw - 4, fh - 4, 12);
  ctx.stroke();

  // Corner gold brackets
  drawCornerBrackets(ctx, fx, fy, fw, fh, Math.max(12, tileSize * 0.36));

  // 3. Inner ceramic arena surface
  ctx.save();
  roundRectPath(ctx, boardX, boardY, boardW, boardH, 6);
  ctx.clip();

  const boardGrad = ctx.createRadialGradient(
    boardX + boardW * 0.5,
    boardY + boardH * 0.45,
    boardH * 0.08,
    boardX + boardW * 0.5,
    boardY + boardH * 0.5,
    Math.max(boardW, boardH) * 0.7
  );
  boardGrad.addColorStop(0, stage.boardAccent);
  boardGrad.addColorStop(1, stage.boardBase);
  ctx.fillStyle = boardGrad;
  ctx.fillRect(boardX, boardY, boardW, boardH);

  // Subtle checkerboard glaze & ceramic grid
  ctx.strokeStyle = stage.tileStroke;
  ctx.lineWidth = 1;
  for (let x = 0; x <= state.cols; x++) {
    const px = boardX + x * tileSize + 0.5;
    ctx.beginPath();
    ctx.moveTo(px, boardY);
    ctx.lineTo(px, boardY + boardH);
    ctx.stroke();
  }
  for (let y = 0; y <= state.rows; y++) {
    const py = boardY + y * tileSize + 0.5;
    ctx.beginPath();
    ctx.moveTo(boardX, py);
    ctx.lineTo(boardX + boardW, py);
    ctx.stroke();
  }

  // Subtle alternating tile glaze tint
  ctx.fillStyle = 'rgba(255, 255, 255, 0.012)';
  for (let y = 0; y < state.rows; y++) {
    for (let x = (y % 2); x < state.cols; x += 2) {
      ctx.fillRect(boardX + x * tileSize, boardY + y * tileSize, tileSize, tileSize);
    }
  }

  // Organic porcelain crackle lines
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.035)';
  ctx.lineWidth = 1;
  for (const path of state.cracklePaths) {
    if (path.points.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(boardX + path.points[0].x * tileSize, boardY + path.points[0].y * tileSize);
    for (let i = 1; i < path.points.length; i++) {
      ctx.lineTo(boardX + path.points[i].x * tileSize, boardY + path.points[i].y * tileSize);
    }
    ctx.stroke();
  }

  // Glowing Kintsugi gold veins painted by eating fruits
  for (const v of state.veins) {
    ctx.save();
    ctx.strokeStyle = stage.veinTint;
    ctx.globalAlpha = v.alpha;
    ctx.lineWidth = v.width;
    ctx.lineCap = 'round';
    ctx.shadowColor = stage.veinTint;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(boardX + v.x1 * tileSize, boardY + v.y1 * tileSize);
    ctx.quadraticCurveTo(
      boardX + v.cx * tileSize,
      boardY + v.cy * tileSize,
      boardX + v.x2 * tileSize,
      boardY + v.y2 * tileSize
    );
    ctx.stroke();
    ctx.restore();
  }

  // 4. Shockwaves
  for (const sw of state.shockwaves) {
    const t = sw.life / sw.maxLife;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.72;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.lineWidth * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(boardX + sw.x * tileSize, boardY + sw.y * tileSize, sw.radius * tileSize, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Monoliths (telegraphing & active)
  for (const m of state.monoliths) {
    drawMonolith(ctx, m, state.elapsedMs, boardX, boardY, tileSize, nowSec);
  }

  // 6. Fruits (Persimmon & Golden Lotus)
  drawFruit(ctx, state.persimmon, state, boardX, boardY, tileSize, nowSec);
  if (state.lotus) {
    drawFruit(ctx, state.lotus, state, boardX, boardY, tileSize, nowSec);
  }

  // 7. Porcelain Serpent (hidden once shattered in GAMEOVER)
  if (state.phase !== 'GAMEOVER') {
    drawSerpent(ctx, state, boardX, boardY, tileSize, nowSec);
  }

  // 8. Shattered Porcelain Shards
  for (const sh of state.shards) {
    const alpha = Math.max(0, 1 - Math.pow(sh.life / sh.maxLife, 2));
    ctx.save();
    ctx.translate(boardX + sh.x * tileSize, boardY + sh.y * tileSize);
    ctx.rotate(sh.angle);
    ctx.globalAlpha = alpha;

    ctx.beginPath();
    sh.vertices.forEach((v, idx) => {
      const px = v.x * tileSize;
      const py = v.y * tileSize;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();

    ctx.fillStyle = sh.fill;
    ctx.fill();
    if (sh.goldEdge) {
      ctx.strokeStyle = '#f6d365';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 9. Particles
  for (const p of state.particles) {
    const t = p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (p.glow) {
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
    }
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(
      boardX + p.x * tileSize,
      boardY + p.y * tileSize,
      p.size * (1 - t * 0.45),
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }

  // 10. Floating Score & Stage Texts
  for (const ft of state.floatingTexts) {
    const t = ft.life / ft.maxLife;
    const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    const px = boardX + ft.x * tileSize;
    const py = boardY + ft.y * tileSize;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;

    const isStageBanner = ft.text.startsWith('STAGE');
    ctx.font = isStageBanner
      ? `700 ${Math.round(tileSize * 0.48)}px 'Cinzel', serif`
      : `700 ${Math.round(tileSize * 0.36)}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, px, py);

    if (ft.subtext) {
      ctx.font = `700 ${Math.round(tileSize * 0.22)}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillStyle = '#fff3c4';
      ctx.fillText(ft.subtext, px, py + tileSize * 0.28);
    }
    ctx.restore();
  }

  // Inner subtle vignette on board edges
  const innerShadow = ctx.createRadialGradient(
    boardX + boardW / 2,
    boardY + boardH / 2,
    Math.min(boardW, boardH) * 0.42,
    boardX + boardW / 2,
    boardY + boardH / 2,
    Math.max(boardW, boardH) * 0.72
  );
  innerShadow.addColorStop(0, 'rgba(0,0,0,0)');
  innerShadow.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = innerShadow;
  ctx.fillRect(boardX, boardY, boardW, boardH);

  ctx.restore(); // end board clip

  // Crisp inner gold rim around playable surface
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, boardX, boardY, boardW, boardH, 6);
  ctx.stroke();

  ctx.restore();
  return metrics;
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number
): void {
  ctx.save();
  ctx.strokeStyle = '#e5be53';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const inset = 6;

  // Top-left
  ctx.beginPath();
  ctx.moveTo(x + inset, y + inset + len);
  ctx.lineTo(x + inset, y + inset);
  ctx.lineTo(x + inset + len, y + inset);
  ctx.stroke();

  // Top-right
  ctx.beginPath();
  ctx.moveTo(x + w - inset - len, y + inset);
  ctx.lineTo(x + w - inset, y + inset);
  ctx.lineTo(x + w - inset, y + inset + len);
  ctx.stroke();

  // Bottom-left
  ctx.beginPath();
  ctx.moveTo(x + inset, y + h - inset - len);
  ctx.lineTo(x + inset, y + h - inset);
  ctx.lineTo(x + inset + len, y + h - inset);
  ctx.stroke();

  // Bottom-right
  ctx.beginPath();
  ctx.moveTo(x + w - inset - len, y + h - inset);
  ctx.lineTo(x + w - inset, y + h - inset);
  ctx.lineTo(x + w - inset, y + h - inset - len);
  ctx.stroke();
  ctx.restore();
}

function drawMonolith(
  ctx: CanvasRenderingContext2D,
  m: Monolith,
  elapsedMs: number,
  boardX: number,
  boardY: number,
  tileSize: number,
  nowSec: number
): void {
  const cx = boardX + (m.x + 0.5) * tileSize;
  const cy = boardY + (m.y + 0.5) * tileSize;
  const pad = tileSize * 0.1;
  const size = tileSize - pad * 2;
  const isActive = elapsedMs >= m.activeAt;

  if (!isActive) {
    const total = Math.max(1, m.activeAt - m.spawnedAt);
    const prog = Math.max(0, Math.min(1, (elapsedMs - m.spawnedAt) / total));
    const blink = 0.45 + 0.55 * Math.sin(nowSec * 12);

    ctx.save();
    ctx.strokeStyle = `rgba(245, 198, 72, ${(0.45 + 0.45 * blink).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    roundRectPath(ctx, cx - size / 2, cy - size / 2, size, size, 6);
    ctx.stroke();
    ctx.setLineDash([]);

    // Filling warning seal
    ctx.fillStyle = `rgba(235, 110, 68, ${(0.12 + prog * 0.25).toFixed(2)})`;
    roundRectPath(
      ctx,
      cx - (size * prog) / 2,
      cy - (size * prog) / 2,
      size * prog,
      size * prog,
      4
    );
    ctx.fill();

    // Countdown arc
    ctx.strokeStyle = '#ffcf66';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.28, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Active carved obsidian monolith
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  const grad = ctx.createLinearGradient(cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2);
  grad.addColorStop(0, '#34303a');
  grad.addColorStop(0.5, '#1d1a22');
  grad.addColorStop(1, '#110f15');
  ctx.fillStyle = grad;
  roundRectPath(ctx, cx - size / 2, cy - size / 2, size, size, 6);
  ctx.fill();
  ctx.restore();

  // Gold Kintsugi rim & crack glyph
  ctx.save();
  ctx.strokeStyle = 'rgba(229, 190, 83, 0.72)';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, cx - size / 2 + 1, cy - size / 2 + 1, size - 2, size - 2, 5);
  ctx.stroke();

  // Inner carved gold seal
  ctx.strokeStyle = 'rgba(246, 211, 101, 0.55)';
  ctx.lineWidth = 1.3;
  const r = size * 0.24;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r * 0.4);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + r, cy - r * 0.6);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.25, cy + r);
  ctx.stroke();
  ctx.restore();
}

function drawFruit(
  ctx: CanvasRenderingContext2D,
  fruit: Fruit,
  state: GameState,
  boardX: number,
  boardY: number,
  tileSize: number,
  nowSec: number
): void {
  const cx = boardX + (fruit.x + 0.5) * tileSize;
  const cy = boardY + (fruit.y + 0.5) * tileSize;
  const bob = Math.sin(nowSec * 3.8 + fruit.pulsePhase) * (tileSize * 0.045);

  if (fruit.kind === 'PERSIMMON') {
    const r = tileSize * 0.34;

    // Combo countdown ring around persimmon when combo > 1
    if (state.combo > 1 && state.comboTimerMs > 0) {
      const ratio = state.comboTimerMs / state.comboWindowMs;
      ctx.save();
      ctx.strokeStyle = 'rgba(246, 211, 101, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        tileSize * 0.46,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * ratio
      );
      ctx.stroke();
      ctx.restore();
    }

    // Glow halo
    ctx.save();
    const halo = ctx.createRadialGradient(cx, cy + bob, r * 0.2, cx, cy + bob, r * 2.1);
    halo.addColorStop(0, 'rgba(255, 102, 64, 0.42)');
    halo.addColorStop(1, 'rgba(255, 102, 64, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy + bob, r * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Lacquer persimmon body
    const bodyGrad = ctx.createRadialGradient(
      cx - r * 0.32,
      cy + bob - r * 0.35,
      r * 0.12,
      cx,
      cy + bob,
      r
    );
    bodyGrad.addColorStop(0, '#ffae70');
    bodyGrad.addColorStop(0.45, '#f05438');
    bodyGrad.addColorStop(1, '#9e1f1c');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(cx, cy + bob, r, 0, Math.PI * 2);
    ctx.fill();

    // Gold kintsugi rim glint
    ctx.strokeStyle = 'rgba(255, 218, 128, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Specular highlight
    ctx.fillStyle = 'rgba(255, 250, 238, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.32, cy + bob - r * 0.34, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fill();

    // Jade leaf / calyx
    ctx.fillStyle = '#5ec29b';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.18, cy + bob - r * 0.88, r * 0.32, r * 0.14, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // GOLDEN LOTUS (Timed Bonus)
    const r = tileSize * 0.38;
    const total = fruit.expiresAt ? fruit.expiresAt - fruit.spawnedAt : 9000;
    const remain = fruit.expiresAt ? Math.max(0, fruit.expiresAt - state.elapsedMs) : total;
    const ratio = remain / total;

    ctx.save();
    // Expiry ring
    ctx.strokeStyle = remain < 2500 ? '#ff8b60' : '#ffe27a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, tileSize * 0.48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();

    // Radiant glow
    const halo = ctx.createRadialGradient(cx, cy + bob, r * 0.1, cx, cy + bob, r * 2.4);
    halo.addColorStop(0, 'rgba(255, 224, 112, 0.55)');
    halo.addColorStop(1, 'rgba(255, 224, 112, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy + bob, r * 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Rotating petals
    ctx.translate(cx, cy + bob);
    ctx.rotate(nowSec * 1.15);
    const petals = 8;
    for (let i = 0; i < petals; i++) {
      ctx.save();
      ctx.rotate((i / petals) * Math.PI * 2);
      const pGrad = ctx.createLinearGradient(0, 0, 0, -r);
      pGrad.addColorStop(0, '#fff5cc');
      pGrad.addColorStop(1, '#e8b339');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * 0.34, -r * 0.55, 0, -r);
      ctx.quadraticCurveTo(-r * 0.34, -r * 0.55, 0, 0);
      ctx.fill();
      ctx.restore();
    }

    // Center pearl
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSerpent(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  boardX: number,
  boardY: number,
  tileSize: number,
  nowSec: number
): void {
  const stage = STAGES[state.stageIndex] ?? STAGES[0];
  const t = getTickProgress(state);
  const len = state.snake.length;
  if (len === 0) return;

  // Build interpolated points in pixel space
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < len; i++) {
    const curr = state.snake[i];
    const prev = state.prevSnake[Math.min(i, state.prevSnake.length - 1)] ?? curr;
    const gx = lerp(prev.x, curr.x, t);
    const gy = lerp(prev.y, curr.y, t);
    pts.push({
      x: boardX + (gx + 0.5) * tileSize,
      y: boardY + (gy + 0.5) * tileSize,
    });
  }

  // Helper to get digestive swell at normalized position u in [0, 1]
  const getSwell = (u: number): number => {
    let swell = 0;
    for (const dp of state.digestPulses) {
      const d = Math.abs(u - dp.progress);
      if (d < 0.16) {
        swell += Math.cos((d / 0.16) * (Math.PI / 2)) * 0.24 * dp.intensity;
      }
    }
    return swell;
  };

  // 1. Soft drop shadow beneath serpent
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = tileSize * 0.66;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y + tileSize * 0.1);
    else ctx.lineTo(p.x, p.y + tileSize * 0.1);
  });
  ctx.stroke();
  ctx.restore();

  // 2. Continuous porcelain spine under-ribbon (bridges gaps cleanly around corners)
  ctx.save();
  ctx.strokeStyle = '#9c9484';
  ctx.lineWidth = tileSize * 0.56;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();

  // 3. Articulated overlapping porcelain scales (tail -> neck)
  for (let i = len - 1; i >= 1; i--) {
    const p = pts[i];
    const u = i / Math.max(1, len - 1); // 0 head -> 1 tail
    const taper = u > 0.68 ? 1 - ((u - 0.68) / 0.32) * 0.48 : 1;
    const swell = 1 + getSwell(u);
    const radius = tileSize * 0.34 * taper * swell;

    const segGrad = ctx.createRadialGradient(
      p.x - radius * 0.25,
      p.y - radius * 0.3,
      radius * 0.1,
      p.x,
      p.y,
      radius
    );
    segGrad.addColorStop(0, stage.porcelainHighlight);
    segGrad.addColorStop(0.65, stage.porcelainBody);
    segGrad.addColorStop(1, '#8d8576');

    ctx.save();
    ctx.fillStyle = segGrad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Kintsugi gold rim between segments
    ctx.strokeStyle =
      state.isSurging || state.combo >= 3
        ? 'rgba(255, 217, 102, 0.85)'
        : 'rgba(214, 174, 68, 0.52)';
    ctx.lineWidth = state.isSurging ? 1.8 : 1.25;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Molten gold Kintsugi dorsal vein running along the entire spine
  ctx.save();
  const shimmer = 0.85 + 0.15 * Math.sin(nowSec * 3.5);
  const goldGlow = (state.isSurging ? 14 : state.combo >= 3 ? 9 : 4) * shimmer;
  ctx.shadowColor = '#f5cc58';
  ctx.shadowBlur = goldGlow;
  ctx.strokeStyle = state.isSurging ? '#ffe68a' : '#e5bd53';
  ctx.lineWidth = Math.max(2, tileSize * (state.isSurging ? 0.11 : 0.08));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();

  // 5. Sculpted Serpent Head
  const head = pts[0];
  const neck = pts[1] ?? head;
  let headAngle = dirToAngle(state.dir);
  const dx = head.x - neck.x;
  const dy = head.y - neck.y;
  if (Math.hypot(dx, dy) > 1.5) {
    headAngle = Math.atan2(dy, dx);
  }

  const hr = tileSize * 0.42;

  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headAngle);

  // Forked golden tongue flicking periodically
  const tongueCycle = (state.tongueTimer * 0.9) % 3.2;
  if (tongueCycle < 0.45 && state.phase === 'PLAYING') {
    const ext = Math.sin((tongueCycle / 0.45) * Math.PI) * tileSize * 0.34;
    ctx.strokeStyle = '#ff6b57';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hr * 0.85, 0);
    ctx.lineTo(hr * 0.85 + ext, 0);
    ctx.lineTo(hr * 0.85 + ext + tileSize * 0.1, -tileSize * 0.07);
    ctx.moveTo(hr * 0.85 + ext, 0);
    ctx.lineTo(hr * 0.85 + ext + tileSize * 0.1, tileSize * 0.07);
    ctx.stroke();
  }

  // Head porcelain shield silhouette
  const headGrad = ctx.createRadialGradient(-hr * 0.15, -hr * 0.25, hr * 0.1, 0, 0, hr * 1.15);
  headGrad.addColorStop(0, stage.porcelainHighlight);
  headGrad.addColorStop(0.65, stage.porcelainBody);
  headGrad.addColorStop(1, '#857d6e');

  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(hr * 1.05, 0);
  ctx.quadraticCurveTo(hr * 0.72, -hr * 0.84, -hr * 0.35, -hr * 0.88);
  ctx.quadraticCurveTo(-hr * 0.95, -hr * 0.55, -hr * 0.85, 0);
  ctx.quadraticCurveTo(-hr * 0.95, hr * 0.55, -hr * 0.35, hr * 0.88);
  ctx.quadraticCurveTo(hr * 0.72, hr * 0.84, hr * 1.05, 0);
  ctx.closePath();
  ctx.fill();

  // Gold Kintsugi crest & border on head
  ctx.strokeStyle = '#f2c95c';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Crown gold seam
  ctx.strokeStyle = state.isSurging ? '#fff0ad' : '#e8be4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-hr * 0.7, 0);
  ctx.lineTo(hr * 0.45, 0);
  ctx.stroke();

  // Swept golden horns/crests
  ctx.strokeStyle = '#f6d365';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-hr * 0.25, -hr * 0.58);
  ctx.quadraticCurveTo(-hr * 0.75, -hr * 0.95, -hr * 1.12, -hr * 0.78);
  ctx.moveTo(-hr * 0.25, hr * 0.58);
  ctx.quadraticCurveTo(-hr * 0.75, hr * 0.95, -hr * 1.12, hr * 0.78);
  ctx.stroke();

  // Eyes tracking nearest fruit!
  const targetFruit = state.lotus ?? state.persimmon;
  const fx = boardX + (targetFruit.x + 0.5) * tileSize;
  const fy = boardY + (targetFruit.y + 0.5) * tileSize;
  const worldToFruit = Math.atan2(fy - head.y, fx - head.x) - headAngle;
  const pupilShiftX = Math.cos(worldToFruit) * hr * 0.09;
  const pupilShiftY = Math.sin(worldToFruit) * hr * 0.09;

  const eyeOffsets = [-hr * 0.42, hr * 0.42];
  for (const ey of eyeOffsets) {
    const ex = hr * 0.16;
    ctx.fillStyle = state.isSurging ? '#ffe47a' : '#7ef0c4';
    ctx.shadowColor = state.isSurging ? '#ffd24c' : '#58d6a8';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.ellipse(ex, ey, hr * 0.19, hr * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Pupil
    ctx.fillStyle = '#0c1112';
    ctx.beginPath();
    ctx.arc(ex + pupilShiftX, ey + pupilShiftY, hr * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}
