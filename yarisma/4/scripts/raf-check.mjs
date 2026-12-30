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
await new Promise((r) => server.listen(4177, r));

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
await page.goto("http://localhost:4177/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 800));

const fps = await page.evaluate(
  () =>
    new Promise((res) => {
      let f = 0;
      const t0 = performance.now();
      const tick = () => {
        f++;
        if (performance.now() - t0 < 3000) requestAnimationFrame(tick);
        else res({ rafFps: (f / 3).toFixed(1) });
      };
      requestAnimationFrame(tick);
    }),
);
console.log("RAF fps:", JSON.stringify(fps));

// measure raw setInterval timing
const timer = await page.evaluate(
  () =>
    new Promise((res) => {
      let n = 0;
      const t0 = performance.now();
      const id = setInterval(() => {
        n++;
        if (performance.now() - t0 > 2000) {
          clearInterval(id);
          res((n / 2).toFixed(1));
        }
      }, 16);
    }),
);
console.log("setInterval(16) actual calls/sec:", timer);

// measure how long one render takes
const renderMs = await page.evaluate(() => {
  const g = window.__game;
  const t0 = performance.now();
  return new Promise((res) => {
    requestAnimationFrame(() => {
      res("one frame delta ms: " + (performance.now() - t0).toFixed(1));
    });
  });
});
console.log(renderMs);

await browser.close();
server.close();
process.exit(0);
