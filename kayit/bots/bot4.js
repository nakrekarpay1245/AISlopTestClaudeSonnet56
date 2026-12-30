// Yılan Loop: yem duvarın içinde ya da çıkışsız bir girintide kalırsa Reality Shift (Boşluk) ile duvardan geçer.
(() => {
  const G = __game, { Y, YON, yol, harita, sec, alan } = __Y, W = 28, H = 20;
  let plan = [], kapi = 0, kosuSv = 0;
  const A = {
    w: W, h: H, basla: "Enter", tekrar: "Space", kuyrukSert: true,
    oku: () => { const s = G.state; return { evre: { title: "bas", playing: "oyun", paused: "mola", dead: "son" }[s.phase], yilan: s.snake, yon: Y[s.dir], kuyruk: s.queuedDirs.length, yemler: [s.food], skor: s.score, seviye: s.level, hiz: s.speedMs, neden: JSON.stringify(s.crashAt) }; },
    duvar: (x, y) => G.isWall(x, y) || (!A.kapiya && !!G.state.gate && G.state.gate.x === x && G.state.gate.y === y),
    ek: () => { const s = G.state; return { sarj: +s.shiftCharge.toFixed(2), kombo: s.combo, tur: s.food.kind, yemYeri: [s.food.x, s.food.y, G.isWall(s.food.x, s.food.y)], gecis: A.gecis, kapi }; },
    gecis: 0,
    sec(s) {
      const S = G.state;
      if (S.level < kosuSv) kapi = 0; kosuSv = S.level;
      if (plan.length) return plan;
      const m = harita(A, s), b = s.yilan[0], r = sec(A, s), f = S.food, son = r && r.reduce((p, v) => ({ x: p.x + v.x, y: p.y + v.y }), b);
      if (son && son.x === f.x && son.y === f.y) return r;
      if (S.shiftCharge >= 1 && !S.shiftCooldown) {
        // 6 adım duvar serbest: yemi alıp açık bir hücreye çıkan en kısa sıra
        const q = [{ x: b.x, y: b.y, d: s.yon, a: 0, y1: 0, r: [] }], g = new Set();
        for (let i = 0; i < q.length; i++) {
          const o = q[i];
          if (o.y1 && !G.isWall(o.x, o.y) && alan(A, m, o.y * W + o.x) > 60) { plan = o.r; A.gecis++; __I.tap("Space"); return plan; }
          if (o.a >= 6) continue;
          for (const v of YON) {
            if (v.x === -o.d.x && v.y === -o.d.y) continue;
            const x = o.x + v.x, y = o.y + v.y, k = y * W + x, a = o.a + 1;
            if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1 || (m[k] < 1e9 && m[k] > a) || (S.gate && S.gate.x === x && S.gate.y === y)) continue;
            const y1 = o.y1 || (x === f.x && y === f.y) ? 1 : 0, key = `${k},${y1},${a}`;
            if (g.has(key)) continue; g.add(key);
            q.push({ x, y, d: v, a, y1, r: [...o.r, v] });
          }
        }
        // henüz uzakta: yemin yanındaki açık hücreye yaklaş
        let en = null;
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const u = Math.abs(x - f.x) + Math.abs(y - f.y); if (u && u < 4 && !A.duvar(x, y) && m[y * W + x] < 2) { const p = yol(A, m, b, s.yon, y * W + x); if (p && p.length && (!en || p.length < en.length) && __Y.guvenli(A, s, p, 0)) en = p; } }
        if (en) return en;
      }
      return r;
    },
    sonra: () => { if (plan.length) plan = plan.slice(1); },
    once: (t, s) => { // geçit ilk çıktığında bir kez kullan
      const S = G.state; if (s.evre !== "oyun") { plan = []; return; }
      A.kapiya = false;
      if (S.gate && kapi < 2 && !plan.length && s.yilan.length > 12) {
        A.kapiya = true; const m = harita(A, s), r = yol(A, m, s.yilan[0], s.yon, S.gate.y * W + S.gate.x); A.kapiya = false;
        if (r && r.length <= 5) { kapi++; plan = r; }
      }
    },
  };
  __yilanBot(A, { bas: 4.5, kayip: [46], mola: [95], son: 229 });
})();
