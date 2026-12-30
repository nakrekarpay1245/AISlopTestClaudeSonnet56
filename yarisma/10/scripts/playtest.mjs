import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

await fs.mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
await page.goto('http://127.0.0.1:5173', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(async () => {
  const modules = performance.getEntriesByType('resource').map((entry) => entry.name).filter((name) => name.includes('/src/game/engine.ts'));
  const { SnakeEngine } = await import(modules[modules.length - 1] || '/src/game/engine.ts');
  const original = SnakeEngine.prototype.notify;
  SnakeEngine.prototype.notify = function () { window.__engine = this; return original.call(this); };
});
const getState = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__engine.state)));
await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__engine?.state.phase === 'playing');
const vectors = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
const opposite = { right: 'left', left: 'right', up: 'down', down: 'up' };
const keys = { right: 'ArrowRight', left: 'ArrowLeft', up: 'ArrowUp', down: 'ArrowDown' };
const dirs = Object.keys(vectors);
const same = (a, b) => a.x === b.x && a.y === b.y;

function routeToFood(state) {
  const occupied = new Set(state.snake.slice(0, -1).map((c) => `${c.x},${c.y}`));
  occupied.delete(`${state.snake[0].x},${state.snake[0].y}`);
  const queue = [{ cell: state.snake[0], first: null }];
  const visited = new Set([`${state.snake[0].x},${state.snake[0].y}`]);
  let fallback = null;
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    for (const dir of dirs) {
      if (!node.first && dir === opposite[state.direction]) continue;
      const [dx, dy] = vectors[dir];
      const cell = { x: node.cell.x + dx, y: node.cell.y + dy };
      if (state.mode === 'endless') { cell.x = (cell.x + 28) % 28; cell.y = (cell.y + 20) % 20; }
      else if (cell.x < 0 || cell.x >= 28 || cell.y < 0 || cell.y >= 20) continue;
      const key = `${cell.x},${cell.y}`;
      if (occupied.has(key) || visited.has(key)) continue;
      const first = node.first || dir;
      if (!fallback) fallback = first;
      if (same(cell, state.food)) return first;
      visited.add(key);
      queue.push({ cell, first });
    }
  }
  return fallback;
}

async function playToFoods(target, timeout = 70000) {
  const started = Date.now();
  let lastHead = '';
  while (Date.now() - started < timeout) {
    const state = await getState();
    assert.notEqual(state.phase, 'over', `Autoplay died at ${state.eaten} foods (${state.deathReason})`);
    if (state.eaten >= target) return state;
    if (state.phase !== 'playing') { await page.waitForTimeout(30); continue; }
    const head = `${state.snake[0].x},${state.snake[0].y}`;
    if (head !== lastHead) {
      lastHead = head;
      const next = routeToFood(state);
      if (next && next !== state.direction) await page.keyboard.press(keys[next]);
    }
    await page.waitForTimeout(18);
  }
  throw new Error(`Autoplay did not reach ${target} foods`);
}

const played = await playToFoods(15);
await page.keyboard.press('Space');
await page.waitForFunction(() => window.__engine.state.phase === 'paused');
console.log('Long run:', { score: played.score, eaten: played.eaten, level: played.level, length: played.snake.length, elapsed: played.elapsed, tickDuration: played.tickDuration });
assert.equal(played.score, 150);
assert.equal(played.level, 4);
assert.equal(played.snake.length, 21);
assert.equal(await page.locator('.milestone.achieved').count(), 3);
assert.equal(await page.locator('.rhythm-level').textContent(), '04');
await page.screenshot({ path: 'artifacts/yanki-playing-longrun.png', fullPage: true });
assert.equal((await getState()).phase, 'paused');
const stopped = (await getState()).elapsed;
await page.waitForTimeout(200);
assert.equal((await getState()).elapsed, stopped);

