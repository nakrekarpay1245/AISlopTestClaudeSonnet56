import ts from 'typescript';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const source = await fs.readFile('src/game/engine.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2022 } }).outputText;
const { SnakeEngine, createInitialState, COLS, ROWS } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const events = [];
const engine = new SnakeEngine(() => {}, (event) => events.push(event.type));
const running = (state) => { engine.state = state; engine.state.phase = 'playing'; };
assert.equal(createInitialState('classic', 'left').direction, 'left');
assert.equal(createInitialState('classic', 'up').snake.length, 6);
assert.equal(createInitialState('classic', 'down').food.y, 12);

let state = createInitialState();
state.snake = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];
state.direction = 'up';
running(state); engine.step();
assert.equal(engine.state.phase, 'over');
assert.equal(engine.state.deathReason, 'wall');

state = createInitialState('endless');
state.snake = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];
state.direction = 'up';
running(state); engine.step();
assert.equal(engine.state.phase, 'playing');
assert.deepEqual(engine.state.snake[0], { x: 0, y: 19 });

state = createInitialState('endless');
state.snake = [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }];
state.direction = 'up';
state.food = { x: 0, y: 19 };
running(state); engine.step();
assert.equal(engine.state.score, 10, 'A seed reached through a portal must count');
assert.equal(engine.state.snake.length, 4);
assert.equal(engine.state.eaten, 1);

state = createInitialState();
state.snake = [{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 1, y: 3 }, { x: 1, y: 2 }];
state.direction = 'left';
running(state); engine.step();
assert.equal(engine.state.phase, 'playing', 'Moving into the old tail cell is legal when not growing');

state = createInitialState();
state.snake = [{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 1, y: 3 }, { x: 1, y: 2 }];
state.direction = 'down';
running(state); engine.step();
assert.equal(engine.state.phase, 'over');
assert.equal(engine.state.deathReason, 'self');

running(createInitialState()); engine.queueDirection('left');
assert.equal(engine.state.direction, 'right');
assert.equal(engine.queue.length, 0);
engine.queueDirection('up'); engine.queueDirection('left'); engine.queueDirection('down');
assert.deepEqual(engine.queue, ['up', 'left']);
engine.step();
assert.equal(engine.state.direction, 'up');
assert.deepEqual(engine.state.snake[0], { x: 9, y: 9 });

engine.start('classic', 'right', 50);
assert.equal(engine.state.phase, 'countdown');
assert.equal(engine.state.recordToBeat, 50);
engine.update(60); engine.update(60);
const remaining = engine.state.countdown;
engine.pause(); engine.update(60);
assert.equal(engine.state.phase, 'paused');
assert.equal(engine.state.countdown, remaining);
engine.resume();
for (let i = 0; i < 30; i++) engine.update(60);
assert.equal(engine.state.phase, 'playing');
engine.pause();
const elapsed = engine.state.elapsed;
engine.update(60);
assert.equal(engine.state.elapsed, elapsed);
engine.resume();

const path = [];
for (let y = 0; y < ROWS; y++) {
  if (y % 2 === 0) for (let x = 0; x < COLS; x++) path.push({ x, y });
  else for (let x = COLS - 1; x >= 0; x--) path.push({ x, y });
}
state = createInitialState('endless');
state.snake = path.slice(1).reverse();
state.previousSnake = state.snake.map((cell) => ({ ...cell }));
state.food = { x: 0, y: 0 };
state.direction = 'down';
state.eaten = 553;
state.score = 5530;
running(state); engine.step();
assert.equal(engine.state.phase, 'won');
assert.equal(engine.state.snake.length, COLS * ROWS);
assert.equal(engine.state.score, 5540);
assert.ok(events.includes('win'));
console.log('ENGINE TEST PASSED: wall, self, tail vacancy, portal wrap, reverse input, queued turns, countdown pause, and full-board victory');
