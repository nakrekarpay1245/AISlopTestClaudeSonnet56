import { STARS_PER_LEVEL, toRoman } from '@/game/config';
import type { DeathReason, Phase } from '@/game/engine';

export interface HudSnapshot {
  phase: Phase;
  score: number;
  best: number;
  level: number;
  levelName: string;
  combo: number;
  comboRatio: number;
  eaten: number;
  elapsed: number;
  reason: DeathReason | null;
  newRecord: boolean;
  starsToNext: number;
  muted: boolean;
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9.2h3.4L12.6 5v14L7.4 14.8H4z" fill="currentColor" stroke="none" />
      {muted ? (
        <>
          <path d="M16.4 9.4l4.6 5.2" />
          <path d="M21 9.4l-4.6 5.2" />
        </>
      ) : (
        <>
          <path d="M15.8 8.7a4.7 4.7 0 010 6.6" />
          <path d="M18.6 6.2a8.4 8.4 0 010 11.6" />
        </>
      )}
    </svg>
  );
}

export function Hud({
  snap,
  accent,
  onToggleMute,
}: {
  snap: HudSnapshot;
  accent: string;
  onToggleMute: () => void;
}) {
  if (snap.phase === 'title') return null;
  const done = STARS_PER_LEVEL - snap.starsToNext;
  const comboOn = snap.combo > 1;

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-[3vw] pt-[2.1vh]">
        {/* constellation / level */}
        <div className="yl-fade">
          <div className="text-[clamp(8px,0.58vw,11px)] font-semibold uppercase tracking-[0.42em] text-white/40">
            Burç {toRoman(snap.level)}
          </div>
          <div
            className="font-display text-[clamp(16px,1.5vw,28px)] font-bold leading-tight tracking-[0.18em]"
            style={{ color: accent, textShadow: `0 0 30px ${accent}66` }}
          >
            {snap.levelName}
          </div>
          <div className="mt-[7px] flex items-center gap-[5px]">
            {Array.from({ length: STARS_PER_LEVEL }).map((_, i) => (
              <span
                key={i}
                className="block h-[3px] w-[14px] rounded-full transition-colors duration-300"
                style={{ background: i < done ? accent : 'rgba(255,255,255,0.15)' }}
              />
            ))}
            <span className="ml-1.5 text-[clamp(7px,0.52vw,10px)] uppercase tracking-[0.28em] text-white/30">
              yıldız
            </span>
          </div>
        </div>

        {/* score + chain multiplier */}
        <div className="absolute left-1/2 top-[1.4vh] -translate-x-1/2 text-center">
          <div className="text-[clamp(8px,0.58vw,11px)] font-semibold uppercase tracking-[0.55em] text-white/40">
            Puan
          </div>
          <div
            className="font-display text-[clamp(28px,2.9vw,54px)] font-bold leading-[1.04] tabular-nums text-white"
            style={{ textShadow: `0 0 34px ${accent}55, 0 2px 18px rgba(0,0,0,0.65)` }}
          >
            {snap.score}
          </div>
          <div
            className={`mt-1 flex flex-col items-center transition-opacity duration-200 ${
              comboOn ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              className="font-display text-[clamp(12px,1.02vw,19px)] font-bold leading-none tracking-[0.08em]"
              style={{ color: accent }}
            >
              ×{snap.combo}
              <span className="ml-2 text-[0.62em] tracking-[0.3em] text-white/40">ZİNCİR</span>
            </div>
            <div className="mt-1.5 h-[3px] w-[86px] overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-[width] duration-100 ease-linear"
                style={{ width: `${Math.round(snap.comboRatio * 100)}%`, background: accent }}
              />
            </div>
          </div>
        </div>

        {/* best + sound */}
        <div className="flex flex-col items-end">
          <div className="text-[clamp(8px,0.58vw,11px)] font-semibold uppercase tracking-[0.42em] text-white/40">
            En iyi
          </div>
          <div className="font-display text-[clamp(15px,1.25vw,24px)] font-bold tabular-nums text-white/80">
            {snap.best}
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={snap.muted ? 'Sesi aç' : 'Sesi kapat'}
            className="pointer-events-auto mt-2 flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[clamp(7px,0.55vw,10px)] font-semibold uppercase tracking-[0.3em] text-white/55 transition hover:border-white/25 hover:text-white/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <SpeakerIcon muted={snap.muted} />
            <span>{snap.muted ? 'Sessiz' : 'Ses'}</span>
          </button>
        </div>
      </div>

      {snap.phase === 'playing' && snap.elapsed < 4.6 && (
        <div
          className="yl-fade pointer-events-none absolute inset-x-0 bottom-[6.2vh] z-20 flex justify-center"
          style={{ opacity: Math.max(0, Math.min(1, (4.6 - snap.elapsed) / 1.2)) }}
        >
          <div className="rounded-full border border-white/10 bg-[#050818]/70 px-5 py-2 text-[clamp(9px,0.72vw,13px)] font-medium tracking-wide text-white/70 backdrop-blur-md">
            <span style={{ color: accent }}>✦</span> Yıldızları topla, uza · Kuyruklu yıldızı kaçırma · Boşluklara dokunma
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-[1.7vh] z-20 text-center text-[clamp(8px,0.58vw,11px)] font-medium uppercase tracking-[0.36em] text-white/35">
        Yön: <span className="text-white/60">← ↑ ↓ →</span> veya{' '}
        <span className="text-white/60">W A S D</span> · Duraklat{' '}
        <span className="text-white/60">ESC</span> · Ses <span className="text-white/60">M</span>
      </div>
    </>
  );
}
