import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox","--disable-dev-shm-usage"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on("pageerror", e => console.log("PAGEERR", e.message));
await p.goto("http://127.0.0.1:5173/", { waitUntil: "load" });
await p.waitForTimeout(1500);
await p.keyboard.press("Space");
await p.waitForTimeout(600);
const info = await p.evaluate(() => {
  const g = window.__ay;
  const s = g.state;
  const c = s.cells[0];
  const CELL=62, FX=(1920-26*62)/2, FY=(1080-14*62)/2;
  const px = FX + (c.x+0.5)*CELL, py = FY + (c.y+0.5)*CELL;
  const cv = document.querySelector("canvas");
  const ctx = cv.getContext("2d");
  // sample a 5x5 grid around head
  const samples = [];
  for (let dy=-30; dy<=30; dy+=15) for (let dx=-30; dx<=30; dx+=15) {
    const d = ctx.getImageData(Math.round(px+dx), Math.round(py+dy), 1, 1).data;
    samples.push([dx,dy,d[0],d[1],d[2],d[3]]);
  }
  return { cell: c, px, py, len: s.cells.length, alive: s.alive, phase: g.phase, samples: samples.slice(0,9),
           canvasSize: [cv.width, cv.height], hasFocus: document.hasFocus() };
});
console.log(JSON.stringify(info, null, 1));
await p.screenshot({ path: "shots/dbg-crop.png", clip: { x: 600, y: 250, width: 720, height: 560 } });
await b.close();
