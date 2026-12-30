import puppeteer from "puppeteer";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const DIST = path.resolve("dist");
const server = http.createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];
  let file = path.join(DIST, url === "/" ? "index.html" : url);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory())
    file = path.join(DIST, "index.html");
  res.writeHead(200, { "Content-Type": "text/html" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(4176, r));

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));

await page.goto("http://localhost:4176/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 600));

// Record every tick
await page.evaluate(() => {
  const g = window.__game;
  window.__trace = [];
  const origTick = g.tick.bind(g);
  g.tick = function () {
    const before = g.state.snake[0];
    origTick();
    window.__trace.push({
      speed: g.state.speedMs,
      t: g.state.ticks,
      from: `${before.x},${before.y}`,
      to: `${g.state.snake[0].x},${g.state.snake[0].y}`,
      dir: g.state.dir,
      q: g.state.queuedDirs.join(""),
      food: `${g.state.food.x},${g.state.food.y}`,
      phase: g.state.phase,
    });
  };
});

await page.keyboard.press("Enter");
await new Promise((r) => setTimeout(r, 5000));

// Instrument the rAF loop timing
const timing = await page.evaluate(
  () =>
    new Promise((res) => {
      const samples = [];
      let last = 0;
      let n = 0;
      const probe = (now) => {
        if (last) samples.push(now - last);
        last = now;
        if (++n < 40) requestAnimationFrame(probe);
        else
          res({
            deltas: samples.slice(0, 12).map((v) => +v.toFixed(1)),
            avg: +(samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(1),
          });
      };
      requestAnimationFrame(probe);
    }),
);
console.log("RAF deltas:", JSON.stringify(timing));

const trace = await page.evaluate(() => window.__trace);
console.log("trace length:", trace.length, "=> ticks/sec:", (trace.length/5).toFixed(2), "expected:", (5000/145).toFixed(2));
trace.slice(0, 40).forEach((t) => console.log(JSON.stringify(t)));
await browser.close();
server.close();
process.exit(0);
