import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox","--disable-dev-shm-usage"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", e => console.log("PAGEERR", e.message.slice(0,200)));
await p.goto("http://127.0.0.1:5173/", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.keyboard.press("Space");
await p.waitForTimeout(400);
await p.evaluate(() => {
  const g = window.__ay, r = g.renderer;
  window.__c = { frame: 0, snake: 0, part: 0, errs: [], samples: [] };
  const wrap = (name, key) => {
    const orig = r[name].bind(r);
    r[name] = function (...args) {
      window.__c[key]++;
      try { return orig(...args); } catch (e) { window.__c.errs.push(name + ": " + e.message); throw e; }
    };
  };
  wrap("frame", "frame"); wrap("drawSnake", "snake"); wrap("drawParticles", "part");
  const origFrame = r.frame;
  r.frame = function (view, dt) {
    window.__c.frame++;
    origFrame(view, dt);
    const ctx = document.querySelector("canvas").getContext("2d");
    if (window.__c.frame % 6 === 0) {
      const CELL=62,FX=154,FY=106; const c = view.state.cells[0];
      const d = ctx.getImageData(Math.round(FX+(c.x+0.5)*CELL), Math.round(FY+(c.y+0.5)*CELL), 1, 1).data;
      window.__c.samples.push([window.__c.frame, c.x, c.y, d[0], d[1], d[2]]);
    }
  };
});
await p.waitForTimeout(1400);
console.log(JSON.stringify(await p.evaluate(() => window.__c)));
await b.close();
