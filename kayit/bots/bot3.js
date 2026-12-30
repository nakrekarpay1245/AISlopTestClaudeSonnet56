// PELAGIC: tek hamlelik kuyruğu var, her hücrede bir tuş.
(() => {
  const { Y } = __Y, g = () => __g.gameRef.current;
  const A = {
    w: 36, h: 22, basla: "Enter", tekrar: "Enter",
    oku: () => { const s = g(); return { evre: { ready: "bas", playing: "oyun", paused: "mola", over: "son" }[__g.statusRef.current], yilan: s.snake, yon: Y[s.direction], kuyruk: s.queuedDirection ? 1 : 0, yemler: [s.food], skor: s.score, seviye: 1, hiz: Math.max(86, 146 - s.score * 1.8) }; },
    duvar: () => false,
  };
  __yilanBot(A, { bas: 4.5, kayip: [42], son: 169.5 });
})();
