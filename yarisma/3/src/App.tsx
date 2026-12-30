import { useEffect, useRef, useState } from "react";

const COLS = 36;
const ROWS = 22;
const TOTAL_CELLS = COLS * ROWS;

type Point = { x: number; y: number };
type Direction = "up" | "right" | "down" | "left";
type GameStatus = "ready" | "playing" | "paused" | "over";
type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  duration: number;
  color: string;
};
type GameData = {
  snake: Point[];
  direction: Direction;
  queuedDirection: Direction | null;
  food: Point;
  score: number;
  accumulator: number;
  elapsed: number;
  impact: number;
  sparks: Spark[];
};
type AmbientParticle = { x: number; y: number; radius: number; phase: number; speed: number };

const VECTOR: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

const KEY_DIRECTIONS: Record<string, Direction> = {
  arrowup: "up",
  w: "up",
  arrowright: "right",
  d: "right",
  arrowdown: "down",
  s: "down",
  arrowleft: "left",
  a: "left",
};

const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  right: "left",
  down: "up",
  left: "right",
};

function samePoint(a: Point, b: Point) {
  return a.x === b.x && a.y === b.y;
}

function chooseFood(snake: Point[]): Point {
  for (let attempt = 0; attempt < TOTAL_CELLS; attempt += 1) {
    const point = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
    if (!snake.some((part) => samePoint(part, point))) return point;
  }
  return { x: 0, y: 0 };
}

function createGame(direction: Direction = "right"): GameData {
  const vector = VECTOR[direction];
  const head = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };
  const snake = Array.from({ length: 4 }, (_, index) => ({
    x: head.x - vector.x * index,
    y: head.y - vector.y * index,
  }));

  return {
    snake,
    direction,
    queuedDirection: null,
    food: chooseFood(snake),
    score: 0,
    accumulator: 0,
    elapsed: 0,
    impact: 0,
    sparks: [],
  };
}

function readBest() {
  try {
    return Math.max(0, Number(window.localStorage.getItem("pelagic-best") || 0));
  } catch {
    return 0;
  }
}

let audioContext: AudioContext | null = null;

function playTone(kind: "start" | "pearl" | "impact", enabled: boolean, score = 0) {
  if (!enabled || typeof window === "undefined") return;

  try {
    audioContext ??= new window.AudioContext();
    if (audioContext.state === "suspended") void audioContext.resume();
    const now = audioContext.currentTime;

    const voice = (frequency: number, endFrequency: number, duration: number, volume: number, type: OscillatorType) => {
      if (!audioContext) return;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(25, endFrequency), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    };

    if (kind === "pearl") {
      const pitch = Math.min(score * 12, 220);
      voice(520 + pitch, 900 + pitch, 0.23, 0.055, "sine");
      voice(780 + pitch, 1120 + pitch, 0.18, 0.024, "triangle");
    } else if (kind === "impact") {
      voice(145, 48, 0.42, 0.095, "triangle");
    } else {
      voice(300, 610, 0.28, 0.035, "sine");
    }
  } catch {
    // Audio is a bonus; the game stays playable if the browser blocks Web Audio.
  }
}

