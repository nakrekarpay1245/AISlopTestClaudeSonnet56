// SIR: önce narla uzar, sonra gövdesiyle dikdörtgen halkalar kapatıp çinileri sırlar.
(() => {
  const g = __g, { YON, harita, yol, yuru, guvenli, sec } = __Y, W = 21, H = 14;
  let plan = [], yeniEvre = "", evreT = 0;
  const duvar = (x, y) => g.pillars.has(y * W + x) || g.scorps.some((s) => s.c.x === x && s.c.y === y);
  const ic = (yilan) => { // halkanın kazandıracağı yeni çini sayısı
    const b = new Uint8Array(W * H), g2 = new Uint8Array(W * H), q = [];
    for (const c of yilan) b[c.y * W + c.x] = 1; for (const p of g.pillars) b[p] = 1;
    const it = (x, y) => { const k = y * W + x; if (x >= 0 && y >= 0 && x < W && y < H && !b[k] && !g2[k]) { g2[k] = 1; q.push(k); } };
    for (let x = 0; x < W; x++) { it(x, 0); it(x, H - 1); } for (let y = 0; y < H; y++) { it(0, y); it(W - 1, y); }
    while (q.length) { const k = q.pop(), x = k % W, y = (k / W) | 0; it(x + 1, y); it(x - 1, y); it(x, y + 1); it(x, y - 1); }
    const yeni = new Set(); let n = 0;
    for (let k = 0; k < W * H; k++) if (!g2[k] && !b[k]) { n++; const x = k % W, y = (k / W) | 0; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const X = x + a, Y = y + c; if (X >= 0 && Y >= 0 && X < W && Y < H && (b[Y * W + X] || !g2[Y * W + X]) && !g.glazed[Y * W + X] && !g.pillars.has(Y * W + X)) yeni.add(Y * W + X); } }
    return { n, yeni: yeni.size };
  };
  const cevre = (x0, y0, w, h) => { const r = []; for (let x = 0; x < w; x++) r.push([x0 + x, y0]); for (let y = 1; y < h; y++) r.push([x0 + w - 1, y0 + y]); for (let x = w - 2; x >= 0; x--) r.push([x0 + x, y0 + h - 1]); for (let y = h - 2; y > 0; y--) r.push([x0, y0 + y]); return r; };
  const halka = (A, s) => {
    const len = s.yilan.length, b = s.yilan[0], m = harita(A, s), aday = [];
    for (let w = 3; w <= 11; w++) for (let h = 3; h <= 10; h++) {
      const P = 2 * (w + h) - 4; if (P > len + 1 || P < Math.min(len * 0.55, 22)) continue;
      for (let x0 = 0; x0 + w <= W; x0++) for (let y0 = 0; y0 + h <= H; y0++) {
        let kaz = 0, kotu = false;
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const k = y * W + x, ken = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1; if (!g.glazed[k] && !g.pillars.has(k)) kaz++; if (ken && duvar(x, y)) kotu = true; if (!ken && g.scorps.some((q) => q.c.x === x && q.c.y === y)) kaz += 6; }
        if (kotu || kaz < 5) continue;
        cevre(x0, y0, w, h).forEach(([x, y], i) => { const u = Math.abs(x - b.x) + Math.abs(y - b.y); aday.push([kaz / (u + P + 2), x0, y0, w, h, i]); });
      }
    }
    aday.sort((p, q) => q[0] - p[0]);
    let en = null, den = 0;
    for (const [, x0, y0, w, h, i] of aday) {
      if (den++ > 90) break;
      const c = cevre(x0, y0, w, h), n = c.length, r0 = c[i][0] === b.x && c[i][1] === b.y ? [] : yol(A, m, b, s.yon, c[i][1] * W + c[i][0]);
      if (!r0) continue;
      for (const yn of [1, -1]) {
        let y = yuru(A, s.yilan, r0, s.buyume), bu = Math.max(0, s.buyume - r0.length), r = r0.slice(), ok = true, sd = r0.at(-1) ?? s.yon;
        for (let k = 1; k < n && ok; k++) {
          const q = c[(i + yn * k + n * 2) % n], v = { x: q[0] - y[0].x, y: q[1] - y[0].y };
          if ((v.x === -sd.x && v.y === -sd.y) || duvar(q[0], q[1]) || y.slice(0, bu > 0 ? undefined : -1).some((o) => o.x === q[0] && o.y === q[1])) { ok = false; break; }
          y = yuru(A, y, [v], bu); bu = Math.max(0, bu - 1); r.push(v); sd = v;
          if (k > n / 2) { const z = ic(y); if (z.n) { const p = z.yeni / (r.length + 3); if (z.yeni >= 5 && (!en || p > en.p) && guvenli(A, s, r, 0)) en = { p, r }; break; } }
        }
      }
    }
    return en?.r;
  };
  const A = {
    w: W, h: H, basla: "Enter", tekrar: "Space", artis: 3, duvar,
    ceza: () => (k) => { const x = k % W, y = (k / W) | 0; let c = 0; for (const s of g.scorps) { const d = Math.abs(s.c.x - x) + Math.abs(s.c.y - y); if (d < 2) c += 6; else if (d < 3) c += 2; } return c; },
    oku: () => ({ evre: { title: "bas", play: "oyun", paused: "mola", over: "son" }[g.phase] ?? "diger", yilan: g.snake, yon: g.dir, kuyruk: g.queue.length, buyume: g.grow, yemler: [...g.nars, ...(g.gold ? [{ ...g.gold.c, oncelik: 8, sure: g.gold.ttl / (g.cfg?.tick ?? 0.14) }] : [])], skor: g.score, seviye: g.level + 1, hiz: Math.round((g.cfg?.tick ?? 0) * 1000), neden: g.deathReason }),
    ek: () => ({ cini: `${g.count}/${g.need}`, halka: g.loopsMade, durum: g.phase }),
    once(t) {
      if (g.phase !== yeniEvre) { yeniEvre = g.phase; evreT = t; plan = []; }
      const u = t - evreT;
      if (g.phase === "ready" && u > 1.3) { __I.tap("ArrowRight"); return true; }
      if (g.phase === "clear" && u > 3.6) { __I.tap("Space"); return true; }
      if (g.phase === "victory" && u > 5) { __I.tap("Space"); return true; }
    },
    sec(s) {
      if (plan.length) { const v = plan[0], b = s.yilan[0], m = harita(A, s), k = (b.y + v.y) * W + b.x + v.x; if (m[k] <= 1) return plan; plan = []; }
      const hedef = [15, 18, 20, 22, 24][Math.min(4, g.level)];
      if (s.yilan.length + s.buyume >= hedef) { const r = halka(A, s); if (r) { plan = r; return plan; } }
      return sec(A, s, A.ceza());
    },
    sonra(s, r) { if (plan.length) plan = plan.slice(1); let n = 0; if (r) while (n < r.length && r[n].x === r[0].x && r[n].y === r[0].y) n++; __I.set("Space", n >= 7); },
  };
  __yilanBot(A, { bas: 7, kayip: [52], mola: [], son: 198, bekle: 4.5 });
})();
