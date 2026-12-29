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
await new Promise((r) => server.listen(4178, r));

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
await page.goto("http://localhost:4178/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 700));

await page.keyboard.press("Enter");
await new Promise((r) => setTimeout(r, 2500));

// Sample the state repeatedly and see how ticks advance
const samples = [];
for (let i = 0; i < 12; i++) {
  await new Promise((r) => setTimeout(r, 250));
  samples.push(
    await page.evaluate(() => ({
      t: window.__game.state.ticks,
      p: window.__game.state.phase,
      now: performance.now() | 0,
    })),
  );
}
samples.forEach((s, i) => {
  const prev = i > 0 ? samples[i - 1] : null;
  const dt = prev ? s.now - prev.now : 0;
  const dticks = prev ? s.t - prev.t : 0;
  console.log(
    `sample ${i}: ticks=${s.t} phase=${s.p} wallDelta=${dt}ms tickDelta=${dticks} => rate ${((dticks / dt) * 1000).toFixed(2)}/s`,
  );
});

await browser.close();
server.close();
process.exit(0);
