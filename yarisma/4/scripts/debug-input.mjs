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
await new Promise((r) => server.listen(4174, r));

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONSOLE", m.text());
});

await page.goto("http://localhost:4174/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 800));

const snap = () =>
  page.evaluate(() => {
    const g = window.__game;
    return {
      phase: g.state.phase,
      dir: g.state.dir,
      snake: g.state.snake.map((s) => `${s.x},${s.y}`).join(" "),
      ticks: g.state.ticks,
      score: g.state.score,
      food: `${g.state.food.x},${g.state.food.y}/${g.state.food.kind}`,
      queued: g.state.queuedDirs.join(","),
    };
  });

console.log("initial:", JSON.stringify(await snap()));

await page.evaluate(() => {
  window.__keys = [];
  window.addEventListener("keydown", (e) => window.__keys.push(e.key), true);
});

await page.keyboard.press("Enter");
await new Promise((r) => setTimeout(r, 500));
console.log("keys seen:", await page.evaluate(() => window.__keys));
console.log("after enter:", JSON.stringify(await snap()));

await page.keyboard.press("ArrowDown");
await new Promise((r) => setTimeout(r, 400));
console.log("keys seen:", await page.evaluate(() => window.__keys));
console.log("after down:", JSON.stringify(await snap()));

await browser.close();
server.close();
process.exit(0);
