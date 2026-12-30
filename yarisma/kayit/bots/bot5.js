// SUMI
(() => {
  const g = __sumiEngine;
  const A = {
    w: 32, h: 18, basla: "Enter", tekrar: "Space",
    oku: () => ({ evre: { menu: "bas", playing: "oyun", paused: "mola", gameover: "son", dying: "diger" }[g.phase], yilan: g.snake, yon: g.direction, kuyruk: g.inputQueue.length, yemler: [g.food], skor: g.score, seviye: g.realm + 1, hiz: g.stepMs }),
    duvar: () => false,
    ek: () => ({ kombo: g.combo }),
  };
  __yilanBot(A, { bas: 4.5, kayip: [46], mola: [100], son: 229 });
})();
