// Yıldız Yılanı: kuyrukluyıldız süreli ve değerli.
(() => {
  const g = __g;
  const A = {
    w: 34, h: 19, basla: "Enter", tekrar: "Space", artis: 2,
    oku: () => ({ evre: { title: "bas", playing: "oyun", paused: "mola", gameover: "son", dying: "diger" }[g.phase], yilan: g.cells, yon: g.dir, kuyruk: g.queue.length, buyume: g.grow, yemler: [...(g.food ? [g.food] : []), ...(g.comet ? [{ ...g.comet.pos, oncelik: 14, sure: g.comet.ttl / g.tickInterval }] : [])], skor: g.score, seviye: g.level, hiz: g.tickInterval * 1000, neden: g.deathReason }),
    duvar: (x, y) => g.voids.some((v) => v.pos.x === x && v.pos.y === y),
    ek: () => ({ delik: g.voids.length, kombo: g.combo, kuyruklu: g.cometsEaten }),
  };
  __yilanBot(A, { bas: 5, kayip: [48], mola: [100], son: 229 });
})();
