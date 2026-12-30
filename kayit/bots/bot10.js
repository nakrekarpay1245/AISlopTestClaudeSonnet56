// YANKI: ilk koşu Klasik, sonuncusu Sonsuz (kenarlardan geçiş).
(() => {
  const g = __g, { Y } = __Y;
  const A = {
    w: 28, h: 20, basla: "Enter", tekrar: "Enter",
    oku: () => { const s = g.state; return { evre: { ready: "bas", playing: "oyun", paused: "mola", over: "son", won: "son", countdown: "diger" }[s.phase], yilan: s.snake, yon: Y[s.direction], kuyruk: g.queue.length, yemler: [s.food], skor: s.score, seviye: s.level, hiz: s.tickDuration, neden: s.deathReason }; },
    get sar() { return g.state.mode === "endless"; },
    duvar: () => false, ek: () => ({ mod: g.state.mode }),
    once: (t, s) => { if (s.evre === "son" && t > 150 && g.state.mode === "classic" && (A.b ??= t) && t - A.b > 2.6) __I.click("button", "Sonsuz"); },
  };
  __yilanBot(A, { bas: 4.5, kayip: [46, 160], mola: [90], son: 229 });
})();
