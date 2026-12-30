import React from 'react';

interface PauseOverlayProps {
  onResume: () => void;
  onRestart: () => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({ onResume, onRestart }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#07090c]/60 px-4 backdrop-blur-[4px]">
      <div className="w-full max-w-sm rounded-2xl border border-[#d4af37]/35 bg-[#13171d]/95 p-8 text-center shadow-[0_24px_60px_rgba(0,0,0,0.8)]">
        <h2 className="font-display text-2xl font-bold tracking-[0.24em] text-[#f5efe2]">
          PAUSED
        </h2>
        <p className="mt-2 text-xs text-[#9c9588]">The kiln rests in quiet stillness.</p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="cursor-pointer rounded-xl bg-gradient-to-r from-[#d4a93a] via-[#f0cd69] to-[#d4a93a] py-3 text-xs font-bold tracking-[0.2em] text-[#141008] transition hover:scale-[1.01]"
          >
            RESUME (P)
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="cursor-pointer rounded-xl border border-white/15 bg-white/5 py-3 text-xs font-semibold tracking-[0.18em] text-[#dfd8c8] transition hover:border-[#d4af37]/50 hover:text-[#ffe68a]"
          >
            RESTART RUN (R)
          </button>
        </div>
      </div>
    </div>
  );
};
