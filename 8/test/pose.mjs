import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox","--disable-dev-shm-usage"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", e => console.log("ERR", e.message.slice(0,160)));
await p.goto("http://127.0.0.1:5173/", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.keyboard.press("Space");
await p.waitForTimeout(300);
await p.evaluate(() => {
  const g = window.__ay, s = g.state;
  s.stepMs = 1e9; s.acc = 0;
  // an S-shaped serpent
  const pts = [];
  for (let x = 5; x <= 20; x++) pts.push({ x, y: 9 });
  for (let y = 8; y >= 5; y--) pts.push({ x: 20, y });
  for (let x = 19; x >= 12; x--) pts.push({ x, y: 5 });
  for (let y = 6; y <= 8; y++) pts.push({ x: 12, y });
  s.cells = pts; s.prev = pts.map(c => ({...c}));
  s.dir = { x: 0, y: 0 }; s.food = { x: 21, y: 11, age: 3000 };
  s.bonus = { x: 7, y: 5, age: 900, ttl: 5200, max: 7000 };
  s.eaten = 7; s.chain = 4; s.chainTimer = 4000;
});
await p.waitForTimeout(700);
await p.screenshot({ path: "shots/pose-full.png" });
await p.screenshot({ path: "shots/pose-crop.png", clip: { x: 400, y: 380, width: 1000, height: 380 } });
await b.close();
