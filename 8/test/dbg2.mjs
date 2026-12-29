import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox","--disable-dev-shm-usage"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", e => console.log("PAGEERR", e.message));
await p.goto("http://127.0.0.1:5173/", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.keyboard.press("Space");
await p.waitForTimeout(500);
await p.evaluate(() => {
  const g = window.__ay;
  const r = g.renderer;
  const orig = r.drawSnake.bind(r);
  window.__log = {};
  r.drawSnake = function (view, dt) {
    const L = window.__log;
    try {
      const st = view.state;
      const CELL = 62, FX = 154, FY = 106;
      const c = st.cells[0];
      L.n = st.cells.length; L.alpha = 1 - view.death * 2.4; L.death = view.death;
      L.px = FX + (c.x + 0.5) * CELL; L.py = FY + (c.y + 0.5) * CELL;
      orig(view, dt);
      const ctx = document.querySelector("canvas").getContext("2d");
      const d = ctx.getImageData(Math.round(L.px), Math.round(L.py), 1, 1).data;
      L.after = [d[0], d[1], d[2]];
      const ga = ctx.globalAlpha, gco = ctx.globalCompositeOperation, tf = ctx.getTransform();
      L.ctxState = { ga, gco, a: tf.a, d: tf.d, e: tf.e, f: tf.f };
      L.ok = true;
    } catch (e) { L.err = e.message + " @" + (e.stack || "").split("\n")[1]; }
  };
});
await p.waitForTimeout(600);
console.log(JSON.stringify(await p.evaluate(() => window.__log), null, 1));
await b.close();
