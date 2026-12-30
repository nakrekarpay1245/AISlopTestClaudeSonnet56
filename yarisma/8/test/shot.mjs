import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox","--disable-dev-shm-usage"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto("http://127.0.0.1:5173/", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.keyboard.press("Space");
await p.waitForTimeout(300);
// grow a decent length quickly
for (let i = 0; i < 14; i++) {
  await p.evaluate(() => { const s = window.__ay.state; const h = s.cells[0];
    const nx = h.x + s.dir.x, ny = h.y + s.dir.y;
    if (nx>=0&&ny>=0&&nx<26&&ny<14) s.food = { x: nx, y: ny, age: 0 }; });
  await p.waitForTimeout(180);
  // steer in a loose loop
  const keys = ["ArrowUp","ArrowRight","ArrowDown","ArrowRight"];
  if (i % 3 === 0) await p.keyboard.press(keys[(i/3)%4|0]);
}
await p.waitForTimeout(500);
await p.evaluate(() => { const g = window.__ay, s = g.state; window.__t = { phase: g.phase, score: s.score, len: s.cells.length, alive: s.alive }; });
console.log(JSON.stringify(await p.evaluate(()=>window.__t)));
await p.screenshot({ path: "shots/full-play.png" });
await p.screenshot({ path: "shots/crop-play.png", clip: { x: 500, y: 260, width: 900, height: 560 } });
await b.close();
