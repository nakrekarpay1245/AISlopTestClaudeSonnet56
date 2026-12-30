import { useEffect, useRef, useState } from "react";

interface Props {
  score: number;
  best: number;
  level: number;
  combo: number;
  multiplier: number;
  length: number;
  shiftCharge: number;
  shiftCooldown: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onRestart: () => void;
  onPause: () => void;
}

function Stat({
  label,
  value,
  accent,
  sub,
}: {
  label: string;
  value: string | number;
  accent?: string;
  sub?: string;
}) {
  return (
    <div className="group relative flex flex-col items-start gap-0.5 px-4 py-2">
      <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-300/50">
        {label}
      </span>
      <span
        className="font-display text-2xl font-bold leading-none tabular-nums"
        style={{ color: accent ?? "#d8fbff" }}
      >
        {value}
      </span>
      {sub && (
        <span className="text-[10px] font-medium tracking-wider text-cyan-200/40">
          {sub}
        </span>
      )}
    </div>
  );
}

export default function Hud({
  score,
  best,
  level,
  combo,
  multiplier,
  length,
  shiftCharge,
  shiftCooldown,
  muted,
  onToggleMute,
  onRestart,
  onPause,
}: Props) {
  const [flash, setFlash] = useState(false);
  const prevScore = useRef(score);

  useEffect(() => {
    if (score !== prevScore.current) {
      prevScore.current = score;
      setFlash(true);
      const id = window.setTimeout(() => setFlash(false), 220);
      return () => window.clearTimeout(id);
    }
  }, [score]);

  return (
    <header className="relative z-20 flex shrink-0 items-stretch gap-2 border-b border-cyan-400/15 bg-[#060913]/80 px-2 py-1.5 backdrop-blur-md sm:px-4">
      <div className="flex flex-1 items-stretch overflow-hidden rounded-lg border border-cyan-400/10 bg-cyan-400/[0.03]">
        <Stat label="Skor" value={score.toLocaleString("tr-TR")} />
        <div className="w-px bg-cyan-400/10" />
        <Stat label="Rekor" value={best.toLocaleString("tr-TR")} accent="#ffd166" />
        <div className="hidden w-px bg-cyan-400/10 md:block" />
        <div className="hidden md:block">
          <Stat label="Sektör" value={level} accent="#8ef7c9" sub="zemin genişliyor" />
        </div>
        <div className="hidden w-px bg-cyan-400/10 lg:block" />
        <div className="hidden lg:block">
          <Stat
            label="Uzunluk"
            value={length}
            accent="#c8a6ff"
            sub="hücre"
          />
        </div>
        <div className="hidden w-px bg-cyan-400/10 lg:block" />
        <div className="hidden lg:block">
          <Stat
            label="Kombo"
            value={combo > 0 ? `x${multiplier.toFixed(1)}` : "—"}
            accent={combo > 0 ? "#ff7ad9" : "#4b6478"}
            sub={combo > 0 ? `${combo} seri` : "seri yok"}
          />
        </div>
      </div>

      <div className="flex items-stretch gap-2">
        <div className="relative hidden min-w-[168px] flex-col justify-center rounded-lg border border-fuchsia-400/20 bg-fuchsia-400/[0.04] px-3 py-1.5 md:flex">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-fuchsia-200/60">
              Gerçek Kayması
            </span>
            <span className="text-[10px] font-bold tabular-nums text-fuchsia-200/80">
              {shiftCooldown ? "BEKLE" : "SPACE"}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-fuchsia-950/70">
            <div
              className="h-full rounded-full transition-[width] duration-150"
              style={{
                width: `${Math.round(shiftCharge * 100)}%`,
                background:
                  shiftCooldown
                    ? "linear-gradient(90deg,#7c3aed,#4c1d95)"
                    : "linear-gradient(90deg,#f0abfc,#e879f9,#fda4af)",
                boxShadow: shiftCooldown
                  ? "none"
                  : "0 0 10px rgba(232,121,249,.8)",
              }}
            />
          </div>
        </div>

        <button
          onClick={onPause}
          className="rounded-lg border border-cyan-400/20 bg-cyan-400/[0.04] px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70 transition hover:border-cyan-300/50 hover:bg-cyan-300/10 hover:text-cyan-100"
          title="Duraklat (P)"
        >
          Dur
        </button>
        <button
          onClick={onRestart}
          className="rounded-lg border border-cyan-400/20 bg-cyan-400/[0.04] px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70 transition hover:border-cyan-300/50 hover:bg-cyan-300/10 hover:text-cyan-100"
          title="Yeniden başlat (R)"
        >
          Yeni
        </button>
        <button
          onClick={onToggleMute}
          className="rounded-lg border border-cyan-400/20 bg-cyan-400/[0.04] px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70 transition hover:border-cyan-300/50 hover:bg-cyan-300/10 hover:text-cyan-100"
          title="Sesi aç/kapat (M)"
        >
          {muted ? "Ses Kap" : "Ses Aç"}
        </button>
      </div>

      {flash && (
        <span className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-cyan-300/60 shadow-[0_0_12px_2px_rgba(103,232,249,.5)]" />
      )}
    </header>
  );
}
