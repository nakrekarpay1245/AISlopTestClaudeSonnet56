import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox","--disable-dev-shm-usage"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", e => console.log("ERR", e.message));
await p.addInitScript(() => {
  window.__calls = [];
});
await p.goto("http://127.0.0.1:5173/", { waitUntil: "load" });
await p.waitForTimeout(1300);
await p.evaluate(() => {
  const g = window.__ay;
  const orig = g.startGame.bind(g);
  g.startGame = function (...a) {
    window.__calls.push({ t: performance.now(), arg: JSON.stringify(a), phase: g.phase });
    return orig(...a);
  };
  window.__t0 = performance.now();
});
await p.keyboard.press("Space");
for (const ms of [200, 500, 900, 1400]) {
  await p.waitForTimeout(ms === 200 ? 200 : 300);
  const d = await p.evaluate(() => { const g=window.__ay,s=g.state; return {t: Math.round(performance.now()-window.__t0), head:s.cells[0], acc:Math.round(s.acc), food:s.food, phase:g.phase, ai:s.ai, calls: window.__calls.length}; });
  console.log(JSON.stringify(d));
}
console.log(JSON.stringify(await p.evaluate(()=>window.__calls)));
await b.close();
