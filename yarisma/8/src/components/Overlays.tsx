import type { Snapshot } from "../game/controller";
import { cn } from "../utils/cn";
import { Diamond } from "./Icons";

const DEATH_LINES = [
  "Alacakaranlık seni geri çağırdı.",
  "Gece yarısı bir yıldız eksik kaldı.",
  "Kuzey ışıkları söndü.",
  "Şafak bir an daha bekledi.",
  "Işık seninle birlikte söndü.",
];

const NUMERALS = ["I", "II", "III", "IV", "V"];

const btn =
  "pointer-events-auto rounded-full border border-gold/30 bg-black/35 px-[1.9cqw] py-[0.62cqw] font-display text-[0.92cqw] uppercase tracking-[0.28em] text-gold/90 transition hover:border-gold/70 hover:bg-gold/10 hover:text-gold";

export function TitleOverlay({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <div
      className="absolute inset-0 z-20 flex flex-col items-center justify-center"
      style={{
        background:
          "radial-gradient(ellipse 76% 64% at 50% 46%, rgba(4,6,13,0.26) 0%, rgba(4,6,13,0.68) 56%, rgba(4,6,13,0.93) 100%)",
      }}
    >
      <div className="anim-fade flex items-center gap-[1.2cqw] font-ui text-[0.68cqw] uppercase tracking-[0.62em] text-gold/50">
        <span className="hairline h-px w-[3.2cqw]" />
        bir gece masalı
        <span className="hairline h-px w-[3.2cqw]" />
      </div>

      <h1 className="stage-title anim-rise mt-[1cqw] font-display text-[8.6cqw] font-semibold uppercase leading-[1] tracking-[0.15em]">
        Ay Sarmalı
      </h1>

      <p
        className="anim-rise mt-[1.1cqw] max-w-[62cqw] font-poetic text-[1.6cqw] italic leading-snug text-gold/75"
        style={{ animationDelay: "90ms", textShadow: "0 0.1cqw 0.8cqw rgba(3,4,10,0.9)" }}
      >
        Gökyüzünden düşen yıldızları toplayan bir kıvılcım yılanı, şafağı geri getirmek için süzülüyor.
      </p>

      <div className="anim-rise mt-[1.7cqw] flex items-center gap-[1.5cqw]" style={{ animationDelay: "170ms" }}>
        <span className="hairline h-px w-[9cqw]" />
        <Diamond className="text-gold/60" />
        <span className="hairline h-px w-[9cqw]" />
      </div>

      <div
        className="anim-rise mt-[1.4cqw] flex items-center gap-[1.3cqw] font-ui text-[0.84cqw] uppercase tracking-[0.22em] text-gold/55"
        style={{ animationDelay: "240ms" }}
      >
        <span>Düşen yıldızları topla</span>
        <Diamond className="text-gold/25" />
        <span>Kendine ve sınıra dokunma</span>
        <Diamond className="text-gold/25" />
        <span>Şafağı getir</span>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onStart();
        }}
        className="anim-breathe pointer-events-auto mt-[2.7cqw] rounded-full border border-gold/35 bg-black/30 px-[2.5cqw] py-[0.9cqw] font-display text-[1.12cqw] uppercase tracking-[0.34em] text-gold shadow-[0_0_3.4cqw_rgba(246,220,166,0.16)] transition hover:border-gold/75 hover:bg-gold/10"
      >
        Başlamak için boşluk
      </button>

      <div className="mt-[1cqw] font-ui text-[0.72cqw] uppercase tracking-[0.3em] text-gold/35">
        ya da bir yön tuşuna dokun
      </div>

      {best > 0 && (
        <div className="mt-[1.6cqw] flex items-center gap-[0.6cqw] font-ui text-[0.74cqw] uppercase tracking-[0.3em] text-gold/40">
          en iyi <span className="font-display text-[0.95cqw] tracking-[0.12em] text-gold/80 tabular-nums">{best}</span>
        </div>
      )}
    </div>
  );
}

export function PauseOverlay({
  onResume,
  onRestart,
}: {
  onResume: () => void;
  onRestart: () => void;
}) {
  return (
    <div
      className="anim-fade absolute inset-0 z-20 flex flex-col items-center justify-center"
      style={{
        background:
          "radial-gradient(ellipse 74% 64% at 50% 50%, rgba(4,6,13,0.3) 0%, rgba(4,6,13,0.84) 100%)",
        backdropFilter: "blur(3px)",
      }}
    >
      <div className="anim-pop flex flex-col items-center text-center">
        <div className="font-ui text-[0.7cqw] uppercase tracking-[0.6em] text-gold/45">nefes al</div>
        <h2 className="stage-title mt-[0.6cqw] font-display text-[4.6cqw] font-semibold uppercase leading-none tracking-[0.22em]">
          Mola
        </h2>
        <p className="mt-[1cqw] font-poetic text-[1.35cqw] italic text-gold/65">
          Yıldızlar seni bekliyor.
        </p>
        <div className="mt-[2cqw] flex items-center gap-[1.1cqw]">
          <button
            type="button"
            className={btn}
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
          >
            Devam et
          </button>
          <button
            type="button"
            className={btn}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
          >
            Baştan başla
          </button>
        </div>
        <div className="mt-[1.3cqw] font-ui text-[0.72cqw] uppercase tracking-[0.28em] text-gold/35">
          boşluk / p ile devam · r ile baştan
        </div>
      </div>
    </div>
  );
}

