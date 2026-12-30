import { useEffect, useState } from "react";
import { FOOD_PROFILE } from "../game/engine";
import type { FoodKind } from "../game/types";

const KEY_ROWS: { keys: string[]; label: string }[] = [
  { keys: ["↑", "↓", "←", "→"], label: "Yön" },
  { keys: ["W", "A", "S", "D"], label: "Alternatif" },
  { keys: ["SPACE"], label: "Gerçek Kayması" },
  { keys: ["P"], label: "Duraklat" },
  { keys: ["R"], label: "Yeniden Başlat" },
  { keys: ["M"], label: "Ses" },
];

function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-[5px] border border-cyan-300/25 bg-cyan-300/[0.07] px-1.5 font-mono text-[11px] font-bold text-cyan-100 shadow-[0_2px_0_rgba(34,211,238,.18)]">
      {children}
    </kbd>
  );
}

export function TitleScreen({
  best,
  onStart,
}: {
  best: number;
  onStart: () => void;
}) {
  const [blink, setBlink] = useState(true);
  useEffect(() => {
    const id = window.setInterval(() => setBlink((b) => !b), 620);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#03040a]/78 p-4 backdrop-blur-[3px]">
      <div className="w-full max-w-3xl text-center">
        <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.55em] text-cyan-400/60">
          Neon Sektör
        </p>
        <h1 className="font-display text-[clamp(2.6rem,9vw,5.6rem)] font-black uppercase leading-[0.86] tracking-tight">
          <span
            className="bg-clip-text text-transparent"
            style={{
              backgroundImage:
                "linear-gradient(180deg,#e6feff 0%,#7df9ff 42%,#22d3ee 78%,#0e7490 100%)",
              filter: "drop-shadow(0 0 26px rgba(34,211,238,.55))",
            }}
          >
            Yılan
          </span>
          <span
            className="bg-clip-text text-transparent"
            style={{
              backgroundImage:
                "linear-gradient(180deg,#ffe9f6 0%,#ff8ad8 45%,#e879f9 80%,#7e22ce 100%)",
              filter: "drop-shadow(0 0 26px rgba(232,121,249,.45))",
            }}
          >
            Loop
          </span>
        </h1>

        <p className="mx-auto mt-4 max-w-lg text-[13px] leading-relaxed text-cyan-100/55 sm:text-sm">
          Neon bir kanalda avlanıyorsun. Kristalleri yut, gövdeni uzat, kendi
          kuyruğuna çarpma. Sektör ilerledikçe zemin daralır, duvarlar belirir
          ve bir geçit açılır.
        </p>

        <div className="mx-auto mt-6 grid max-w-xl grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(FOOD_PROFILE) as FoodKind[]).map((k) => {
            const p = FOOD_PROFILE[k];
            return (
              <div
                key={k}
                className="rounded-lg border px-3 py-2"
                style={{
                  borderColor: `hsl(${p.hue},90%,60%,.3)`,
                  background: `hsl(${p.hue},90%,55%,.07)`,
                }}
              >
                <div
                  className="font-display text-lg leading-none"
                  style={{ color: `hsl(${p.hue},100%,68%)` }}
                >
                  {p.glyph}
                </div>
                <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-100/70">
                  {p.label}
                </div>
                <div className="text-[10px] text-cyan-200/40">
                  +{p.points} puan
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={onStart}
          autoFocus
          className="group relative mt-7 inline-flex items-center gap-3 overflow-hidden rounded-xl border border-cyan-300/40 bg-cyan-300/[0.08] px-9 py-4 font-display text-lg font-bold uppercase tracking-[0.22em] text-cyan-50 transition hover:bg-cyan-300/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-cyan-200/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
          Oyna
          <span className="text-xs font-normal tracking-normal text-cyan-200/60">
            (Enter)
          </span>
        </button>

        {best > 0 && (
          <div className="mt-4 font-mono text-xs tracking-widest text-amber-300/70">
            REKOR · {best.toLocaleString("tr-TR")}
          </div>
        )}

        <div
          className={`mx-auto mt-8 transition-opacity duration-300 ${blink ? "opacity-100" : "opacity-25"}`}
        >
          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.4em] text-cyan-300/40">
            Kontroller
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {KEY_ROWS.map((row) => (
              <div key={row.label} className="flex items-center gap-1.5">
                {row.keys.map((k) => (
                  <Key key={k}>{k}</Key>
                ))}
                <span className="ml-1 text-[11px] text-cyan-100/45">
                  {row.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PauseScreen({
  onResume,
  onRestart,
}: {
  onResume: () => void;
  onRestart: () => void;
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#03040a]/72 backdrop-blur-[3px]">
      <div className="text-center">
        <h2 className="font-display text-5xl font-black uppercase tracking-[0.18em] text-cyan-200">
          Duraklatıldı
        </h2>
        <p className="mt-2 font-mono text-xs tracking-[0.3em] text-cyan-100/40">
          SİNYAL BEKLEMEDE
        </p>
        <div className="mt-7 flex items-center justify-center gap-3">
          <button
            onClick={onResume}
            className="rounded-lg border border-cyan-300/40 bg-cyan-300/10 px-7 py-3 font-display text-sm font-bold uppercase tracking-[0.2em] text-cyan-50 transition hover:bg-cyan-300/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Devam Et
          </button>
          <button
            onClick={onRestart}
            className="rounded-lg border border-fuchsia-300/30 bg-fuchsia-300/[0.06] px-7 py-3 font-display text-sm font-bold uppercase tracking-[0.2em] text-fuchsia-100/80 transition hover:bg-fuchsia-300/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-300"
          >
            Yeni Oyun
          </button>
        </div>
        <p className="mt-5 font-mono text-[11px] tracking-widest text-cyan-100/30">
          P · devam &nbsp;|&nbsp; R · yeniden
        </p>
      </div>
    </div>
  );
}

export function GameOverScreen({
  score,
  best,
  length,
  level,
  isNewBest,
  cause,
  onRestart,
}: {
  score: number;
  best: number;
  length: number;
  level: number;
  isNewBest: boolean;
  cause: string;
  onRestart: () => void;
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#05010a]/80 p-4 backdrop-blur-[3px]">
      <div className="w-full max-w-lg text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.5em] text-fuchsia-300/60">
          Sinyal Koptu
        </p>
        <h2 className="font-display text-[clamp(2.4rem,7vw,4rem)] font-black uppercase leading-none tracking-tight text-[#ff8ad8] [text-shadow:0_0_34px_rgba(255,138,216,.55)]">
          Oyun Bitti
        </h2>
        <p className="mt-2 text-sm text-cyan-100/50">{cause}</p>

        <div className="mt-6 grid grid-cols-3 gap-2">
          {[
            { l: "Skor", v: score.toLocaleString("tr-TR"), c: "#7df9ff" },
            { l: "Rekor", v: best.toLocaleString("tr-TR"), c: "#ffd166" },
            { l: "Uzunluk", v: String(length), c: "#c8a6ff" },
          ].map((s) => (
            <div
              key={s.l}
              className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3"
            >
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300/45">
                {s.l}
              </div>
              <div
                className="font-display text-2xl font-bold tabular-nums"
                style={{ color: s.c }}
              >
                {s.v}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 font-mono text-[11px] tracking-[0.25em] text-cyan-200/35">
          ULAŞILAN SEKTÖR · {level}
        </div>

        {isNewBest && (
          <div className="mx-auto mt-4 w-fit animate-pulse rounded-full border border-amber-300/40 bg-amber-300/10 px-5 py-2 font-display text-sm font-bold uppercase tracking-[0.25em] text-amber-200">
            ★ Yeni Rekor ★
          </div>
        )}

        <button
          onClick={onRestart}
          autoFocus
          className="group relative mt-7 inline-flex items-center gap-3 overflow-hidden rounded-xl border border-cyan-300/40 bg-cyan-300/[0.08] px-9 py-4 font-display text-lg font-bold uppercase tracking-[0.22em] text-cyan-50 transition hover:bg-cyan-300/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-cyan-200/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
          Tekrar Oyna
          <span className="text-xs font-normal tracking-normal text-cyan-200/60">
            (Enter / Space)
          </span>
        </button>
      </div>
    </div>
  );
}

export function CountdownOverlay({ value }: { value: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
      <div
        key={value}
        className="animate-[cdpop_.5s_ease-out] font-display text-[8rem] font-black text-cyan-100 [text-shadow:0_0_50px_rgba(103,232,249,.75)]"
      >
        {value > 0 ? value : "BAŞLA"}
      </div>
    </div>
  );
}
