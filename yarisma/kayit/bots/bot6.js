// Kuyrukyıldızı: süpernova süreli olduğu için ona yetişmeye çalışır.
(() => {
  const g = __g, { Y } = __Y;
  const A = {
    w: 21, h: 21, basla: "Enter", tekrar: "Space",
    oku: () => ({ evre: { menu: "bas", playing: "oyun", paused: "mola", dead: "son" }[g.state], yilan: g.segments, yon: Y[g.dir], kuyruk: g.dirQueue.length, yemler: [g.food], skor: g.score, seviye: g.stage + 1, hiz: g.tickMs }),
    duvar: () => false,
    ek: () => ({ kombo: g.combo, tur: g.food.kind }),
  };
  __yilanBot(A, { bas: 5, kayip: [48], mola: [100], son: 229 });
})();
