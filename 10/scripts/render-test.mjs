import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

await fs.mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
await page.goto('http://127.0.0.1:5173', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: 'artifacts/yanki-final-desktop.png', fullPage: true });
await page.evaluate(async () => {
  const resources = performance.getEntriesByType('resource').map((entry) => entry.name);
  const engineModule = resources.filter((name) => name.includes('/src/game/engine.ts')).pop() || '/src/game/engine.ts';
  const rendererModule = resources.filter((name) => name.includes('/src/game/renderer.ts')).pop() || '/src/game/renderer.ts';
  const { SnakeEngine } = await import(engineModule);
  const { FieldRenderer } = await import(rendererModule);
  const notify = SnakeEngine.prototype.notify;
  SnakeEngine.prototype.notify = function () { window.__engine = this; return notify.call(this); };
  const draw = FieldRenderer.prototype.draw;
  FieldRenderer.prototype.draw = function (...args) { window.__renderer = this; return draw.apply(this, args); };
  const snake = FieldRenderer.prototype.drawSnake;
  window.__gaps = [];
  FieldRenderer.prototype.drawSnake = function (points, ...args) {
    if (!args[2]) {
      for (let i = 1; i < points.length; i++) window.__gaps.push(Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y) / this.cell);
      window.__visualHead = { ...points[points.length - 1] };
    }
    return snake.call(this, points, ...args);
  };
  const head = FieldRenderer.prototype.drawHead;
  FieldRenderer.prototype.drawHead = function (point, ...args) {
    if (!args[2]) window.__eyes = { ...point, angle: args[0] };
    return head.call(this, point, ...args);
  };
});
await page.keyboard.press('ArrowDown');
await page.waitForFunction(() => window.__engine?.state.phase === 'playing');
await page.waitForTimeout(220);
await page.keyboard.press('Space');
await page.waitForTimeout(180);
let visual = await page.evaluate(() => {
  const engine = window.__engine.state;
  const previous = engine.previousSnake[0];
  const current = engine.snake[0];
  const alpha = window.__engine.interpolation;
  const expected = window.__renderer.toPixel({ x: previous.x + (current.x - previous.x) * alpha, y: previous.y + (current.y - previous.y) * alpha });
  return { expected, eyes: window.__eyes, cell: window.__renderer.cell, direction: engine.direction, phase: engine.phase, gaps: window.__gaps };
});
console.log('Head measurement:', visual);
assert.ok(Math.hypot(visual.expected.x - visual.eyes.x, visual.expected.y - visual.eyes.y) < 1, 'Eyes must be drawn on the actual head, not the tail');
assert.ok(Math.abs(visual.eyes.angle - Math.PI / 2) < 0.05);
assert.ok(visual.gaps.every((gap) => gap < 1.1), 'Body should not contain artificial long connections');
console.log('Head alignment:', { expected: visual.expected, drawn: visual.eyes, direction: visual.direction });

await page.keyboard.press('r');
await page.waitForFunction(() => window.__engine.state.phase === 'over', { timeout: 6500 });
await page.getByRole('button', { name: 'Sonsuz', exact: true }).click();
await page.keyboard.press('ArrowLeft');
await page.waitForFunction(() => window.__engine.state.phase === 'playing');
await page.evaluate(() => { window.__gaps = []; });
await page.waitForFunction(() => window.__engine.state.snake[0].x >= 26 && window.__engine.state.direction === 'left', { timeout: 6500 });
await page.waitForTimeout(60);
await page.screenshot({ path: 'artifacts/yanki-endless-wrap.png', fullPage: true });
await page.keyboard.press('Space');
await page.waitForTimeout(150);
visual = await page.evaluate(() => {
  const renderer = window.__renderer;
  const engine = window.__engine.state;
  const ctx = document.querySelector('canvas').getContext('2d');
  const y = Math.round((renderer.offsetY + (engine.snake[0].y + 0.5) * renderer.cell) * renderer.dpr);
  const x = Math.round((renderer.offsetX + renderer.cell * 7) * renderer.dpr);
  const width = Math.round(renderer.cell * 12 * renderer.dpr);
  const height = Math.max(2, Math.round(renderer.cell * .15 * renderer.dpr));
  const pixels = ctx.getImageData(x, y - height / 2, width, height).data;
  let purplePixels = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] > 110 && pixels[i + 1] > 85 && pixels[i + 2] > 130) purplePixels++;
  }
  return { gaps: window.__gaps, purplePixels, head: engine.snake[0], phase: engine.phase };
});
assert.ok(visual.gaps.every((gap) => gap < 1.1), 'Wrapped segments must be continuous in unwrapped space');
assert.ok(visual.purplePixels < 5, 'No purple bridge should cross the middle of the field during a portal wrap');
console.log('Portal rendering:', visual);
assert.deepEqual(errors, []);

await page.setViewportSize({ width: 390, height: 844 });
await page.reload({ waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: 'artifacts/yanki-final-mobile.png', fullPage: true });
console.log('RENDER TEST PASSED');
await browser.close();
