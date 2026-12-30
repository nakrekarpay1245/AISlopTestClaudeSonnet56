import puppeteer from "puppeteer";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const DIST = path.resolve("dist");
const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
};

const server = http.createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];
  let file = path.join(DIST, url === "/" ? "index.html" : url);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST, "index.html");
  }
  res.writeHead(200, {
    "Content-Type": MIME[path.extname(file)] || "application/octet-stream",
  });
  fs.createReadStream(file).pipe(res);
});

await new Promise((r) => server.listen(4173, r));

const browser = await puppeteer.launch({
  headless: "new",
  args: [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-gl=swiftshader",
    "--window-size=1920,1080",
    "--autoplay-policy=no-user-gesture-required",
  ],
});

const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push("console.error: " + m.text());
});
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("requestfailed", (r) =>
  errors.push("requestfailed: " + r.url() + " " + r.failure()?.errorText),
);

await page.goto("http://localhost:4173/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 1200));

const log = (...a) => console.log("•", ...a);

// 1. Title screen present?
const titleText = await page.$eval("h1", (el) => el.textContent).catch(() => null);
log("title h1:", JSON.stringify(titleText));

const canvasBox = await page.$eval("canvas", (el) => {
  const r = el.getBoundingClientRect();
  return { w: r.width, h: r.height, x: r.x, y: r.y };
});
log("canvas rect:", JSON.stringify(canvasBox));

// Check the canvas actually rendered (not blank)
const pixels = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  const ctx = c.getContext("2d");
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let nonBlack = 0;
  let sum = 0;
  const colors = new Set();
  for (let i = 0; i < d.length; i += 4 * 97) {
    sum += d[i] + d[i + 1] + d[i + 2];
    if (d[i] + d[i + 1] + d[i + 2] > 40) nonBlack++;
    colors.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
  }
  return { nonBlack, sum, distinct: colors.size, w: c.width, h: c.height };
});
log("pixel sample:", JSON.stringify(pixels));

// 2. Start the game
await page.keyboard.press("Enter");
await new Promise((r) => setTimeout(r, 800));

// 3. Steer around, verify the snake moves and eats
const readState = () =>
  page.evaluate(() => {
    const c = document.querySelector("canvas");
    return {
      canvas: [c.width, c.height],
    };
  });

await page.keyboard.press("ArrowDown");
await new Promise((r) => setTimeout(r, 700));
await page.keyboard.press("ArrowRight");
await new Promise((r) => setTimeout(r, 700));

// Check the score text in HUD updates
const hudScore = await page.$eval("header", (el) => el.innerText.replace(/\n/g, " | "));
log("HUD:", hudScore);

// 4. Play a scripted long session: spiral to survive & collect
const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowDown"];
for (let i = 0; i < 200; i++) {
  await page.keyboard.press(keys[i % 4]);
  await new Promise((r) => setTimeout(r, 120));
}
const hudAfter = await page.$eval("header", (el) => el.innerText.replace(/\n/g, " | "));
log("HUD after play:", hudAfter);

// 5. Test space (shift)
await page.keyboard.press("Space");
await new Promise((r) => setTimeout(r, 300));

// 6. Test pause
await page.keyboard.press("p");
await new Promise((r) => setTimeout(r, 400));
const paused = await page.evaluate(() => document.body.innerText.includes("Duraklatıldı"));
log("pause overlay visible:", paused);
await page.keyboard.press("p");
await new Promise((r) => setTimeout(r, 300));

// 7. Test mute
await page.keyboard.press("m");
await new Promise((r) => setTimeout(r, 200));
const muteBtn = await page.$eval("header button:last-of-type", (el) => el.textContent);
log("mute button:", muteBtn);

// 8. Force death by driving into a wall, then restart
await page.evaluate(() => {
  // nothing; just steer up repeatedly into the top wall
});
for (let i = 0; i < 40; i++) {
  await page.keyboard.press("ArrowUp");
  await new Promise((r) => setTimeout(r, 60));
}
await new Promise((r) => setTimeout(r, 900));
const deadText = await page.evaluate(() => document.body.innerText);
log("dead screen present:", deadText.includes("Oyun Bitti"));
if (deadText.includes("Oyun Bitti")) {
  log("dead panel:", deadText.replace(/\n+/g, " | ").slice(0, 400));
}

// 9. Restart with Enter
await page.keyboard.press("Enter");
await new Promise((r) => setTimeout(r, 900));
const afterRestart = await page.evaluate(() => document.body.innerText);
log("restarted, title visible:", afterRestart.includes("Duraklatıldı"));

const hudRestart = await page.$eval("header", (el) => el.innerText.replace(/\n/g, " | "));
log("HUD after restart:", hudRestart);

// 10. Screenshot
await page.screenshot({ path: "shot-game.png" });
await page.keyboard.press("r");
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: "shot-play.png" });

// fps check
const fps = await page.evaluate(
  () =>
    new Promise((res) => {
      let f = 0;
      const t0 = performance.now();
      const tick = () => {
        f++;
        if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
        else res(Math.round((f * 1000) / (performance.now() - t0)));
      };
      requestAnimationFrame(tick);
    }),
);
log("fps:", fps);

log("ERRORS:", errors.length ? errors.slice(0, 12) : "none");

await browser.close();
server.close();
process.exit(0);
