// ABİS: önce sefer modu (zafere kadar), sonra kısa bir Sonsuz koşusu. Işınlardan, mermilerden ve avcılardan kaçar; çekirdek açılınca yaklaşıp yankı gönderir.
(() => {
  const g = __g, { Y, YON, sec } = __Y, W = 40, H = 24, h2 = Math.hypot;
  let yuk = 0;
  const duvar = (x, y) => g.obstacleSet.has(`${x},${y}`) || (!!g.boss && h2(x + 0.5 - g.boss.x, y + 0.5 - g.boss.y) < 2.6);
  const ceza = () => {
    const mi = g.moveInterval, b = g.boss, mer = g.projectiles.map((p) => ({ ...p }));
    for (const e of g.enemies) if (e.kind === "turret" && e.state === "aim") { const h = g.snake[0], l = h2(h.x - e.x, h.y - e.y) || 1; mer.push({ x: e.x + 0.5, y: e.y + 0.5, vx: ((e.targetX - e.x) / l) * 7.5, vy: ((e.targetY - e.y) / l) * 7.5, size: 0.3, gec: e.timer }); }
    return (k, a) => {
      const x = k % W, y = (k / W) | 0, t0 = (a - 1) * mi - g.accumulator + mi, t1 = t0 + mi; let c = 0;
      if (x < 1 || y < 1 || x > W - 2 || y > H - 2) c += 1.5;
      if (b && b.hp > 0) {
        const serit = b.axis === "cross" ? y === b.lane || x === b.lane2 : b.axis === "row" ? y === b.lane : x === b.lane;
        if (serit && b.phase === "lineTell" && t1 > b.timer - 0.06 && t0 < b.timer + 0.66) c += 900;
        if (serit && b.phase === "lineFire" && t0 < b.timer + 0.05) c += 900;
        if (serit && b.phase === "lineTell") c += 2;
      }
      if (a < 22) for (const p of mer) for (const t of [t0, (t0 + t1) / 2, t1]) { const u = t - (p.gec ?? 0); if (u < 0) continue; const d = h2(p.x + p.vx * u - x - 0.5, p.y + p.vy * u - y - 0.5); if (d < 1.1) c += 400; else if (d < 1.8) c += 12; }
      for (const e of g.enemies) {
        const d = Math.abs(x - e.x) + Math.abs(y - e.y);
        if (e.kind === "hunter") { const yak = d - (t1 / 0.3) * 0.8; if (yak < 1.2 && a < 12) c += 60; else if (yak < 3 && a < 12) c += 6; if (e.trail.some((q) => q.x === x && q.y === y)) c += 300; if (!d) c += 900; }
        else if (e.kind === "mine") { if (!d) c += 900; const kol = (x === e.x && Math.abs(y - e.y) <= 2) || (y === e.y && Math.abs(x - e.x) <= 2); if (kol) c += e.state === "armed" ? (t1 > e.timer - 0.1 && t0 < e.timer + 0.6 ? 500 : 3) : e.state === "blast" ? 700 : 8; }
        else if (!d) c += 900;
      }
      return c;
    };
  };
  const A = {
    w: W, h: H, basla: "Enter", tekrar: "Space", artis: 2, duvar,
    ceza: () => ceza(),
    anahtar: (s) => `${s.yilan[0].x},${s.yilan[0].y},${s.yilan.length},${Math.floor(g.elapsed / 0.05)}`,
    oku: () => ({ evre: { menu: "bas", playing: "oyun", paused: "mola", gameover: "son", victory: "son" }[g.status] ?? "diger", yilan: g.snake, yon: Y[g.direction], kuyruk: g.directionQueue.length, buyume: g.growPending, yemler: [{ x: g.food.x, y: g.food.y, sure: g.food.kind === "surge" ? g.food.ttl / g.moveInterval : 0 }], skor: g.score, seviye: g.runDepth + 1, hiz: g.moveInterval * 1000, neden: g.status === "victory" ? "ZAFER" : g.deathCause }),
    ek: () => ({ enerji: g.energy, can: g.boss?.hp, faz: g.boss?.phase, dusman: g.enemies.length, yemSayi: g.stageFood, durum: g.status }),
    once(t, s) {
      if (g.status === "victory" && t - (A.zafer ??= t) > 6) { __I.tap("Escape"); return true; } // zaferden sonra menüden Sonsuz modu göster
      if (g.status === "menu" && A.zafer && !A.sonsuz && t - A.zafer > 8) { A.sonsuz = true; __I.tap("ArrowRight"); }
      if (g.status === "menu" && A.zafer && t - A.zafer < 10) return true;
      if (g.status === "upgrade") {
        if (!yuk) yuk = t;
        if (t - yuk > 2.6) { const sira = ["membrane", "resonance", "battery", "afterglow", "predator", "harvest", "metabolism", "swift"]; const i = g.upgradeOptions.map((u, i) => [sira.indexOf(u.id), i]).sort((a, b) => a[0] - b[0])[0][1]; __I.tap(`Digit${i + 1}`); yuk = 0; }
        return true;
      }
      if (g.status !== "playing" || g.energy < 1 || g.pulseCooldown > 0) return;
      const h = g.snake[0], r = 4.3 * (1 + (g.upgradeStacks.resonance ?? 0) * 0.22), b = g.boss;
      const uz = (e) => h2(e.x - h.x, e.y - h.y);
      if (b && b.phase === "vulnerable" && h2(b.x - h.x - 0.5, b.y - h.y - 0.5) < r + 1.6) return void __I.tap("Space");
      const govde = (e) => Math.min(...g.snake.map((q) => Math.abs(q.x - e.x) + Math.abs(q.y - e.y)));
      const vur = (e) => e.spawn <= 0 && uz(e) < r - 0.2 && (e.kind !== "mine" || uz(e) < 3);
      if (g.enemies.some((e) => vur(e) && e.kind === "hunter" && govde(e) < 4)) return void __I.tap("Space");
      if (g.energy >= 2 && (g.enemies.some(vur) || g.projectiles.some((p) => h2(p.x - h.x - 0.5, p.y - h.y - 0.5) < 1.9))) __I.tap("Space");
    },
    sec(s) {
      const b = g.boss, c = ceza();
      if (b && b.phase === "vulnerable" && g.energy > 0) { // çekirdeğe yaklaş
        const h = s.yilan[0]; let en = null;
        for (const [dx, dy] of [[5, 0], [-5, 0], [0, 5], [0, -5], [4, 3], [-4, 3], [4, -3], [-4, -3]]) { const x = Math.round(b.x - 0.5 + dx), y = Math.round(b.y - 0.5 + dy); const u = Math.abs(x - h.x) + Math.abs(y - h.y); if (!duvar(x, y) && !s.yilan.some((q) => q.x === x && q.y === y) && (!en || u < en.u) && u) en = { u, x, y }; }
        if (en) return sec(A, { ...s, yemler: [{ x: en.x, y: en.y }] }, c);
      }
      // Avcı gövdeye yaklaşıyorsa önce ona yönel (gövdeye değmesi de öldürüyor)
      const h = s.yilan[0], av = g.enemies.filter((e) => e.kind === "hunter").map((e) => ({ e, u: Math.min(...s.yilan.map((q) => Math.abs(q.x - e.x) + Math.abs(q.y - e.y))) })).sort((a, b) => a.u - b.u)[0];
      if (av && g.energy > 0 && av.u < 9 && h2(av.e.x - h.x, av.e.y - h.y) > 3.6) {
        const m = __Y.harita(A, s), ya = []; for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2]]) { const x = av.e.x + dx, y = av.e.y + dy; if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && !duvar(x, y)) { const r = __Y.yol(A, m, h, s.yon, y * W + x, c); if (r?.length) ya.push(r); } }
        ya.sort((a, b) => a.length - b.length); if (ya[0] && __Y.guvenli(A, s, ya[0], 2)) return ya[0];
      }
      return sec(A, s, c);
    },
  };
  __yilanBot(A, { bas: 5, kayip: [44], mola: [], son: 258, bekle: 7 });
})();
