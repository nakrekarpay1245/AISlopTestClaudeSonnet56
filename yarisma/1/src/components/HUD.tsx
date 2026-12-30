import React from 'react';
import { HudSnapshot } from '../types/game';

interface HUDProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
}

export const HUD: React.FC<HUDProps> = ({ hud, muted, onToggleMute, onTogglePause }) => {
  return (
    <>
      {/* Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-3.5 md:px-10">
        {/* Left: Brand & Stage */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rotate-45 bg-[#e5be53] shadow-[0_0_10px_#e5be53]" />
            <span className="font-display text-lg font-bold tracking-[0.24em] text-[#f5efe2] md:text-xl">
              KINTSUGI
            </span>
          </div>
          <div className="hidden h-4 w-px bg-[#d4af37]/25 sm:block" />
          <div className="hidden items-center gap-2 rounded-full border border-[#d4af37]/25 bg-[#12161c]/80 px-3 py-1 backdrop-blur-md sm:flex">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#e5be53]">
              {hud.mode === 'CLASSIC' ? 'CLASSIC' : `STAGE ${hud.stageRoman}`}
            </span>
            {hud.mode === 'KILN' && (
              <span className="text-xs font-medium text-[#b9b2a4]">{hud.stageName}</span>
            )}
          </div>
        </div>

        {/* Center: Score, Combo, Length, Best */}
        <div className="flex items-center gap-3 rounded-xl border border-[#d4af37]/20 bg-[#10141a]/85 px-4 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md md:gap-6 md:px-6">
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8d877c]">
              Score
            </span>
            <span className="font-mono-num text-lg font-bold text-[#fff8e7] md:text-xl">
              {hud.score.toLocaleString()}
            </span>
          </div>

          <div className="h-7 w-px bg-[#d4af37]/15" />

          <div className="flex flex-col items-center min-w-[58px]">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8d877c]">
              Flow
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`font-mono-num text-lg font-bold md:text-xl ${
                  hud.combo > 1 ? 'text-[#f6d365]' : 'text-[#b9b2a4]'
                }`}
              >
                ×{hud.combo}
              </span>
            </div>
            <div className="mt-0.5 h-1 w-12 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#d4af37] to-[#ffe68a] transition-[width] duration-75"
                style={{ width: `${Math.round(hud.comboProgress * 100)}%` }}
              />
            </div>
          </div>

          <div className="h-7 w-px bg-[#d4af37]/15" />

          <div className="flex flex-col items-center">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8d877c]">
              Length
            </span>
            <span className="font-mono-num text-lg font-bold text-[#a9e5cf] md:text-xl">
              {hud.length}
            </span>
          </div>

          <div className="hidden h-7 w-px bg-[#d4af37]/15 sm:block" />

          <div className="hidden flex-col items-center sm:flex">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8d877c]">
              Best
            </span>
            <span
              className={`font-mono-num text-lg font-bold md:text-xl ${
                hud.isNewBest ? 'text-[#ffe078]' : 'text-[#cfc8b8]'
              }`}
            >
              {hud.bestScore.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Right: Surge indicator & Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div
            className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-[0.14em] transition-all lg:flex ${
              hud.isSurging
                ? 'border-[#ffe078]/70 bg-[#e5be53]/20 text-[#ffe68a] shadow-[0_0_16px_rgba(245,204,88,0.35)]'
                : 'border-white/10 bg-[#12161c]/70 text-[#8d877c]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hud.isSurging ? 'bg-[#ffe68a]' : 'bg-[#6b665d]'
              }`}
            />
            SURGE
          </div>

          {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
            <button
              type="button"
              onClick={onTogglePause}
              title="Pause (P)"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#d4af37]/25 bg-[#12161c]/85 text-[#ded7c8] transition hover:border-[#d4af37]/60 hover:text-[#ffe68a]"
            >
              {hud.phase === 'PAUSED' ? (
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              ) : (
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                </svg>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            title="Toggle Sound (M)"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#d4af37]/25 bg-[#12161c]/85 text-[#ded7c8] transition hover:border-[#d4af37]/60 hover:text-[#ffe68a]"
          >
            {muted ? (
              <svg className="h-4 w-4 fill-none stroke-current" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M23 9l-6 6M17 9l6 6" />
              </svg>
            ) : (
              <svg className="h-4 w-4 fill-none stroke-current" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Bottom Subtle Control Bar */}
      <footer className="pointer-events-none fixed inset-x-0 bottom-1.5 z-20 flex justify-center">
        <div className="flex items-center gap-4 rounded-full border border-white/5 bg-[#0b0e12]/70 px-4 py-1 text-[11px] tracking-[0.12em] text-[#8d877c] backdrop-blur-sm">
          <span>
            <strong className="font-semibold text-[#d7cfc0]">WASD / ARROWS</strong> Steer
          </span>
          <span className="text-white/20">·</span>
          <span>
            <strong className="font-semibold text-[#d7cfc0]">HOLD SPACE</strong> Surge (+50%)
          </span>
          <span className="hidden text-white/20 sm:inline">·</span>
          <span className="hidden sm:inline">
            <strong className="font-semibold text-[#d7cfc0]">P</strong> Pause
          </span>
          <span className="hidden text-white/20 sm:inline">·</span>
          <span className="hidden sm:inline">
            <strong className="font-semibold text-[#d7cfc0]">M</strong> Sound
          </span>
        </div>
      </footer>
    </>
  );
};
