import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox","--disable-dev-shm-usage","--autoplay-policy=no-user-gesture-required"] });
const errs = [];
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", e => errs.push("pageerror: " + e.message));
p.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text()); });
await p.goto("http://127.0.0.1:5173/", { waitUntil: "load" });
await p.waitForTimeout(1500);
const st = () => p.evaluate(() => { const g = window.__ay, s = g.state;
  return { phase: g.phase, score: s.score, eaten: s.eaten, len: s.cells.length, alive: s.alive,
           dir: s.dir, step: Math.round(s.stepMs), stage: g.themeCur, x: s.cells[0].x, y: s.cells[0].y }; });

// 1) fresh run: does it survive without input?
await p.keyboard.press("Space");
await p.waitForTimeout(4000);
console.log("4s no input:", JSON.stringify(await st()));
await p.keyboard.press("KeyP");
await p.waitForTimeout(500);
console.log("paused:", JSON.stringify(await st()));
await p.screenshot({ path: "shots/E-paused.png" });
await p.keyboard.press("KeyP");
await p.waitForTimeout(300);

// 2) play a real-ish run: feed near head repeatedly while steering in a loop
const dirs = ["ArrowUp","ArrowRight","ArrowDown","ArrowLeft"];
for (let i = 0; i < 24; i++) {
  await p.evaluate(() => { const s = window.__ay.state; const h = s.cells[0];
    const nx = h.x + s.dir.x, ny = h.y + s.dir.y;
    if (nx>=0&&ny>=0&&nx<26&&ny<14 && !s.cells.some(c=>c.x===nx&&c.y===ny)) s.food = { x:nx, y:ny, age:0 };
    if (i => 0) {} });
  await p.waitForTimeout(120);
  const s = await st();
  if (!s.alive) break;
  // keep it inside: turn when close to a wall
  if (s.x >= 23) await p.keyboard.press("ArrowUp");
  else if (s.x <= 2) await p.keyboard.press("ArrowDown");
  else if (s.y >= 12) await p.keyboard.press("ArrowLeft");
  else if (s.y <= 1) await p.keyboard.press("ArrowRight");
  if (i % 6 === 5) await p.keyboard.press(dirs[i % 4]);
}
console.log("after feeding run:", JSON.stringify(await st()));
await p.screenshot({ path: "shots/F-run.png" });

// 3) resize check: 1280x720
await p.setViewportSize({ width: 1280, height: 720 });
await p.waitForTimeout(500);
await p.screenshot({ path: "shots/G-1280.png" });
await p.setViewportSize({ width: 1920, height: 1080 });
await p.waitForTimeout(300);

// 4) let the attract mode run to the final chapter and capture it
await p.evaluate(() => { window.__ay.startGame(); });
await p.waitForTimeout(200);
await p.evaluate(() => { const g = window.__ay; g.state.alive = false; });
await p.waitForTimeout(1800);
console.log("after force death -> ", JSON.stringify(await st()));
console.log(errs.length ? "ERRORS:\n" + errs.join("\n") : "no page errors");
await b.close();