await page.keyboard.press('r');
await page.waitForFunction(() => window.__engine.state.phase === 'playing');
let state = await getState();
assert.equal(state.score, 0);
await page.keyboard.press('w');
await page.waitForTimeout(175);
await page.keyboard.press('a');
await page.waitForTimeout(175);
await page.keyboard.press('s');
await page.waitForFunction(() => window.__engine.state.phase === 'over');
state = await getState();
assert.equal(state.deathReason, 'self');
console.log('Self collision with WASD:', { reason: state.deathReason, score: state.score });
await page.waitForTimeout(350);
await page.screenshot({ path: 'artifacts/yanki-self-collision.png', fullPage: true });

await page.getByRole('button', { name: 'Sonsuz', exact: true }).click();
await page.waitForTimeout(50);
assert.equal((await getState()).mode, 'endless');
await page.keyboard.press('ArrowLeft');
await page.waitForFunction(() => window.__engine.state.phase === 'playing');
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(180);
assert.equal((await getState()).direction, 'left', 'Reverse direction must be ignored');
await page.waitForFunction(() => window.__engine.state.mode === 'endless' && window.__engine.state.snake[0].x >= 26 && window.__engine.state.direction === 'left', { timeout: 6500 });
state = await getState();
assert.equal(state.phase, 'playing');
console.log('Endless wrap:', { head: state.snake[0], score: state.score, phase: state.phase });
await page.keyboard.press('w');
await page.waitForTimeout(200);
assert.equal((await getState()).direction, 'up');
const endlessPlayed = await playToFoods(5);
await page.keyboard.press('Space');
await page.waitForFunction(() => window.__engine.state.phase === 'paused');
assert.equal(endlessPlayed.level, 2);
console.log('Endless long run:', { score: endlessPlayed.score, level: endlessPlayed.level, length: endlessPlayed.snake.length });

await page.keyboard.press('Enter');
await page.evaluate(() => window.dispatchEvent(new Event('blur')));
await page.waitForTimeout(50);
assert.equal((await getState()).phase, 'paused');
await page.keyboard.press('Enter');
assert.equal((await getState()).phase, 'playing');
await page.keyboard.press('m');
assert.equal(await page.locator('.sound-toggle').getAttribute('aria-pressed'), 'false');
await page.keyboard.press('m');
assert.equal(await page.locator('.sound-toggle').getAttribute('aria-pressed'), 'true');
await page.locator('.header-nav .nav-link').filter({ hasText: 'Nasıl oynanır' }).click();
assert.equal((await getState()).phase, 'paused');
assert.equal(await page.locator('.game-dialog').count(), 1);
await page.screenshot({ path: 'artifacts/yanki-help.png', fullPage: true });
await page.keyboard.press('Escape');
assert.equal((await getState()).phase, 'playing');
await page.keyboard.press('Space');
const best = (await getState()).score;
await page.reload({ waitUntil: 'networkidle' });
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('yanki.garden.v1')));
assert.ok(stored.best >= 150);
assert.ok(stored.runs.some((run) => run.score >= 150));
console.log('Persistence after reload:', { best: stored.best, runs: stored.runs.length, pausedScore: best });
const performanceResult = await page.evaluate(() => new Promise((resolve) => {
  const intervals = [];
  let previous = performance.now();
  const frame = (now) => {
    intervals.push(now - previous); previous = now;
    if (intervals.length >= 120) {
      const average = intervals.reduce((sum, n) => sum + n, 0) / intervals.length;
      intervals.sort((a, b) => a - b);
      resolve({ averageMs: average, p95Ms: intervals[Math.floor(intervals.length * .95)], estimatedFPS: 1000 / average });
    } else requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}));
console.log('Canvas performance at 1920x1080:', performanceResult);
assert.ok(performanceResult.estimatedFPS > 40);
console.log('Browser errors:', errors);
assert.deepEqual(errors, []);
console.log('EXTENDED PLAYTEST PASSED');
await browser.close();
