import { chromium } from "playwright";
import fs from "node:fs";
fs.mkdirSync("shots", { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox","--disable-dev-shm-usage","--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = [];
p.on("pageerror", e => errs.push("pageerror: " + e.message));
p.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text()); });
await p.goto("http://127.0.0.1:5173/", { waitUntil: "load" });
await p.waitForTimeout(1600);

const st = () => p.evaluate(() => { const g = window.__ay, s = g.state;
  return { phase: g.phase, score: s.score, eaten: s.eaten, len: s.cells.length, alive: s.alive,
           dir: s.dir, stepMs: Math.round(s.stepMs), stage: g.themeCur, chain: s.chain, best: g.best }; });

// --- audio sanity: context running, nodes making sound?
const audio = await p.evaluate(async () => {
  const g = window.__ay;
  const a = g.audio;
  if (!a.ctx) return "no ctx (needs a gesture)";
  return { state: a.ctx.state, rate: a.ctx.sampleRate, t: +a.ctx.currentTime.toFixed(2) };
});
console.log("audio before gesture:", JSON.stringify(audio));

await p.keyboard.press("Space");
await p.waitForTimeout(700);
console.log("start:", JSON.stringify(await st()));
console.log("audio after gesture:", JSON.stringify(await p.evaluate(() => {
  const a = window.__ay.audio;
  return a.ctx ? { state: a.ctx.state, t: +a.ctx.currentTime.toFixed(2), musicOn: a.musicOn } : "none";
})));

// real audio output measurement via an analyser tap
await p.evaluate(() => {
  const a = window.__ay.audio;
  const an = a.ctx.createAnalyser();
  an.fftSize = 2048;
  a.master.connect(an);
  window.__an = an;
  window.__peak = 0;
  const buf = new Float32Array(an.fftSize);
  window.__meter = setInterval(() => {
    an.getFloatTimeDomainData(buf);
    for (const v of buf) if (Math.abs(v) > window.__peak) window.__peak = Math.abs(v);
  }, 30);
});
await p.waitForTimeout(4500);
console.log("music peak amplitude over 4.5s:", await p.evaluate(() => { clearInterval(window.__meter); return +window.__peak.toFixed(3); }));

// --- test pause properly: hold still by pausing quickly
await p.keyboard.press("KeyP");
await p.waitForTimeout(600);
console.log("paused:", JSON.stringify(await st()));
await p.screenshot({ path: "shots/A-paused.png" });
const frozen1 = await st();
await p.waitForTimeout(600);
const frozen2 = await st();
console.log("frozen while paused:", frozen1.len === frozen2.len && frozen1.score === frozen2.score);
await p.keyboard.press("KeyP");
await p.waitForTimeout(400);
console.log("resumed:", JSON.stringify(await st()));

// --- grow into a long beautiful snake while steering in a safe loop, then screenshot
await p.evaluate(() => {
  const g = window.__ay, s = g.state;
  s.stepMs = 1e9; s.acc = 0;
  const pts = [];
  for (let x = 12; x >= 4; x--) pts.push({ x, y: 6 });
  for (let y = 7; y <= 10; y++) pts.push({ x: 4, y });
  for (let x = 5; x <= 18; x++) pts.push({ x, y: 10 });
  for (let y = 9; y >= 7; y--) pts.push({ x: 18, y });
  for (let x = 17; x >= 8; x--) pts.push({ x, y: 7 });
  s.cells = pts; s.prev = pts.map(c => ({...c}));
  s.dir = { x: -1, y: 0 }; s.food = { x: 21, y: 4, age: 1200 };
  s.bonus = { x: 22, y: 11, age: 1500, ttl: 5600, max: 7000 };
  s.eaten = 7; s.score = 430; s.chain = 4; s.chainTimer = 4200; s.chainTimer = 4200;
});
await p.waitForTimeout(900);
await p.screenshot({ path: "shots/B-play-long.png" });

// --- death by wall
await p.evaluate(() => { const s = window.__ay.state; s.stepMs = 70; s.acc = 0; s.dir = { x: -1, y: 0 }; s.cells = s.cells.slice(0, 6); s.prev = s.cells.map(c=>({...c})); s.dir={x:1,y:0}; s.cells = [{x:22,y:6},{x:21,y:6},{x:20,y:6},{x:19,y:6}]; s.prev = s.cells.map(c=>({...c})); });
await p.waitForTimeout(700);
console.log("dying:", JSON.stringify(await st()));
await p.screenshot({ path: "shots/C-dying.png" });
await p.waitForTimeout(1200);
console.log("gameover:", JSON.stringify(await st()));
await p.screenshot({ path: "shots/D-gameover.png" });

// restart with R, verify fresh state
await p.keyboard.press("KeyR");
await p.waitForTimeout(350);
console.log("restart R:", JSON.stringify(await st()));
// arrow key restart from gameover
await p.evaluate(() => { const s = window.__ay.state; s.stepMs = 70; s.dir = {x:1,y:0}; s.cells=[{x:23,y:6},{x:22,y:6},{x:21,y:6}]; s.prev=s.cells.map(c=>({...c})); });
await p.waitForTimeout(400);
await p.keyboard.press("Enter");
await p.waitForTimeout(300);
console.log("restart Enter:", JSON.stringify(await st()));
// reversal guard
await p.keyboard.press("ArrowLeft");
await p.waitForTimeout(250);
console.log("after left (should still be right):", JSON.stringify((await st()).dir));
await p.keyboard.press("ArrowDown");
await p.waitForTimeout(180);
console.log("after down:", JSON.stringify((await st()).dir));

// WASD
await p.keyboard.press("KeyD");
await p.waitForTimeout(180);
console.log("after D:", JSON.stringify((await st()).dir));

// mouse click on sound button must not start/restart the game
const before = await st();
await p.mouse.click(1400, 60);
await p.waitForTimeout(300);
const after = await st();
console.log("clicking HUD button keeps run:", before.phase === after.phase);

console.log(errs.length ? "ERRORS:\n" + errs.join("\n") : "no page errors");
await b.close();
