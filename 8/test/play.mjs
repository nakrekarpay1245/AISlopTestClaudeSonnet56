import { chromium } from "playwright";
import fs from "node:fs";

const URL = process.env.URL || "http://127.0.0.1:5173/";
const OUT = process.env.OUT || "shots";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("console: " + m.text());
});

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log("shot", name);
};

await page.goto(URL, { waitUntil: "load" });
await page.waitForTimeout(1800);

const hasHook = await page.evaluate(() => !!window.__ay);
console.log("dev hook:", hasHook, "| fonts:", await page.evaluate(() => document.fonts.check('16px Cinzel')));

const st = () =>
  page.evaluate(() => {
    const g = window.__ay;
    if (!g) return null;
    const s = g.state;
    return {
      phase: g.phase,
      score: s.score,
      eaten: s.eaten,
      len: s.cells.length,
      alive: s.alive,
      head: { ...s.cells[0] },
      dir: { ...s.dir },
      stepMs: Math.round(s.stepMs),
      stage: g.themeCur,
      chain: s.chain,
      chainTimer: Math.round(s.chainTimer),
      best: g.best,
      bonus: s.bonus ? { x: s.bonus.x, y: s.bonus.y } : null,
      food: { x: s.food.x, y: s.food.y },
    };
  });

await shot("01-title");
console.log("title:", await st());

// measure frame rate over 2s
const fps = await page.evaluate(
  () =>
    new Promise((res) => {
      let n = 0;
      const t0 = performance.now();
      const tick = (t) => {
        n++;
        if (t - t0 < 2000) requestAnimationFrame(tick);
        else res(Math.round((n * 1000) / (t - t0)));
      };
      requestAnimationFrame(tick);
    })
);
console.log("title fps (software raster):", fps);

// Attract-mode autopilot plays on the title screen: watch chapters change.
const seen = new Set([0]);
const t0 = Date.now();
let last = await st();
while (Date.now() - t0 < 70000) {
  await page.waitForTimeout(600);
  const s = await st();
  if (!seen.has(s.stage)) {
    seen.add(s.stage);
    console.log("chapter reached:", s.stage, s, "after", Math.round((Date.now() - t0) / 1000), "s");
    await page.waitForTimeout(1400);
    await shot(`02-chapter-${s.stage}`);
  }
  last = s;
  if (seen.size >= 5) break;
}
console.log("attract end:", last, "chapters:", [...seen].join(","));
await shot("03-attract");

// ---- start a real run
await page.keyboard.press("Space");
await page.waitForTimeout(450);
console.log("after Space:", await st());
await shot("04-play-start");

// force-feed: put the star right in front of the head and wait one step
const feed = async (wait = 260) => {
  await page.evaluate(() => {
    const g = window.__ay;
    const s = g.state;
    const h = s.cells[0];
    const x = h.x + s.dir.x;
    const y = h.y + s.dir.y;
    s.food = { x, y, age: 0 };
  });
  await page.waitForTimeout(wait);
};

for (let i = 0; i < 4; i++) await feed(300);
console.log("after 4 feeds:", await st());
await shot("05-playing-fed");

// bonus star directly ahead
await page.evaluate(() => {
  const g = window.__ay;
  const s = g.state;
  const h = s.cells[0];
  s.bonus = { x: h.x + s.dir.x, y: h.y + s.dir.y, age: 0, ttl: 7000, max: 7000 };
});
await page.waitForTimeout(120);
await shot("06-bonus");
await page.waitForTimeout(400);
console.log("after bonus:", await st());
await shot("07-bonus-eaten");

// pause / resume
await page.keyboard.press("KeyP");
await page.waitForTimeout(700);
console.log("paused:", await st());
await shot("08-paused");
await page.keyboard.press("KeyP");
await page.waitForTimeout(400);
console.log("resumed:", await st());

// mute toggle
await page.keyboard.press("KeyM");
await page.waitForTimeout(250);
await shot("09-muted");

// drive into the top wall and die
await page.keyboard.press("ArrowUp");
await page.waitForTimeout(5000);
let s = await st();
console.log("after wall run:", s);
if (s && s.phase === "playing") {
  await page.waitForTimeout(2500);
  s = await st();
  console.log("still playing?:", s);
}
await shot("10-gameover");
await page.waitForTimeout(600);
console.log("gameover:", await st());
await shot("11-gameover-settled");

// restart with a single key
await page.keyboard.press("Space");
await page.waitForTimeout(500);
console.log("restarted:", await st());
await shot("12-restarted");

// run again, this time die by self-collision: grow then coil
for (let i = 0; i < 6; i++) await feed(260);
await page.keyboard.press("ArrowLeft"); // reversal must be ignored
await page.waitForTimeout(320);
s = await st();
console.log("reverse ignored (dir should still be rightish):", s.dir, s.phase);
await page.waitForTimeout(2600);
console.log("final:", await st());

// rapid restart during dying
await page.evaluate(() => {
  const g = window.__ay;
  g.state.alive = true;
});
await page.waitForTimeout(200);
await page.keyboard.press("KeyR");
await page.waitForTimeout(400);
console.log("after R:", await st());

console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no page errors");
await browser.close();
