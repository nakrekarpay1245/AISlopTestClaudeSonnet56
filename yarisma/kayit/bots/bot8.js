// AY SARMALI
(() => {
  const g = __g;
  const A = {
    w: 26, h: 14, basla: "Enter", tekrar: "Space",
    oku: () => { const s = g.state; return { evre: { title: "bas", playing: "oyun", paused: "mola", gameover: "son", dying: "diger" }[g.phase], yilan: s.cells, yon: s.dir, kuyruk: s.queue.length, yemler: [s.food, ...(s.bonus ? [{ x: s.bonus.x, y: s.bonus.y, oncelik: 12, sure: s.bonus.ttl / s.stepMs }] : [])], skor: s.score, seviye: g.themeCur + 1, hiz: s.stepMs }; },
    duvar: () => false,
    ek: () => ({ zincir: g.state.chain, yildiz: g.state.eaten }),
  };
  __yilanBot(A, { bas: 5.5, kayip: [50], mola: [105], son: 229 });
})();
