import type { ReactNode } from 'react';
import type { HudSnapshot } from './Hud';

/* ── tiny in-code icons ─────────────────────────────────────────────── */

function StarGlyph({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 1.6c1 5.5 3.3 7.8 8.8 8.8-5.5 1-7.8 3.3-8.8 8.8-1-5.5-3.3-7.8-8.8-8.8 5.5-1 7.8-3.3 8.8-8.8Z"
        fill="currentColor"
      />
      <path
        d="M19.4 15.6c.4 2.1 1.2 2.9 3.3 3.3-2.1.4-2.9 1.2-3.3 3.3-.4-2.1-1.2-2.9-3.3-3.3 2.1-.4 2.9-1.2 3.3-3.3Z"
        fill="currentColor"
        opacity=".7"
      />
    </svg>
  );
}

function CometGlyph({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M21 3c-1 4.3-3.4 7.6-7.2 9.4M21 3c-4.3 1-7.6 3.4-9.4 7.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity=".55"
      />
      <path
        d="M13.6 10.4c.7 3.5 2 4.8 5.4 5.4-3.5.7-4.8 2-5.4 5.4-.7-3.5-2-4.8-5.4-5.4 3.5-.7 4.8-2 5.4-5.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

function VoidGlyph({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" opacity=".8" />
      <circle cx="12" cy="12" r="5.6" fill="currentColor" opacity=".9" />
      <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.5" opacity=".25" />
    </svg>
  );
}

function KeyCap({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <kbd
      className={`inline-flex h-[clamp(28px,2.25vw,40px)] select-none items-center justify-center rounded-[9px] border border-white/15 bg-white/[0.06] px-2 font-display text-[clamp(11px,0.82vw,15px)] font-bold text-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_0_rgba(0,0,0,0.35)] ${
        wide ? 'min-w-[clamp(58px,4.6vw,84px)]' : 'min-w-[clamp(26px,2.1vw,38px)]'
      }`}
    >
      {children}
    </kbd>
  );
}

function Legend({ icon, accent, text }: { icon: ReactNode; accent: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span style={{ color: accent }} className="inline-flex h-[1.15em] w-[1.15em] items-center justify-center">
        {icon}
      </span>
      {text}
    </span>
  );
}

const reasons: Record<string, { title: string; line: string }> = {
  wall: { title: 'Sınıra Çarptın', line: 'Gökyüzünün kıyısı bir uçurumdu.' },
  self: { title: 'Kendine Dolandın', line: 'Işığın kendi izine takıldı.' },
  void: { title: 'Boşluğa Düştün', line: 'Karanlık bir delik yıldızını yuttu.' },
  win: { title: 'Gök Senin Oldu', line: 'Her karışına bir yıldız ektin.' },
};

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/* ── title ──────────────────────────────────────────────────────────── */

export function TitleScreen({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center px-[4vw]">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 56% 52% at 50% 48%, rgba(3,5,18,0.84) 0%, rgba(3,5,18,0.64) 44%, rgba(3,5,18,0.2) 76%, rgba(3,5,18,0) 100%)',
        }}
      />
      <div className="relative flex w-full max-w-[1180px] flex-col items-center text-center">
        <div
          className="yl-rise flex items-center gap-4 text-[clamp(8px,0.68vw,12px)] font-semibold uppercase tracking-[0.55em] text-white/45"
          style={{ animationDelay: '0ms' }}
        >
          <span className="text-[#ffd27a]">✦</span>
          Bir takımyıldız masalı
          <span className="text-[#ffd27a]">✦</span>
        </div>

        <h1
          className="yl-rise yl-title-shadow yl-gold-text mt-[1.5vh] font-display text-[clamp(44px,7.2vw,136px)] font-black uppercase leading-[0.96] tracking-[0.1em]"
          style={{ animationDelay: '90ms' }}
        >
          Yıldız Yılanı
        </h1>

        <div
          className="yl-rise mt-[1.6vh] flex w-full max-w-[640px] items-center gap-4"
          style={{ animationDelay: '170ms' }}
        >
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-white/25" />
          <StarGlyph className="h-[clamp(10px,0.9vw,16px)] w-[clamp(10px,0.9vw,16px)] text-[#ffd27a]" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-white/25" />
        </div>

        <p
          className="yl-rise mt-[1.7vh] max-w-[720px] text-[clamp(13px,1.08vw,20px)] leading-relaxed text-white/70"
          style={{ animationDelay: '230ms' }}
        >
          Gökyüzüne kendi takımyıldızını ör. Her yıldız seni uzatır, her hamle gökyüzüne bir çizgi bırakır.
        </p>

        <div
          className="yl-rise mt-[3vh] flex flex-col items-center gap-[1.2vh] rounded-[26px] border border-white/10 bg-white/[0.035] px-[clamp(18px,2.8vw,48px)] py-[clamp(14px,1.9vh,26px)] backdrop-blur-md"
          style={{ animationDelay: '300ms' }}
        >
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            <div className="flex items-center gap-2">
              <KeyCap>←</KeyCap>
              <KeyCap>↑</KeyCap>
              <KeyCap>↓</KeyCap>
              <KeyCap>→</KeyCap>
            </div>
            <span className="text-[clamp(8px,0.6vw,11px)] font-semibold uppercase tracking-[0.35em] text-white/30">
              veya
            </span>
            <div className="flex items-center gap-2">
              <KeyCap>W</KeyCap>
              <KeyCap>A</KeyCap>
              <KeyCap>S</KeyCap>
              <KeyCap>D</KeyCap>
            </div>
            <span className="text-[clamp(11px,0.85vw,15px)] text-white/65">yılanı yönlendir</span>
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-[clamp(14px,2vw,34px)] gap-y-2 text-[clamp(9.5px,0.76vw,13px)] text-white/55">
            <Legend
              icon={<StarGlyph className="h-full w-full" />}
              accent="#ffd27a"
              text="Yıldızları topla, uz ve puan kazan"
            />
            <Legend
              icon={<CometGlyph className="h-full w-full" />}
              accent="#bae4ff"
              text="Kuyruklu yıldız: 8 saniyelik büyük ödül"
            />
            <Legend
              icon={<VoidGlyph className="h-full w-full" />}
              accent="#c7b8ff"
              text="Boşluğa, sınıra ve kendine dokunma"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onStart}
          className="yl-rise yl-prompt pointer-events-auto mt-[3vh] flex cursor-pointer items-center gap-4 rounded-full border border-[#ffd27a]/25 bg-white/[0.05] px-[clamp(20px,2vw,34px)] py-[clamp(10px,1.3vh,17px)] backdrop-blur-md transition hover:bg-white/[0.1] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd27a]/60"
          style={{ animationDelay: '380ms' }}
        >
          <KeyCap wide>BOŞLUK</KeyCap>
          <span className="yl-breathe text-[clamp(10px,0.82vw,14px)] font-semibold uppercase tracking-[0.34em] text-[#ffd27a]">
            Başla
          </span>
        </button>

        <div
          className="yl-rise mt-[2.2vh] flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-[clamp(8px,0.62vw,11px)] font-medium uppercase tracking-[0.3em] text-white/30"
          style={{ animationDelay: '460ms' }}
        >
          <span>Duraklat: ESC</span>
          <span>Ses: M</span>
          {best > 0 && (
            <span>
              En iyi: <span className="text-[#ffd27a]/85">{best}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── pause ──────────────────────────────────────────────────────────── */

export function PauseScreen({
  score,
  accent,
  onResume,
}: {
  score: number;
  accent: string;
  onResume: () => void;
}) {
  return (
    <div className="yl-fade absolute inset-0 z-30 flex items-center justify-center px-6">
      <div className="absolute inset-0 bg-[#03051a]/50 backdrop-blur-[5px]" />
      <div className="relative flex flex-col items-center text-center">
        <div className="text-[clamp(9px,0.7vw,12px)] font-semibold uppercase tracking-[0.55em] text-white/40">
          Mola
        </div>
        <h2
          className="yl-gold-text font-display text-[clamp(34px,4.4vw,82px)] font-black uppercase leading-tight tracking-[0.12em]"
          style={{ animationDelay: '0ms' }}
        >
          Duraklatıldı
        </h2>
        <p className="mt-2 max-w-[520px] text-[clamp(11px,0.88vw,15px)] leading-relaxed text-white/60">
          Yıldızlar seni bekliyor. Kaldığın yerden devam etmek için{' '}
          <span className="font-semibold" style={{ color: accent }}>
            ESC
          </span>
          .
        </p>
        <div className="mt-4 text-[clamp(10px,0.78vw,13px)] uppercase tracking-[0.35em] text-white/35">
          Puan <span className="ml-2 font-display text-[1.35em] tracking-normal text-white/85">{score}</span>
        </div>
        <button
          type="button"
          onClick={onResume}
          className="pointer-events-auto mt-6 cursor-pointer rounded-full border border-white/15 bg-white/[0.05] px-7 py-2.5 text-[clamp(9px,0.72vw,12px)] font-semibold uppercase tracking-[0.34em] text-white/75 transition hover:border-white/35 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          Devam et
        </button>
      </div>
    </div>
  );
}

/* ── game over ──────────────────────────────────────────────────────── */

export function GameOverScreen({
  snap,
  accent,
  accent2,
  onRestart,
}: {
  snap: HudSnapshot;
  accent: string;
  accent2: string;
  onRestart: () => void;
}) {
  const info = reasons[snap.reason ?? 'wall'] ?? reasons.wall;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center px-[4vw]">
      <div className="yl-fade absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_50%,rgba(3,5,18,0.72)_0%,rgba(3,5,18,0.82)_45%,rgba(3,5,18,0.55)_100%)] backdrop-blur-[3px]" />
      <div
        className="yl-rise relative w-full max-w-[min(92vw,780px)] rounded-[30px] border border-white/10 bg-[#050818]/72 px-[clamp(22px,3.4vw,56px)] py-[clamp(22px,3.4vh,46px)] text-center shadow-[0_40px_140px_-30px_rgba(0,0,0,0.95)] backdrop-blur-xl"
        style={{ boxShadow: `0 0 90px -40px ${accent}88, 0 40px 140px -30px rgba(0,0,0,0.95)` }}
      >
        <div className="flex items-center justify-center gap-3 text-[clamp(8px,0.62vw,11px)] font-semibold uppercase tracking-[0.5em] text-white/40">
          <StarGlyph className="h-[0.95em] w-[0.95em]" />
          Gökyüzünde bir iz kaldı
          <StarGlyph className="h-[0.95em] w-[0.95em]" />
        </div>

        <h2
          className="mt-[1vh] font-display text-[clamp(30px,3.6vw,64px)] font-black uppercase leading-[1.05] tracking-[0.08em]"
          style={{ color: accent, textShadow: `0 0 46px ${accent}55` }}
        >
          {info.title}
        </h2>
        <p className="mt-1 text-[clamp(11px,0.9vw,16px)] text-white/60">{info.line}</p>

        <div className="mt-[2vh] flex items-end justify-center gap-4">
          <div>
            <div className="text-[clamp(8px,0.6vw,11px)] font-semibold uppercase tracking-[0.5em] text-white/40">
              Puan
            </div>
            <div
              className="font-display text-[clamp(46px,5.6vw,104px)] font-black leading-none tabular-nums text-white"
              style={{ textShadow: `0 0 50px ${accent}66, 0 6px 22px rgba(0,0,0,0.7)` }}
            >
              {snap.score}
            </div>
          </div>
          {snap.newRecord && (
            <div
              className="yl-float mb-[clamp(6px,0.9vh,14px)] rounded-full border px-3 py-1.5 text-[clamp(8px,0.62vw,11px)] font-bold uppercase tracking-[0.3em]"
              style={{
                borderColor: `${accent}66`,
                color: accent,
                background: `${accent}14`,
              }}
            >
              Yeni rekor
            </div>
          )}
        </div>

        <div className="mx-auto mt-[2vh] grid w-full max-w-[560px] grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03] py-3">
          <div>
            <div className="text-[clamp(7.5px,0.58vw,10px)] font-semibold uppercase tracking-[0.32em] text-white/35">
              Yıldız
            </div>
            <div className="mt-1 font-display text-[clamp(15px,1.3vw,25px)] font-bold tabular-nums text-white/90">
              {snap.eaten}
            </div>
          </div>
          <div>
            <div className="text-[clamp(7.5px,0.58vw,10px)] font-semibold uppercase tracking-[0.32em] text-white/35">
              Burç
            </div>
            <div
              className="mt-1 font-display text-[clamp(13px,1.12vw,22px)] font-bold leading-[1.35] tracking-[0.1em]"
              style={{ color: accent2 }}
            >
              {snap.levelName}
            </div>
          </div>
          <div>
            <div className="text-[clamp(7.5px,0.58vw,10px)] font-semibold uppercase tracking-[0.32em] text-white/35">
              Süre
            </div>
            <div className="mt-1 font-display text-[clamp(15px,1.3vw,25px)] font-bold tabular-nums text-white/90">
              {fmtTime(snap.elapsed)}
            </div>
          </div>
        </div>

        <div className="mt-[1.6vh] text-[clamp(10px,0.8vw,13px)] text-white/45">
          En iyi puan:{' '}
          <span className="font-display text-[1.15em] font-bold tracking-normal" style={{ color: accent }}>
            {snap.best}
          </span>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="yl-prompt pointer-events-auto mt-[2.4vh] inline-flex cursor-pointer items-center gap-4 rounded-full border border-white/15 bg-white/[0.05] px-[clamp(18px,1.8vw,30px)] py-[clamp(9px,1.2vh,16px)] transition hover:bg-white/[0.1] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <KeyCap wide>BOŞLUK</KeyCap>
          <span className="yl-breathe text-[clamp(10px,0.82vw,14px)] font-semibold uppercase tracking-[0.32em] text-white/85">
            Tekrar dene
          </span>
        </button>

        <div className="mt-[1.6vh] text-[clamp(8px,0.62vw,11px)] font-medium uppercase tracking-[0.3em] text-white/28">
          R veya Enter da olur · ESC ile giriş ekranı
        </div>
      </div>
    </div>
  );
}
