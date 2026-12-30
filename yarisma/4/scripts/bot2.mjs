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
await new Promise((r) => server.listen(4179, r));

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

await page.goto("http://localhost:4179/", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 700));
const log = (...a) => console.log("•", ...a);

// Bot drives the game through the real key handler by dispatching on window
await page.evaluate(() => {
  const g = window.__game;
  const GW = 28,
    GH = 20;
  const DIRS = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  };
  const KEY = {
    up: "ArrowUp",
    down: "ArrowDown",
    left: "ArrowLeft",
    right: "ArrowRight",
  };
  const OPP = { up: "down", down: "up", left: "right", right: "left" };

  window.__botLog = { deaths: 0, maxScore: 0, maxLevel: 1, frames: 0 };
  window.__botTimer = setInterval(() => {
    const s = g.state;
    if (s.phase === "dead") {
      window.__botLog.deaths++;
      g.start();
      g.state.phase = "playing";
      return;
    }
    if (s.phase !== "playing") return;
    window.__botLog.frames++;

    const head = s.snake[0];
    const food = s.food;
    const isWall = (x, y) => {
      if (x < 0 || y < 0 || x >= GW || y >= GH) return true;
      return s.grid[x + y * GW] === 1;
    };
    const onSnake = (x, y) => {
      for (let i = 0; i < s.snake.length - 1; i++)
        if (s.snake[i].x === x && s.snake[i].y === y) return true;
      return false;
    };

    // BFS for a safe route to the food
    const key = (x, y) => x + "," + y;
    const q = [[head.x, head.y, ""]];
    const seen = new Set([key(head.x, head.y)]);
    let found = null;
    while (q.length && !found) {
      const [x, y, d] = q.shift();
      if (x === food.x && y === food.y) {
        found = d;
        break;
      }
      if (d.length > 14) continue;
      for (const k of ["right", "down", "left", "up"]) {
        const [dx, dy] = DIRS[k];
        const nx = x + dx,
          ny = y + dy;
        if (isWall(nx, ny) || onSnake(nx, ny)) continue;
        if (seen.has(key(nx, ny))) continue;
        seen.add(key(nx, ny));
        q.push([nx, ny, d + k]);
      }
    }

    const cur = s.queuedDirs.length
      ? s.queuedDirs[s.queuedDirs.length - 1]
      : s.dir;
    let best = found ? found[0] : null;
    if (best && (best === OPP[cur] || best === cur)) best = null;
    if (!best) {
      for (const k of ["right", "down", "left", "up"]) {
        const [dx, dy] = DIRS[k];
        const nx = head.x + dx,
          ny = head.y + dy;
        if (isWall(nx, ny) || onSnake(nx, ny)) continue;
        if (k === OPP[cur]) continue;
        best = k;
        break;
      }
    }
    if (best) {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: KEY[best],
          code:
            best === "up"
              ? "ArrowUp"
              : best === "down"
                ? "ArrowDown"
                : best === "left"
                  ? "ArrowLeft"
                  : "ArrowRight",
          bubbles: true,
          cancelable: true,
        }),
      );
    }
  }, 40);
});

await page.keyboard.press("Enter");
await new Promise((r) => setTimeout(r, 400));

let died = false;
for (let i = 0; i < 60; i++) {
  await new Promise((r) => setTimeout(r, 500));
  const st = await page.evaluate(() => {
    const g = window.__game;
    return {
      phase: g.state.phase,
      score: g.state.score,
      level: g.state.level,
      len: g.state.snake.length,
      eaten: g.state.eatenTotal,
      walls: g.state.grid.filter((v) => v === 1).length,
      gate: !!g.state.gate,
      bot: window.__botLog,
    };
  });
  if (i % 10 === 0) log(`t=${i * 0.5}s`, JSON.stringify(st));
  if (st.level >= 4) {
    log("REACHED LEVEL 4+", JSON.stringify(st));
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
    bot: window.__botLog,
  };
});
log("final:", JSON.stringify(final));

await page.screenshot({ path: "shot-bot.png" });
log("ERRORS:", errors.length ? errors.slice(0, 10) : "none");
await browser.close();
server.close();
process.exit(0);
