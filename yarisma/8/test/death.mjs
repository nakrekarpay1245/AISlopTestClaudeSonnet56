import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox","--disable-dev-shm-usage"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", e => console.log("ERR", e.message));
await p.goto("http://127.0.0.1:5173/", { waitUntil: "load" });
await p.waitForTimeout(1300);
await p.keyboard.press("Space");
await p.waitForTimeout(300);
// freeze, pose a serpent, then arm a crash 2 cells from the right wall
await p.evaluate(() => {
  const g = window.__ay, s = g.state;
  s.stepMs = 1e9; s.acc = 0;
  const pts = [];
  for (let x = 6; x <= 12; x++) pts.push({ x, y: 6 });
  for (let y = 7; y <= 10; y++) pts.push({ x: 12, y });
  for (let x = 11; x >= 9; x--) pts.push({ x, y: 10 });
  s.cells = pts; s.prev = pts.map(c => ({...c}));
  s.dir = { x: 1, y: 0 }; s.food = { x: 20, y: 3, age: 2000 }; s.eaten = 8; s.score = 620;
});
await p.waitForTimeout(400);
await p.screenshot({ path: "shots/J-posed.png" });
// arm: put head 2 cells from the wall and run at normal speed
await p.evaluate(() => {
  const s = window.__ay.state;
  const pts = [];
  for (let x = 23; x >= 17; x--) pts.push({ x, y: 6 });
  for (let y = 7; y <= 9; y++) pts.push({ x: 17, y });
  s.cells = pts; s.prev = pts.map(c => ({...c}));
  s.dir = { x: 1, y: 0 }; s.stepMs = 150; s.acc = 0;
});
await p.waitForTimeout(220);
console.log("phase:", await p.evaluate(() => window.__ay.phase));
await p.screenshot({ path: "shots/K-die1.png" });
await p.waitForTimeout(260);
await p.screenshot({ path: "shots/L-die2.png" });
await p.waitForTimeout(1000);
await p.screenshot({ path: "shots/M-gameover.png" });
await b.close();
