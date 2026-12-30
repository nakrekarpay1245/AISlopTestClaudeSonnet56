import React from 'react';
import { GameMode } from '../types/game';

interface TitleOverlayProps {
  mode: GameMode;
  bestScore: number;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  mode,
  bestScore,
  onSelectMode,
  onStart,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#07090c]/62 px-4 backdrop-blur-[5px]">
      <div className="relative w-full max-w-xl rounded-2xl border border-[#d4af37]/35 bg-gradient-to-b from-[#171b22]/95 to-[#0f1217]/95 p-8 text-center shadow-[0_30px_80px_rgba(0,0,0,0.8)] md:p-10">
        {/* Corner golden accents */}
        <div className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l-2 border-t-2 border-[#e5be53]/65" />
        <div className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r-2 border-t-2 border-[#e5be53]/65" />
        <div className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b-2 border-l-2 border-[#e5be53]/65" />
        <div className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b-2 border-r-2 border-[#e5be53]/65" />

        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#d4af37]/30 bg-[#e5be53]/10 px-3.5 py-1 text-[11px] font-semibold tracking-[0.22em] text-[#f2cf6c]">
          THE GILDED SERPENT
        </div>

        <h1 className="font-display mt-2 bg-gradient-to-b from-[#fff9eb] via-[#f4e4bc] to-[#cfa342] bg-clip-text text-5xl font-extrabold tracking-[0.22em] text-transparent drop-shadow-[0_4px_24px_rgba(212,175,55,0.28)] md:text-6xl">
          KINTSUGI
        </h1>

        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#b9b2a4]">
          Feast across the lacquer board to weave molten gold through every crack. Grow longer,
          keep your flow alive, and never shatter.
        </p>

        {/* Mode Selector */}
        <div className="mx-auto mt-6 inline-grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#0b0e12]/90 p-1.5">
          <button
            type="button"
            onClick={() => onSelectMode('KILN')}
            className={`cursor-pointer rounded-lg px-5 py-2 text-left transition ${
              mode === 'KILN'
                ? 'bg-gradient-to-b from-[#e5be53]/25 to-[#b8892a]/15 text-[#fff3cf] ring-1 ring-[#e5be53]/60'
                : 'text-[#8e887d] hover:text-[#dfd8c8]'
            }`}
          >
            <div className="text-xs font-bold tracking-[0.16em]">KILN RUN</div>
            <div className="mt-0.5 text-[11px] opacity-80">Stages · Lotuses · Monoliths</div>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('CLASSIC')}
            className={`cursor-pointer rounded-lg px-5 py-2 text-left transition ${
              mode === 'CLASSIC'
                ? 'bg-gradient-to-b from-[#e5be53]/25 to-[#b8892a]/15 text-[#fff3cf] ring-1 ring-[#e5be53]/60'
                : 'text-[#8e887d] hover:text-[#dfd8c8]'
            }`}
          >
            <div className="text-xs font-bold tracking-[0.16em]">PURE CLASSIC</div>
            <div className="mt-0.5 text-[11px] opacity-80">Open Board · Pure Pace</div>
          </button>
        </div>

        {/* 3 Crisp Rules at a Glance */}
        <div className="mt-6 grid grid-cols-3 gap-3 text-left">
          <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3">
            <div className="text-[11px] font-bold tracking-[0.12em] text-[#ff8b6b]">STEER</div>
            <p className="mt-1 text-xs leading-snug text-[#bfb8aa]">
              <strong className="text-[#f3ede2]">WASD</strong> or{' '}
              <strong className="text-[#f3ede2]">Arrows</strong> to glide &amp; eat persimmons.
            </p>
          </div>
          <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3">
            <div className="text-[11px] font-bold tracking-[0.12em] text-[#f6d365]">FLOW ×5</div>
            <p className="mt-1 text-xs leading-snug text-[#bfb8aa]">
              Eat briskly to stack combos. Hold <strong className="text-[#f3ede2]">Space</strong> to
              Surge.
            </p>
          </div>
          <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3">
            <div className="text-[11px] font-bold tracking-[0.12em] text-[#8de4c4]">SURVIVE</div>
            <p className="mt-1 text-xs leading-snug text-[#bfb8aa]">
              Avoid walls, your coil, and glowing obsidian stones.
            </p>
          </div>
        </div>

        {/* Start CTA */}
        <div className="mt-7 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="animate-pulse-gold cursor-pointer rounded-xl bg-gradient-to-r from-[#d4a93a] via-[#f0cd69] to-[#d4a93a] px-10 py-3.5 text-sm font-bold tracking-[0.22em] text-[#141008] transition hover:scale-[1.02] active:scale-[0.98]"
          >
            BEGIN RUN
          </button>

          <div className="flex items-center gap-4 text-xs text-[#8d877c]">
            <span>
              Press <strong className="text-[#e8dfc9]">SPACE</strong>,{' '}
              <strong className="text-[#e8dfc9]">ENTER</strong>, or any direction key
            </span>
            {bestScore > 0 && (
              <>
                <span className="text-white/20">·</span>
                <span>
                  Best:{' '}
                  <strong className="font-mono-num text-[#f2cf6c]">
                    {bestScore.toLocaleString()}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
