// KINTSUGI: uzun düz yollarda Boşluk ile hızlanır.
(() => {
  const g = () => __g.current, { Y } = __Y;
  const A = {
    w: 26, h: 18, basla: "Enter", tekrar: "Space",
    oku: () => { const s = g(); return { evre: { TITLE: "bas", PLAYING: "oyun", PAUSED: "mola", GAMEOVER: "son" }[s.phase], yilan: s.snake, yon: Y[s.dir], kuyruk: s.dirQueue.length, buyume: s.pendingGrowth, yemler: [s.persimmon, ...(s.lotus ? [{ ...s.lotus, oncelik: 8, sure: (s.lotus.expiresAt - s.elapsedMs) / s.currentTickMs }] : [])], skor: s.score, seviye: s.stageIndex + 1, hiz: s.currentTickMs, neden: JSON.stringify(s.deathImpactPos) }; },
    duvar: (x, y) => g().monoliths.some((m) => m.x === x && m.y === y),
    ek: () => ({ sutun: g().monoliths.length, kombo: g().combo }),
    sonra: (s, r) => { let n = 0; if (r) while (n < r.length && r[n].x === r[0].x && r[n].y === r[0].y) n++; __I.set("ShiftLeft", n >= 7); },
  };
  __yilanBot(A, { bas: 4.5, kayip: [48], mola: [95], son: 229, bekle: 4.5 });
})();
