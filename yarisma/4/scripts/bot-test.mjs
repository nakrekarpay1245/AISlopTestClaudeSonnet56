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
await new Promise((r) => server.listen(4175, r));

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("console: " + m.text());
});

await page.goto("http://localhost:4175/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 700));

const log = (...a) => console.log("•", ...a);

// Install an in-page bot that drives the snake toward the food, avoiding walls.
await page.evaluate(() => {
  const g = window.__game;
  window.__bot = { eaten: 0, maxLevel: 1, died: false };
  const DIRS = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  };
  const OPP = { up: "down", down: "up", left: "right", right: "left" };
  window.__botTimer = setInterval(() => {
    if (g.state.phase !== "playing") return;
    const s = g.state;
    const head = s.snake[0];
    const food = s.food;
    const GW = 28,
      GH = 20;
    const isWall = (x, y) => {
      if (x < 0 || y < 0 || x >= GW || y >= GH) return true;
      return s.grid[x + y * GW] === 1;
    };
    const onSnake = (x, y, skipTail) => {
      for (let i = 0; i < s.snake.length - (skipTail ? 1 : 0); i++) {
        if (s.snake[i].x === x && s.snake[i].y === y) return true;
      }
      return false;
    };
    // BFS from head to food avoiding walls + body
    const path = (limit) => {
      const key = (x, y) => x + "," + y;
      const q = [[head.x, head.y, ""]];
      const seen = new Set([key(head.x, head.y)]);
      while (q.length) {
        const [x, y, d] = q.shift();
        if (x === food.x && y === food.y) return d || null;
        if (d.length >= limit) continue;
        for (const k of ["right", "down", "left", "up"]) {
          const [dx, dy] = DIRS[k];
          const nx = x + dx,
            ny = y + dy;
          if (isWall(nx, ny) || onSnake(nx, ny, true)) continue;
          if (seen.has(key(nx, ny))) continue;
          seen.add(key(nx, ny));
          q.push([nx, ny, d + k]);
        }
      }
      return null;
    };
    const cur = s.dir;
    let best = null;
    const p = path(12);
    if (p && p.length) {
      const k = p[0];
      if (k !== OPP[cur]) best = k;
    }
    if (!best) {
      // fallback: any safe direction that isn't reversing
      for (const k of ["right", "down", "left", "up"]) {
        const [dx, dy] = DIRS[k];
        const nx = head.x + dx,
          ny = head.y + dy;
        if (isWall(nx, ny) || onSnake(nx, ny, true)) continue;
        if (k === OPP[cur]) continue;
        best = k;
        break;
      }
    }
    if (best) {
      const map = {
        right: "ArrowRight",
        down: "ArrowDown",
        left: "ArrowLeft",
        up: "ArrowUp",
      };
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: map[best], code: "Key" + map[best], bubbles: true, cancelable: true }),
      );
    }
  }, 60);
});

await page.keyboard.press("Enter");
await new Promise((r) => setTimeout(r, 500));
log("phase after start:", await page.evaluate(() => window.__game.state.phase));

// let the bot play for 25 seconds
for (let i = 0; i < 50; i++) {
  await new Promise((r) => setTimeout(r, 500));
  const st = await page.evaluate(() => {
    const g = window.__game;
    return {
      phase: g.state.phase,
      score: g.state.score,
      level: g.state.level,
      len: g.state.snake.length,
      eaten: g.state.eatenTotal,
      head: g.state.snake[0],
      food: g.state.food,
      gridWalls: g.state.grid.filter((v) => v === 1).length,
      gate: g.state.gate,
    };
  });
  if (st.phase === "dead") {
    log("DIED at iteration", i, JSON.stringify(st));
    break;
  }
  if (i % 8 === 0) log("t=" + i * 0.5 + "s", JSON.stringify(st));
  if (st.level >= 3) {
    log("reached level 3+", JSON.stringify(st));
    break;
  }
}

const final = await page.evaluate(() => {
  const g = window.__game;
  return {
    phase: g.state.phase,
    score: g.state.score,
    level: g.state.level,
    len: g.state.snake.length,
    eaten: g.state.eatenTotal,
  };
});
log("final:", JSON.stringify(final));

// death screen?
await page.evaluate(() => clearInterval(window.__botTimer));
const bodyText = await page.evaluate(() => document.body.innerText);
log("game over visible:", bodyText.includes("Oyun Bitti"));
await page.screenshot({ path: "shot-bot.png" });

// restart and verify fresh state
if (bodyText.includes("Oyun Bitti")) {
  await page.keyboard.press("Enter");
  await new Promise((r) => setTimeout(r, 600));
  const after = await page.evaluate(() => {
    const g = window.__game;
    return {
      phase: g.state.phase,
      score: g.state.score,
      len: g.state.snake.length,
      level: g.state.level,
    };
  });
  log("after restart:", JSON.stringify(after));
  await page.screenshot({ path: "shot-restart.png" });
}

log("ERRORS:", errors.length ? errors.slice(0, 10) : "none");
await browser.close();
server.close();
process.exit(0);
