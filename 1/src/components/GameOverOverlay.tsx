import React from 'react';
import { GameMode, HudSnapshot } from '../types/game';

interface GameOverOverlayProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onSelectMode: (mode: GameMode) => void;
}

export const GameOverOverlay: React.FC<GameOverOverlayProps> = ({
  hud,
  onRestart,
  onSelectMode,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#07090c]/52 px-4 backdrop-blur-[3px]">
      <div className="relative w-full max-w-md rounded-2xl border border-[#d4af37]/38 bg-gradient-to-b from-[#171b22]/94 to-[#0e1116]/94 p-8 text-center shadow-[0_28px_70px_rgba(0,0,0,0.82)]">
        <div className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 border-l-2 border-t-2 border-[#e5be53]/65" />
        <div className="pointer-events-none absolute right-3 top-3 h-3.5 w-3.5 border-r-2 border-t-2 border-[#e5be53]/65" />
        <div className="pointer-events-none absolute bottom-3 left-3 h-3.5 w-3.5 border-b-2 border-l-2 border-[#e5be53]/65" />
        <div className="pointer-events-none absolute bottom-3 right-3 h-3.5 w-3.5 border-b-2 border-r-2 border-[#e5be53]/65" />

        {hud.isNewBest && (
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#ffe078]/60 bg-[#e5be53]/20 px-3 py-0.5 text-[11px] font-bold tracking-[0.2em] text-[#ffe68a]">
            ★ NEW RECORD
          </div>
        )}

        <h2 className="font-display text-3xl font-bold tracking-[0.2em] text-[#f5efe2]">
          SHATTERED
        </h2>
        <p className="mt-1 text-xs tracking-[0.12em] text-[#9b9487]">
          {hud.mode === 'CLASSIC'
            ? 'PURE CLASSIC'
            : `STAGE ${hud.stageRoman} · ${hud.stageName.toUpperCase()}`}
        </p>

        {/* Score Hero */}
        <div className="mt-5 rounded-xl border border-[#d4af37]/20 bg-[#0b0e12]/80 px-5 py-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8d877c]">
            Final Score
          </div>
          <div className="font-mono-num mt-1 text-4xl font-bold text-[#ffe68a]">
            {hud.score.toLocaleString()}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#8d877c]">Best</div>
              <div className="font-mono-num mt-0.5 text-sm font-bold text-[#eae3d3]">
                {hud.bestScore.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#8d877c]">Length</div>
              <div className="font-mono-num mt-0.5 text-sm font-bold text-[#9de5c9]">
                {hud.length}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#8d877c]">Fruits</div>
              <div className="font-mono-num mt-0.5 text-sm font-bold text-[#ff9374]">
                {hud.fruitsEaten}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Mode Switch */}
        <div className="mt-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => onSelectMode('KILN')}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.14em] transition ${
              hud.mode === 'KILN'
                ? 'bg-[#e5be53]/20 text-[#ffe68a] ring-1 ring-[#e5be53]/50'
                : 'bg-white/5 text-[#8d877c] hover:text-[#dfd8c8]'
            }`}
          >
            KILN RUN
          </button>
          <button
            type="button"
            onClick={() => onSelectMode('CLASSIC')}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.14em] transition ${
              hud.mode === 'CLASSIC'
                ? 'bg-[#e5be53]/20 text-[#ffe68a] ring-1 ring-[#e5be53]/50'
                : 'bg-white/5 text-[#8d877c] hover:text-[#dfd8c8]'
            }`}
          >
            CLASSIC
          </button>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="animate-pulse-gold mt-5 w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#d4a93a] via-[#f0cd69] to-[#d4a93a] py-3.5 text-sm font-bold tracking-[0.22em] text-[#141008] transition hover:scale-[1.015] active:scale-[0.985]"
        >
          MEND &amp; PLAY AGAIN
        </button>

        <p className="mt-3 text-xs text-[#8d877c]">
          Press <strong className="text-[#eae3d3]">SPACE</strong>,{' '}
          <strong className="text-[#eae3d3]">R</strong>, or{' '}
          <strong className="text-[#eae3d3]">ENTER</strong> to restart
        </p>
      </div>
    </div>
  );
};
