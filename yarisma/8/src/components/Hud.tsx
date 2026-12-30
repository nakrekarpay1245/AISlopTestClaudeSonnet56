import { THEMES } from "../game/themes";
import type { Snapshot } from "../game/controller";
import { cn } from "../utils/cn";
import { IconPause, IconSoundOff, IconSoundOn } from "./Icons";

interface Props {
  snap: Snapshot;
  onToggleMute: () => void;
  onPause: () => void;
}

const NUMERALS = ["I", "II", "III", "IV", "V"];

export function Hud({ snap, onToggleMute, onPause }: Props) {
  const { phase, score, best, chain, chainFrac, stage, stageGot, stageNeed, stageFinal, muted } = snap;

  return (
    <>
      {/* score */}
      <div className="pointer-events-none absolute left-[3.2cqw] top-[1.55cqw] flex flex-col">
        <span className="font-ui text-[0.7cqw] font-medium uppercase tracking-[0.5em] text-gold/45">
          Puan
        </span>
        <div className="mt-[0.12cqw] flex items-end gap-[0.7cqw]">
          <span
            className="font-display text-[2.3cqw] font-semibold leading-none tabular-nums tracking-[0.04em] text-gold"
            style={{ textShadow: "0 0 1.2cqw rgba(255,186,104,0.4)" }}
          >
            {score}
          </span>
          <span
            className={cn(
              "mb-[0.22cqw] font-ui text-[1.05cqw] font-medium leading-none text-ember transition-opacity duration-200",
              chain > 1 ? "opacity-100" : "opacity-0"
            )}
          >
            ×{chain}
          </span>
        </div>
        <div className="mt-[0.3cqw] h-[0.16cqw] w-[5.4cqw] overflow-hidden rounded-full bg-gold/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-ember to-gold"
            style={{ width: `${Math.round(chainFrac * 100)}%`, transition: "width 120ms linear" }}
          />
        </div>
      </div>

      {/* chapter */}
      <div className="pointer-events-none absolute left-1/2 top-[1.5cqw] -translate-x-1/2 text-center">
        <div className="flex items-center justify-center gap-[0.75cqw]">
          <span className="hairline h-px w-[2.4cqw]" />
          <span className="font-display text-[0.86cqw] font-medium uppercase tracking-[0.44em] text-gold/75">
            {THEMES[stage].name}
          </span>
          <span className="hairline h-px w-[2.4cqw]" />
        </div>
        <div className="mt-[0.5cqw] flex items-center justify-center gap-[0.42cqw]">
          {[0, 1, 2, 3].map((i) => {
            const done = stage > i;
            const current = stage === i;
            return (
              <span
                key={i}
                className={cn(
                  "block h-[0.46cqw] w-[0.46cqw] rotate-45 border transition-all duration-500",
                  done
                    ? "border-gold bg-gold shadow-[0_0_0.6cqw_rgba(246,220,166,0.75)]"
                    : current
                      ? "border-gold/80 bg-gold/30"
                      : "border-gold/25 bg-transparent"
                )}
              />
            );
          })}
          <span className="ml-[0.4cqw] font-ui text-[0.72cqw] tracking-[0.2em] text-gold/55 tabular-nums">
            {stageFinal ? "∞" : `${stageGot}/${stageNeed}`}
          </span>
        </div>
      </div>

      {/* best + controls */}
      <div className="absolute right-[3.2cqw] top-[1.55cqw] flex items-start gap-[1.3cqw]">
        <div className="pointer-events-none flex flex-col items-end">
          <span className="font-ui text-[0.7cqw] font-medium uppercase tracking-[0.5em] text-gold/45">
            Rekor
          </span>
          <span className="mt-[0.12cqw] font-display text-[1.45cqw] font-medium leading-none tabular-nums text-gold/85">
            {best}
          </span>
        </div>
        <div className="pointer-events-auto flex items-center gap-[0.5cqw]">
          <button
            type="button"
            aria-label={muted ? "Sesi aç" : "Sesi kapat"}
            title={muted ? "Ses aç (M)" : "Ses kapat (M)"}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="grid h-[2.05cqw] w-[2.05cqw] place-items-center rounded-full border border-gold/25 bg-black/35 text-gold/70 transition hover:border-gold/60 hover:bg-gold/10 hover:text-gold"
          >
            {muted ? <IconSoundOff /> : <IconSoundOn />}
          </button>
          <button
            type="button"
            aria-label="Molaya al"
            title="Mola (P)"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className={cn(
              "grid h-[2.05cqw] w-[2.05cqw] place-items-center rounded-full border border-gold/25 bg-black/35 text-gold/70 transition hover:border-gold/60 hover:bg-gold/10 hover:text-gold",
              phase === "playing" ? "opacity-100" : "pointer-events-none opacity-0"
            )}
          >
            <IconPause />
          </button>
        </div>
      </div>

      {/* key hints + signature */}
      <div className="pointer-events-none absolute bottom-[1.75cqw] left-[3.2cqw] flex items-center gap-[0.62cqw] font-ui text-[0.72cqw] uppercase tracking-[0.2em] text-gold/35">
        <span className="text-gold/60">↑ ↓ ← → / WASD</span>
        <span>süzül</span>
        <span className="text-gold/20">◆</span>
        <span className="text-gold/60">P</span>
        <span>mola</span>
        <span className="text-gold/20">◆</span>
        <span className="text-gold/60">M</span>
        <span>ses</span>
      </div>
      <div className="pointer-events-none absolute bottom-[1.75cqw] right-[3.2cqw] font-display text-[0.72cqw] uppercase tracking-[0.5em] text-gold/20">
        {NUMERALS[stage]} · Ay Sarmalı
      </div>
    </>
  );
}