export function GameOverOverlay({ snap, onRestart }: { snap: Snapshot; onRestart: () => void }) {
  const { score, best, newBest, eaten, stage } = snap;
  return (
    <div
      className="anim-fade absolute inset-0 z-20 flex flex-col items-center justify-center"
      style={{
        background:
          "radial-gradient(ellipse 72% 66% at 50% 48%, rgba(8,5,16,0.34) 0%, rgba(3,4,10,0.88) 80%)",
      }}
    >
      <div className="anim-pop flex flex-col items-center text-center">
        <div className="font-ui text-[0.7cqw] uppercase tracking-[0.62em] text-gold/50">sarmal söndü</div>
        <p className="mt-[0.8cqw] font-poetic text-[1.75cqw] italic text-gold/75">
          {DEATH_LINES[stage] ?? DEATH_LINES[0]}
        </p>

        <div className="mt-[1.5cqw] flex items-end gap-[1.1cqw]">
          <span className="stage-title font-display text-[6.2cqw] font-semibold leading-none tabular-nums tracking-[0.06em]">
            {score}
          </span>
          <span className="mb-[1.1cqw] font-ui text-[0.86cqw] uppercase tracking-[0.4em] text-gold/50">puan</span>
        </div>

        <div className="mt-[1.1cqw] flex items-center gap-[1.6cqw] font-ui text-[0.8cqw] uppercase tracking-[0.24em] text-gold/45">
          <span>
            yıldız <b className="font-display text-[1.05cqw] font-medium tracking-[0.08em] text-gold/90 tabular-nums">{eaten}</b>
          </span>
          <Diamond className="text-gold/20" />
          <span>
            bölüm <b className="font-display text-[1.05cqw] font-medium tracking-[0.08em] text-gold/90">{NUMERALS[stage]}</b>
          </span>
          <Diamond className="text-gold/20" />
          <span>
            rekor <b className="font-display text-[1.05cqw] font-medium tracking-[0.08em] text-gold/90 tabular-nums">{best}</b>
          </span>
        </div>

        {newBest && (
          <div className="mt-[1.3cqw] flex items-center gap-[0.6cqw] rounded-full border border-ember/50 bg-ember/10 px-[1.2cqw] py-[0.35cqw] font-ui text-[0.74cqw] uppercase tracking-[0.36em] text-ember">
            <Diamond className="text-ember" /> yeni rekor <Diamond className="text-ember" />
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onRestart();
          }}
          className={cn(
            btn,
            "anim-breathe mt-[2.2cqw] border-gold/45 px-[2.3cqw] py-[0.82cqw] text-[1.05cqw] tracking-[0.32em] shadow-[0_0_3.4cqw_rgba(246,220,166,0.14)]"
          )}
        >
          Boşluk ile yeniden doğ
        </button>
        <div className="mt-[1cqw] font-ui text-[0.7cqw] uppercase tracking-[0.3em] text-gold/35">
          r harfi de olur
        </div>
      </div>
    </div>
  );
}

export function ChapterToast({ toast }: { toast: NonNullable<Snapshot["toast"]> }) {
  return (
    <div
      key={toast.id}
      className="anim-toast pointer-events-none absolute left-1/2 top-[13%] z-10 -translate-x-1/2 text-center"
    >
      <div className="font-ui text-[0.7cqw] uppercase tracking-[0.6em] text-gold/55">
        bölüm {toast.numeral}
      </div>
      <div className="stage-title mt-[0.35cqw] font-display text-[2.2cqw] font-semibold uppercase tracking-[0.28em]">
        {toast.name}
      </div>
      <div
        className="mt-[0.3cqw] font-poetic text-[1.15cqw] italic text-gold/70"
        style={{ textShadow: "0 0.1cqw 0.8cqw rgba(3,4,10,0.9)" }}
      >
        {toast.subtitle}
      </div>
    </div>
  );
}

export function HintPill({ visible }: { visible: boolean }) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute bottom-[11.6%] left-1/2 z-10 -translate-x-1/2 rounded-full border border-gold/20 bg-black/45 px-[1.5cqw] py-[0.5cqw] font-ui text-[0.78cqw] uppercase tracking-[0.3em] text-gold/75 transition-all duration-700",
        visible ? "opacity-100" : "translate-y-[0.6cqw] opacity-0"
      )}
      style={{ backdropFilter: "blur(3px)" }}
    >
      yön tuşları ya da WASD ile süzül
    </div>
  );
}