function roundedRect(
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

function traceSmoothPath(ctx: CanvasRenderingContext2D, points: Point[]) {
  if (points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
}

function drawPearl(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, time: number) {
  const pulse = Math.sin(time * 0.004) * 0.5 + 0.5;
  const bob = Math.sin(time * 0.0025) * cell * 0.055;
  const radius = cell * (0.18 + pulse * 0.025);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.globalCompositeOperation = "lighter";

  const halo = ctx.createRadialGradient(0, 0, radius * 0.3, 0, 0, cell * (0.85 + pulse * 0.16));
  halo.addColorStop(0, "rgba(255, 213, 132, 0.29)");
  halo.addColorStop(0.34, "rgba(255, 175, 101, 0.10)");
  halo.addColorStop(1, "rgba(255, 176, 103, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, cell * (0.85 + pulse * 0.16), 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(time * 0.00022);
  ctx.strokeStyle = "rgba(255, 225, 172, 0.54)";
  ctx.lineWidth = Math.max(0.7, cell * 0.025);
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.34, -0.4, Math.PI * 0.76);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.34, Math.PI + 0.05, Math.PI * 1.78);
  ctx.stroke();

  for (let index = 0; index < 4; index += 1) {
    const angle = index * Math.PI * 0.5 + Math.PI * 0.25;
    const orbit = cell * 0.29;
    ctx.fillStyle = "rgba(255, 207, 123, 0.82)";
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * orbit, Math.sin(angle) * orbit, cell * 0.034, 0, Math.PI * 2);
    ctx.fill();
  }

  const pearl = ctx.createRadialGradient(-radius * 0.38, -radius * 0.48, radius * 0.04, 0, 0, radius * 1.3);
  pearl.addColorStop(0, "#fff4c9");
  pearl.addColorStop(0.37, "#ffd995");
  pearl.addColorStop(0.78, "#f7a76c");
  pearl.addColorStop(1, "#b96655");
  ctx.shadowColor = "rgba(255, 185, 109, 0.9)";
  ctx.shadowBlur = cell * 0.45;
  ctx.fillStyle = pearl;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTail(ctx: CanvasRenderingContext2D, snake: Point[], cell: number, origin: Point) {
  if (snake.length < 2) return;
  const tail = snake[snake.length - 1];
  const beforeTail = snake[snake.length - 2];
  const angle = Math.atan2(tail.y - beforeTail.y, tail.x - beforeTail.x);
  ctx.save();
  ctx.translate(origin.x + (tail.x + 0.5) * cell, origin.y + (tail.y + 0.5) * cell);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(43, 139, 103, 0.9)";
  ctx.beginPath();
  ctx.moveTo(-cell * 0.12, 0);
  ctx.quadraticCurveTo(-cell * 0.44, -cell * 0.27, -cell * 0.47, -cell * 0.04);
  ctx.quadraticCurveTo(-cell * 0.58, 0, -cell * 0.47, cell * 0.04);
  ctx.quadraticCurveTo(-cell * 0.44, cell * 0.27, -cell * 0.12, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(148, 246, 188, 0.28)";
  ctx.lineWidth = Math.max(0.7, cell * 0.024);
  ctx.stroke();
  ctx.restore();
}

function drawHead(ctx: CanvasRenderingContext2D, head: Point, direction: Direction, cell: number, origin: Point, time: number) {
  const vector = VECTOR[direction];
  const angle = Math.atan2(vector.y, vector.x);
  const x = origin.x + (head.x + 0.5) * cell;
  const y = origin.y + (head.y + 0.5) * cell;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = "rgba(38, 133, 99, 0.85)";
  ctx.beginPath();
  ctx.moveTo(-cell * 0.2, -cell * 0.12);
  ctx.quadraticCurveTo(-cell * 0.54, -cell * 0.42, -cell * 0.37, -cell * 0.04);
  ctx.quadraticCurveTo(-cell * 0.5, 0, -cell * 0.37, cell * 0.04);
  ctx.quadraticCurveTo(-cell * 0.54, cell * 0.42, -cell * 0.2, cell * 0.12);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = "rgba(80, 255, 179, 0.48)";
  ctx.shadowBlur = cell * 0.38;
  const headFill = ctx.createLinearGradient(-cell * 0.36, 0, cell * 0.42, 0);
  headFill.addColorStop(0, "#278667");
  headFill.addColorStop(0.48, "#56c493");
  headFill.addColorStop(1, "#c5f1a9");
  ctx.fillStyle = headFill;
  ctx.strokeStyle = "rgba(177, 255, 204, 0.62)";
  ctx.lineWidth = Math.max(0.8, cell * 0.035);
  ctx.beginPath();
  ctx.moveTo(cell * 0.43, 0);
  ctx.quadraticCurveTo(cell * 0.31, cell * 0.22, cell * 0.05, cell * 0.28);
  ctx.quadraticCurveTo(-cell * 0.25, cell * 0.3, -cell * 0.35, cell * 0.13);
  ctx.quadraticCurveTo(-cell * 0.44, 0, -cell * 0.35, -cell * 0.13);
  ctx.quadraticCurveTo(-cell * 0.25, -cell * 0.3, cell * 0.05, -cell * 0.28);
  ctx.quadraticCurveTo(cell * 0.31, -cell * 0.22, cell * 0.43, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  for (const side of [-1, 1]) {
    const eyeY = side * cell * 0.13;
    ctx.fillStyle = "#09221d";
    ctx.beginPath();
    ctx.arc(cell * 0.12, eyeY, cell * 0.061, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe9b0";
    ctx.beginPath();
    ctx.arc(cell * 0.14, eyeY - cell * 0.012, cell * 0.022, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(10, 54, 43, 0.65)";
    ctx.lineWidth = Math.max(0.6, cell * 0.025);
    ctx.beginPath();
    ctx.moveTo(-cell * 0.12, side * cell * 0.17);
    ctx.quadraticCurveTo(-cell * 0.01, side * cell * 0.2, cell * 0.06, side * cell * 0.19);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(113, 163, 112, 0.75)";
  ctx.lineWidth = Math.max(0.6, cell * 0.025);
  ctx.beginPath();
  ctx.moveTo(cell * 0.31, -cell * 0.045);
  ctx.quadraticCurveTo(cell * 0.37, 0, cell * 0.31, cell * 0.045);
  ctx.stroke();

  const breath = Math.sin(time * 0.006) * cell * 0.012;
  ctx.fillStyle = "rgba(226, 255, 202, 0.9)";
  ctx.beginPath();
  ctx.arc(cell * 0.405, -breath, cell * 0.018, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSnake(ctx: CanvasRenderingContext2D, game: GameData, cell: number, origin: Point, time: number) {
  const points = game.snake.map((point) => ({
    x: origin.x + (point.x + 0.5) * cell,
    y: origin.y + (point.y + 0.5) * cell,
  }));
  if (points.length < 2) return;

  ctx.save();
  traceSmoothPath(ctx, points);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0a3028";
  ctx.lineWidth = cell * 0.84;
  ctx.shadowColor = "rgba(30, 201, 139, 0.36)";
  ctx.shadowBlur = cell * 0.56;
  ctx.stroke();

  const body = ctx.createLinearGradient(points[0].x, points[0].y, points[points.length - 1].x, points[points.length - 1].y);
  body.addColorStop(0, "#52bf8e");
  body.addColorStop(0.35, "#258568");
  body.addColorStop(1, "#123f36");
  ctx.shadowBlur = 0;
  ctx.strokeStyle = body;
  ctx.lineWidth = cell * 0.64;
  ctx.stroke();

  ctx.strokeStyle = "rgba(185, 255, 205, 0.2)";
  ctx.lineWidth = Math.max(0.7, cell * 0.035);
  ctx.stroke();

  for (let index = 1; index < game.snake.length; index += 1) {
    const segment = game.snake[index];
    const x = origin.x + (segment.x + 0.5) * cell;
    const y = origin.y + (segment.y + 0.5) * cell;
    const alpha = Math.max(0.1, 0.34 - index * 0.012);
    ctx.strokeStyle = `rgba(159, 247, 192, ${alpha})`;
    ctx.lineWidth = Math.max(0.65, cell * 0.028);
    ctx.beginPath();
    ctx.arc(x, y, cell * 0.23, 0.18, Math.PI * 1.34);
    ctx.stroke();
  }

  drawTail(ctx, game.snake, cell, origin);
  drawHead(ctx, game.snake[0], game.direction, cell, origin, time);
  ctx.restore();
}

function drawSparks(ctx: CanvasRenderingContext2D, sparks: Spark[], cell: number, origin: Point) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const spark of sparks) {
    const alpha = Math.max(0, spark.life / spark.duration);
    const x = origin.x + (spark.x + 0.5) * cell;
    const y = origin.y + (spark.y + 0.5) * cell;
    const size = Math.max(0.8, cell * (0.025 + alpha * 0.055));
    ctx.globalAlpha = alpha;
    ctx.shadowColor = spark.color;
    ctx.shadowBlur = size * 5;
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  game: GameData,
  status: GameStatus,
  time: number,
  ambient: AmbientParticle[],
) {
  if (!width || !height) return;
  const cell = Math.max(1, Math.min((width - 76) / COLS, (height - 72) / ROWS));
  const boardWidth = cell * COLS;
  const boardHeight = cell * ROWS;
  const origin = { x: (width - boardWidth) / 2, y: (height - boardHeight) / 2 };
  const boardX = origin.x;
  const boardY = origin.y;
  const motion = game.impact > 0 && status === "over" ? game.impact / 0.36 : 0;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  if (motion > 0) {
    ctx.translate(Math.sin(time * 0.11) * motion * 5, Math.cos(time * 0.14) * motion * 3);
  }

  const backdrop = ctx.createRadialGradient(width * 0.5, height * 0.38, 0, width * 0.5, height * 0.44, width * 0.76);
  backdrop.addColorStop(0, "#102822");
  backdrop.addColorStop(0.55, "#091b17");
  backdrop.addColorStop(1, "#061411");
  ctx.fillStyle = backdrop;
  roundedRect(ctx, 0.5, 0.5, width - 1, height - 1, 10);
  ctx.fill();

  const frame = ctx.createLinearGradient(0, 0, width, height);
  frame.addColorStop(0, "rgba(153, 229, 182, 0.22)");
  frame.addColorStop(0.48, "rgba(92, 169, 129, 0.07)");
  frame.addColorStop(1, "rgba(178, 213, 157, 0.2)");
  ctx.strokeStyle = frame;
  ctx.lineWidth = 1;
  roundedRect(ctx, 0.5, 0.5, width - 1, height - 1, 10);
  ctx.stroke();

  const water = ctx.createLinearGradient(0, boardY, 0, boardY + boardHeight);
  water.addColorStop(0, "#102c25");
  water.addColorStop(0.47, "#0b211c");
  water.addColorStop(1, "#081914");
  ctx.fillStyle = water;
  ctx.fillRect(boardX, boardY, boardWidth, boardHeight);

  const bloom = ctx.createRadialGradient(
    boardX + boardWidth * (0.55 + Math.sin(time * 0.00013) * 0.12),
    boardY + boardHeight * 0.39,
    0,
    boardX + boardWidth * 0.5,
    boardY + boardHeight * 0.5,
    boardWidth * 0.66,
  );
  bloom.addColorStop(0, "rgba(68, 147, 105, 0.09)");
  bloom.addColorStop(1, "rgba(57, 124, 94, 0)");
  ctx.fillStyle = bloom;
  ctx.fillRect(boardX, boardY, boardWidth, boardHeight);

  ctx.save();
  ctx.beginPath();
  ctx.rect(boardX, boardY, boardWidth, boardHeight);
  ctx.clip();

  for (let index = 0; index < 5; index += 1) {
    const drift = Math.sin(time * 0.00011 + index * 2.1) * boardWidth * 0.035;
    const x = boardX + boardWidth * (0.11 + index * 0.2) + drift;
    const shaft = ctx.createLinearGradient(x - cell * 1.7, 0, x + cell * 2.1, 0);
    shaft.addColorStop(0, "rgba(105, 219, 163, 0)");
    shaft.addColorStop(0.5, "rgba(105, 219, 163, 0.028)");
    shaft.addColorStop(1, "rgba(105, 219, 163, 0)");
    ctx.fillStyle = shaft;
    ctx.fillRect(x - cell * 1.7, boardY, cell * 3.8, boardHeight);
  }

  for (let band = 0; band < 4; band += 1) {
    ctx.beginPath();
    for (let index = 0; index <= 32; index += 1) {
      const ratio = index / 32;
      const x = boardX + ratio * boardWidth;
      const y = boardY + boardHeight * (0.14 + band * 0.23) + Math.sin(ratio * 11 + time * 0.00022 + band) * cell * 0.4;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(131, 220, 168, 0.035)";
    ctx.lineWidth = cell * 0.45;
    ctx.stroke();
  }

  for (const particle of ambient) {
    const x = boardX + particle.x * boardWidth + Math.sin(time * particle.speed + particle.phase) * cell * 0.28;
    const y = boardY + particle.y * boardHeight + Math.cos(time * particle.speed * 0.7 + particle.phase) * cell * 0.3;
    const alpha = 0.055 + (Math.sin(time * particle.speed * 1.7 + particle.phase) * 0.5 + 0.5) * 0.1;
    ctx.fillStyle = `rgba(190, 244, 205, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, particle.radius * cell, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let column = 0; column <= COLS; column += 1) {
    const isMajor = column % 6 === 0;
    const x = boardX + column * cell + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, boardY);
    ctx.lineTo(x, boardY + boardHeight);
    ctx.strokeStyle = isMajor ? "rgba(174, 227, 185, 0.105)" : "rgba(174, 227, 185, 0.045)";
    ctx.lineWidth = isMajor ? 0.85 : 0.55;
    ctx.stroke();
  }

  for (let row = 0; row <= ROWS; row += 1) {
    const isMajor = row % 5 === 0;
    const y = boardY + row * cell + 0.5;
    ctx.beginPath();
    ctx.moveTo(boardX, y);
    ctx.lineTo(boardX + boardWidth, y);
    ctx.strokeStyle = isMajor ? "rgba(174, 227, 185, 0.105)" : "rgba(174, 227, 185, 0.045)";
    ctx.lineWidth = isMajor ? 0.85 : 0.55;
    ctx.stroke();
  }

  ctx.restore();

  const edge = ctx.createLinearGradient(boardX, boardY, boardX + boardWidth, boardY + boardHeight);
  edge.addColorStop(0, "rgba(146, 230, 170, 0.43)");
  edge.addColorStop(0.5, "rgba(126, 195, 148, 0.2)");
  edge.addColorStop(1, "rgba(196, 192, 126, 0.34)");
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  ctx.strokeRect(boardX + 0.5, boardY + 0.5, boardWidth - 1, boardHeight - 1);

  for (const [x, y, sx, sy] of [
    [boardX, boardY, 1, 1],
    [boardX + boardWidth, boardY, -1, 1],
    [boardX, boardY + boardHeight, 1, -1],
    [boardX + boardWidth, boardY + boardHeight, -1, -1],
  ]) {
    ctx.strokeStyle = "rgba(222, 232, 179, 0.62)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y + sy * cell * 0.54);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * cell * 0.54, y);
    ctx.stroke();
  }

  const foodX = boardX + (game.food.x + 0.5) * cell;
  const foodY = boardY + (game.food.y + 0.5) * cell;
  drawPearl(ctx, foodX, foodY, cell, time);
  drawSparks(ctx, game.sparks, cell, origin);
  drawSnake(ctx, game, cell, origin, time);

  if (status === "ready" || status === "paused" || status === "over") {
    const veil = ctx.createRadialGradient(width / 2, height / 2, cell * 1.4, width / 2, height / 2, width * 0.56);
    veil.addColorStop(0, status === "ready" ? "rgba(3, 14, 12, 0.3)" : "rgba(3, 14, 12, 0.38)");
    veil.addColorStop(1, "rgba(3, 14, 12, 0.06)");
    ctx.fillStyle = veil;
    roundedRect(ctx, 1, 1, width - 2, height - 2, 10);
    ctx.fill();
  }

  ctx.restore();
}

function makeAmbientParticles(): AmbientParticle[] {
  return Array.from({ length: 72 }, (_, index) => {
    const seed = (value: number) => {
      const number = Math.sin(value * 127.1 + 311.7) * 43758.5453;
      return number - Math.floor(number);
    };
    return {
      x: seed(index + 3),
      y: seed(index + 79),
      radius: 0.014 + seed(index + 141) * 0.032,
      phase: seed(index + 209) * Math.PI * 2,
      speed: 0.00016 + seed(index + 277) * 0.00035,
    };
  });
}

function emitSparks(game: GameData, point: Point, color: string, amount: number) {
  for (let index = 0; index < amount; index += 1) {
    const angle = (Math.PI * 2 * index) / amount + Math.random() * 0.35;
    const speed = 1.2 + Math.random() * 3.2;
    const duration = 0.32 + Math.random() * 0.48;
    game.sparks.push({
      x: point.x,
      y: point.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: duration,
      duration,
      color,
    });
  }
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <circle cx="20" cy="20" r="18.4" stroke="currentColor" strokeOpacity=".32" />
      <path d="M11 24.5c2.5-5.6 5.5-8.4 9-8.4s6.5 2.8 9 8.4M14 28c1.7-3.7 3.7-5.6 6-5.6s4.3 1.9 6 5.6M17.5 12.5c.8-1.4 1.7-2.1 2.5-2.1s1.7.7 2.5 2.1" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
      <circle cx="30.5" cy="11.5" r="1.5" fill="#f4c98a" />
    </svg>
  );
}

function SoundGlyph({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3 8v4h3l4 3V5L6 8H3Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
      {muted ? (
        <path d="m13 8 4 4m0-4-4 4" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      ) : (
        <path d="M13 7.2a4 4 0 0 1 0 5.6m2-7.6a7 7 0 0 1 0 9.6" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
      )}
    </svg>
  );
}

function DirectionArrow({ direction }: { direction: Direction }) {
  const rotation = { up: 0, right: 90, down: 180, left: 270 }[direction];
  return (
    <svg viewBox="0 0 16 16" style={{ transform: `rotate(${rotation}deg)` }} fill="none" aria-hidden="true">
      <path d="M8 13V3m0 0L4.5 6.5M8 3l3.5 3.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameRef] = useState(() => ({ current: createGame() }));
  const statusRef = useRef<GameStatus>("ready");
  const inputRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  const ambientRef = useRef<AmbientParticle[] | null>(null);
  const soundRef = useRef(true);
  const bestRef = useRef(0);
  const [status, setStatus] = useState<GameStatus>("ready");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [soundOn, setSoundOn] = useState(true);

  soundRef.current = soundOn;
  if (!ambientRef.current) ambientRef.current = makeAmbientParticles();

  useEffect(() => {
    const savedBest = readBest();
    bestRef.current = savedBest;
    setBest(savedBest);
  }, []);

  const setGameStatus = (next: GameStatus) => {
    statusRef.current = next;
    setStatus(next);
  };

  const startGame = (direction: Direction = "right") => {
    gameRef.current = createGame(direction);
    setScore(0);
    setGameStatus("playing");
    playTone("start", soundRef.current);
  };

  const steer = (direction: Direction) => {
    const currentStatus = statusRef.current;
    if (currentStatus === "ready" || currentStatus === "over") {
      startGame(direction);
      return;
    }

    const game = gameRef.current;
    if (direction !== OPPOSITE[game.direction] && direction !== game.direction) {
      game.queuedDirection = direction;
    }
    if (currentStatus === "paused") {
      game.accumulator = 0;
      setGameStatus("playing");
    }
  };

  const togglePause = () => {
    if (statusRef.current === "playing") {
      gameRef.current.accumulator = 0;
      setGameStatus("paused");
    } else if (statusRef.current === "paused") {
      gameRef.current.accumulator = 0;
      setGameStatus("playing");
    }
  };

  inputRef.current = (event) => {
    const key = event.key.toLowerCase();
    const direction = KEY_DIRECTIONS[key];
    const isAction = Boolean(direction) || key === " " || key === "enter" || key === "escape" || key === "r";
    if (!isAction) return;
    event.preventDefault();
    if (event.repeat && direction) return;

    if (direction) {
      steer(direction);
      return;
    }

    const currentStatus = statusRef.current;
    if (currentStatus === "over") {
      if (key === "enter" || key === " " || key === "r") startGame();
      return;
    }
    if (currentStatus === "ready") {
      if (key === "enter" || key === " ") startGame();
      return;
    }
    if (key === "escape" || key === " ") togglePause();
    if (key === "r" && currentStatus === "paused") startGame();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => inputRef.current(event);
    window.addEventListener("keydown", handleKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;

    let frame = 0;
    let lastFrame = performance.now();
    let width = 0;
    let height = 0;
    let pixelRatio = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * pixelRatio));
      canvas.height = Math.max(1, Math.round(height * pixelRatio));
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const animate = (now: number) => {
      const delta = Math.min(50, now - lastFrame);
      lastFrame = now;
      const game = gameRef.current;
      game.elapsed = now / 1000;
      game.impact = Math.max(0, game.impact - delta / 1000);
      game.sparks = game.sparks.filter((spark) => spark.life > 0);
      for (const spark of game.sparks) {
        const seconds = delta / 1000;
        spark.life -= seconds;
        spark.x += spark.vx * seconds;
        spark.y += spark.vy * seconds;
        spark.vx *= 0.985;
        spark.vy *= 0.985;
      }

      if (statusRef.current === "playing") {
        game.accumulator += delta;
        const step = Math.max(86, 146 - game.score * 1.8);
        while (game.accumulator >= step && statusRef.current === "playing") {
          game.accumulator -= step;
          const direction = game.queuedDirection ?? game.direction;
          game.queuedDirection = null;
          game.direction = direction;
          const vector = VECTOR[direction];
          const head = game.snake[0];
          const next = { x: head.x + vector.x, y: head.y + vector.y };
          const ate = samePoint(next, game.food);
          const collisionBody = ate ? game.snake : game.snake.slice(0, -1);
          const hitWall = next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS;
          const hitSelf = collisionBody.some((part) => samePoint(part, next));

          if (hitWall || hitSelf) {
            game.impact = 0.36;
            emitSparks(game, head, "#a8f1bd", 22);
            setGameStatus("over");
            playTone("impact", soundRef.current);
            break;
          }

          game.snake.unshift(next);
          if (ate) {
            game.score += 1;
            game.food = chooseFood(game.snake);
            emitSparks(game, next, "#ffd08b", 18);
            setScore(game.score);
            playTone("pearl", soundRef.current, game.score);
            if (game.score > bestRef.current) {
              bestRef.current = game.score;
              setBest(game.score);
              try {
                window.localStorage.setItem("pelagic-best", String(game.score));
              } catch {
                // The high score remains available for this session without storage.
              }
            }
          } else {
            game.snake.pop();
          }
        }
      }

      drawScene(ctx, width, height, game, statusRef.current, now, ambientRef.current ?? []);
      frame = window.requestAnimationFrame(animate);
    };

    frame = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const showOverlay = status !== "playing";
  const scoreLabel = String(score).padStart(2, "0");
  const bestLabel = String(best).padStart(2, "0");

  return (
    <main className="game-shell">
      <div className="ambient-glow ambient-glow-one" aria-hidden="true" />
      <div className="ambient-glow ambient-glow-two" aria-hidden="true" />

      <header className="topbar">
        <div className="brand-lockup">
          <BrandMark />
          <div className="brand-copy">
            <div className="brand-name">PELAGIC</div>
            <div className="brand-caption">DERİN AKINTI</div>
          </div>
        </div>

        <div className="depth-marker">
          <span className="depth-light" />
          <span>ABİSAL BÖLGE</span>
          <span className="depth-separator">/</span>
          <span>01</span>
        </div>

        <div className="topbar-right">
          <div className="score-group" aria-live="polite">
            <div className="score-readout">
              <span className="ui-label">İNCİ</span>
              <span className="score-number">{scoreLabel}</span>
            </div>
            <span className="score-divider" />
            <div className="score-readout best-readout">
              <span className="ui-label">REKOR</span>
              <span className="score-number best-number">{bestLabel}</span>
            </div>
          </div>
          <button
            className={`sound-toggle ${soundOn ? "is-on" : ""}`}
            type="button"
            aria-label={soundOn ? "Sesi kapat" : "Sesi aç"}
            aria-pressed={soundOn}
            onClick={() => setSoundOn((current) => !current)}
          >
            <SoundGlyph muted={!soundOn} />
          </button>
        </div>
      </header>

      <section className="game-stage" aria-label="Pelagic yılan oyunu">
        <div className={`game-frame status-${status}`}>
          <canvas ref={canvasRef} className="game-canvas" aria-label="İnci toplayıp izine ve resife çarpmadan ilerle." />

          {showOverlay && (
            <div className={`state-overlay overlay-${status}`}>
              {status === "ready" && (
                <>
                  <div className="overlay-kicker"><span /> DERİN AKINTI / 01</div>
                  <h1>Işığı izle.</h1>
                  <p>İncileri topla; resife ya da kendi izine çarpma.</p>
                  <button className="primary-action" type="button" onClick={() => startGame()}>
                    <span>DERİNE DAL</span>
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path d="M4 10h11m0 0-4.5-4.5M15 10l-4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <div className="overlay-hint">BAŞLAMAK İÇİN BİR YÖN TUŞUNA BAS</div>
                </>
              )}

              {status === "paused" && (
                <>
                  <div className="overlay-kicker"><span /> AKINTI DİNLENİYOR</div>
                  <h1>Bir nefes al.</h1>
                  <p>Derinlik seni bekliyor.</p>
                  <button className="primary-action" type="button" onClick={() => togglePause()}>
                    <span>DEVAM ET</span>
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path d="M7 5.5v9l7-4.5-7-4.5Z" fill="currentColor" />
                    </svg>
                  </button>
                  <div className="overlay-hint">DEVAM ETMEK İÇİN SPACE</div>
                </>
              )}

              {status === "over" && (
                <>
                  <div className="overlay-kicker"><span className="kicker-dim" /> AKINTI SONA ERDİ</div>
                  <h1>Karanlıkta kayboldun.</h1>
                  <p>{score === 1 ? "Bir inci topladın." : `${score} inci topladın.`} Bir kez daha dene.</p>
                  <button className="primary-action" type="button" onClick={() => startGame()}>
                    <span>YENİDEN DAL</span>
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path d="M4 10h11m0 0-4.5-4.5M15 10l-4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <div className="overlay-hint">ENTER YA DA R İLE YENİDEN BAŞLA</div>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      <footer className="screen-footer">
        <div className="footer-coordinate"><span className="coordinate-star" aria-hidden="true" /> SESSİZ SULAR</div>

        <div className="keyboard-hints">
          <span className="hint-label">YÖN</span>
          <div className="key-cluster" aria-label="Ok tuşları">
            <kbd><DirectionArrow direction="up" /></kbd>
            <span className="key-row">
              <kbd><DirectionArrow direction="left" /></kbd>
              <kbd><DirectionArrow direction="down" /></kbd>
              <kbd><DirectionArrow direction="right" /></kbd>
            </span>
          </div>
          <span className="hint-or">VEYA</span>
          <div className="key-cluster wasd-cluster" aria-label="W A S D tuşları">
            <kbd>W</kbd>
            <span className="key-row"><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>
          </div>
          <span className="footer-separator" />
          <span className="hint-label">DURAKLAT</span>
          <kbd className="space-key">SPACE</kbd>
        </div>

        <div className="footer-right">
          <div className="mobile-dpad" aria-label="Dokunmatik yön kontrolleri">
            <button type="button" aria-label="Yukarı" onClick={() => steer("up")}><DirectionArrow direction="up" /></button>
            <button type="button" aria-label="Sola" onClick={() => steer("left")}><DirectionArrow direction="left" /></button>
            <button type="button" aria-label="Aşağı" onClick={() => steer("down")}><DirectionArrow direction="down" /></button>
            <button type="button" aria-label="Sağa" onClick={() => steer("right")}><DirectionArrow direction="right" /></button>
          </div>
          {(status === "playing" || status === "paused") && (
            <button className="pause-button" type="button" onClick={togglePause}>
              {status === "paused" ? "DEVAM" : "DURAKLAT"}
              <span>{status === "paused" ? "ENTER" : "SPACE"}</span>
            </button>
          )}
          <span className="footer-index">PELAGIC <span>/</span> 01</span>
        </div>
      </footer>
    </main>
  );
}

export default App;