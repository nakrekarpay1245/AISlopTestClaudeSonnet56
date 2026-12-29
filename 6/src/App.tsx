import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import { computeLayout, render } from './game/render';
import { ROMAN, type Dir, type HudSnapshot, type Point } from './game/types';

const KEY_TO_DIR: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
};

const INITIAL_HUD: HudSnapshot = {
  state: 'menu',
  score: 0,
  best: 0,
  stars: 0,
  combo: 0,
  stage: 0,
  stageName: 'ŞAFAK ÖNCESİ',
  length: 4,
  elapsed: 0,
  bestCombo: 0,
  isNewRecord: false,
  muted: false,
  banner: '',
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function CometGlyph({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cg" x1="0" y1="48" x2="48" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff7a35" stopOpacity="0.2" />
          <stop offset="0.6" stopColor="#ffb852" />
          <stop offset="1" stopColor="#fff5d0" />
        </linearGradient>
      </defs>
      <path
        d="M7 41C13 34 15 28 22 25C28 22 33 19 38 10"
        stroke="url(#cg)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M11 43C15 38 18 34 23 31"
        stroke="url(#cg)"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M39 4L41.1 10.9L48 13L41.1 15.1L39 22L36.9 15.1L30 13L36.9 10.9L39 4Z"
        fill="#fff1c9"
      />
      <circle cx="39" cy="13" r="2" fill="#ffffff" />
      <circle cx="24" cy="24" r="1.3" fill="#ffd584" opacity="0.8" />
      <circle cx="16" cy="32" r="1" fill="#ff9c4d" opacity="0.6" />
    </svg>
  );
}

function StarIcon({ color = '#a9eaff', className = 'w-4 h-4' }: { color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 1L13.9 10.1L23 12L13.9 13.9L12 23L10.1 13.9L1 12L10.1 10.1L12 1Z"
        fill={color}
      />
    </svg>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#e7c07a]/25 bg-[#e7c07a]/[0.06] text-[#ffe6b0]/80 transition-all duration-200 hover:border-[#e7c07a]/60 hover:bg-[#e7c07a]/15 hover:text-[#fff4d6] active:scale-95"
    >
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[9px] tracking-[0.18em] text-[#e7c07a]/50">{label}</span>
      <span className="font-display tabular-nums text-[19px] text-[#fff0cf]">{value}</span>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const comboBarRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const mouseRef = useRef<Point>({ x: 0.5, y: 0.5 });
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let dpr = 1;
    let layout = computeLayout(window.innerWidth, window.innerHeight);
    const engine = new GameEngine(setHud);
    engineRef.current = engine;
    const isDev = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV;
    if (isDev) {
      (window as unknown as { __kuyruk?: GameEngine }).__kuyruk = engine;
    }
    setCompact(layout.compact);

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      layout = computeLayout(w, h);
      setCompact(layout.compact);
    };
    resize();
    window.addEventListener('resize', resize);

    const onMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight };
    };
    window.addEventListener('mousemove', onMouseMove);

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) e.preventDefault();
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const eng = engineRef.current;
      if (!eng) return;

      if (k === 'm' || k === 'M') {
        eng.toggleMute();
        return;
      }
      if (k === 'p' || k === 'P' || k === 'Escape') {
        if (eng.state === 'playing' || eng.state === 'paused') eng.togglePause();
        return;
      }
      if (k === 'r' || k === 'R') {
        if (eng.state !== 'menu') eng.startGame('right');
        return;
      }

      const dir = KEY_TO_DIR[k];
      if (eng.state === 'dead') {
        if (dir) eng.input(dir);
        else eng.anyKeyRestart();
        return;
      }
      if (eng.state === 'menu') {
        if (dir) eng.input(dir);
        else if (k === ' ' || k === 'Enter') eng.startGame('right');
        return;
      }
      if (eng.state === 'paused') {
        if (k === ' ' || k === 'Enter') eng.togglePause();
        return;
      }
      if (dir) eng.input(dir);
    };
    window.addEventListener('keydown', onKeyDown);

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      engine.update(dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(ctx, engine, layout, mouseRef.current);
      if (comboBarRef.current) {
        comboBarRef.current.style.transform = `scaleX(${engine.comboFraction})`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown);
      engineRef.current = null;
    };
  }, []);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const eng = engineRef.current;
    if (!start || !eng) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.hypot(dx, dy) < 26) {
      if (eng.state === 'menu' || eng.state === 'dead') eng.anyKeyRestart();
      return;
    }
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    eng.input(dir);
  };

  const roman = ROMAN[Math.min(hud.stage, ROMAN.length - 1)];
  const pips = hud.stars >= 25 ? 5 : hud.stars % 5;

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#050811] text-[#f4e6c8]"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block" />

      {/* UI overlay */}
      <div className="pointer-events-none absolute inset-0">
        {/* Left editorial panel (desktop) */}
        {!compact && (
          <aside className="absolute left-[clamp(26px,3.4vw,68px)] top-1/2 -translate-y-1/2 w-[clamp(215px,15.2vw,295px)]">
            <div className="flex items-center gap-3">
              <CometGlyph className="h-10 w-10 shrink-0" />
              <span className="text-[10px] font-medium tracking-[0.36em] text-[#e7c07a]/65">
                BİR IŞIK YOLCULUĞU
              </span>
            </div>

            <h1 className="font-display gold-text mt-5 text-[clamp(30px,2.5vw,48px)] font-bold leading-[0.98] tracking-[0.11em]">
              KUYRUK
              <br />
              YILDIZI
            </h1>

            <div className="panel-rule my-6 h-px w-full" />

            <p className="text-[12.5px] leading-[1.85] tracking-wide text-[#d8e4f2]/60">
              Gökyüzüne düşen yıldız çekirdeklerini topla.
              <br />
              Işıktan kuyruğuna çarpma.
            </p>

            <div className="mt-7 space-y-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#a9eaff]/25 bg-[#a9eaff]/[0.07]">
                  <StarIcon color="#a9eaff" className="h-3.5 w-3.5" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.16em] text-[#c8f0ff]">
                    YILDIZ ÇEKİRDEĞİ
                  </div>
                  <div className="text-[10.5px] text-[#d8e4f2]/45">
                    Hızlı topla, zinciri büyüt
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#ffbfd8]/25 bg-[#ffbfd8]/[0.07]">
                  <StarIcon color="#ffbfd8" className="h-3.5 w-3.5" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold tracking-[0.16em] text-[#ffd5e6]">
                    SÜPERNOVA
                  </div>
                  <div className="text-[10.5px] text-[#d8e4f2]/45">
                    Her 5 yıldızda bir · ×3 puan
                  </div>
                </div>
              </div>
            </div>

            {hud.state === 'menu' && (
              <div className="animate-breathe mt-9 rounded-sm border border-[#e7c07a]/30 bg-[#e7c07a]/[0.06] px-5 py-4">
                <div className="text-[9.5px] tracking-[0.34em] text-[#ffe6b0]/70">
                  BAŞLAMAK İÇİN
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <span className="keycap">↑</span>
                  <span className="keycap">↓</span>
                  <span className="keycap">←</span>
                  <span className="keycap">→</span>
                  <span className="mx-1 text-[10px] text-[#e7c07a]/50">/</span>
                  <span className="keycap">WASD</span>
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Right HUD panel (desktop) */}
        {!compact && (
          <aside className="absolute right-[clamp(26px,3.4vw,68px)] top-1/2 -translate-y-1/2 w-[clamp(195px,13.8vw,270px)] text-right">
            <div className="text-[10px] font-medium tracking-[0.42em] text-[#e7c07a]/60">
              PUAN
            </div>
            <div className="font-display gold-text tabular-nums mt-1 text-[clamp(46px,4vw,76px)] font-bold leading-none">
              {hud.score.toLocaleString('tr-TR')}
            </div>
            <div className="mt-3 text-[11px] tracking-[0.18em] text-[#d8e4f2]/45">
              EN İYİ{' '}
              <span className="font-display tabular-nums text-[14px] text-[#ffe6b0]/85">
                {hud.best.toLocaleString('tr-TR')}
              </span>
            </div>

            <div className="panel-rule my-7 h-px w-full" />

            <div className="flex items-baseline justify-between">
              <span className="text-[9.5px] tracking-[0.34em] text-[#e7c07a]/55">ZİNCİR</span>
              <span
                className={`font-display tabular-nums text-[24px] leading-none transition-colors duration-300 ${
                  hud.combo > 2 ? 'text-[#ffe6a3]' : 'text-[#e7c07a]/40'
                }`}
              >
                {hud.combo > 0 ? `×${hud.combo}` : '—'}
              </span>
            </div>
            <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                ref={comboBarRef}
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#ff9b4a] to-[#fff0c0]"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>

            <div className="mt-8">
              <div className="text-[9.5px] tracking-[0.34em] text-[#e7c07a]/55">
                EVREN {roman}
              </div>
              <div className="font-display mt-1.5 text-[13px] tracking-[0.2em] text-[#f6dfb2]/85">
                {hud.stageName}
              </div>
              <div className="mt-3.5 flex justify-end gap-2.5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className={`h-2 w-2 rotate-45 border transition-all duration-300 ${
                      i < pips
                        ? 'border-[#ffe6b0] bg-[#ffd584] shadow-[0_0_8px_rgba(255,213,132,0.7)]'
                        : 'border-[#e7c07a]/30 bg-transparent'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="mt-9 flex justify-end gap-2.5">
              <IconButton label="Sesi aç / kapat (M)" onClick={() => engineRef.current?.toggleMute()}>
                {hud.muted ? (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M22 9l-6 6M16 9l6 6" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
                  </svg>
                )}
              </IconButton>
              <IconButton label="Duraklat / devam et (P)" onClick={() => engineRef.current?.togglePause()}>
                {hud.state === 'paused' ? (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                  </svg>
                )}
              </IconButton>
            </div>
          </aside>
        )}

        {/* Compact top bar (narrow screens) */}
        {compact && (
          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <CometGlyph className="h-7 w-7" />
              <div className="font-display gold-text text-[15px] font-bold tracking-[0.14em]">
                KUYRUKYILDIZI
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-[8px] tracking-[0.3em] text-[#e7c07a]/60">PUAN</div>
                <div className="font-display gold-text tabular-nums text-[22px] leading-none">
                  {hud.score}
                </div>
              </div>
              <div className="flex gap-1.5">
                <IconButton label="Ses" onClick={() => engineRef.current?.toggleMute()}>
                  <span className="text-xs">{hud.muted ? '✕' : '♪'}</span>
                </IconButton>
                <IconButton label="Duraklat" onClick={() => engineRef.current?.togglePause()}>
                  <span className="text-xs">{hud.state === 'paused' ? '▶' : '❚❚'}</span>
                </IconButton>
              </div>
            </div>
          </div>
        )}

        {/* Stage evolution banner */}
        {hud.banner && (
          <div
            key={hud.banner}
            className="animate-banner absolute left-1/2 top-[11%] z-20 whitespace-nowrap text-center"
          >
            <div className="text-[9px] tracking-[0.45em] text-[#ffe6b0]/60">YENİ EVREN</div>
            <div className="font-display gold-text mt-1 text-[clamp(18px,2vw,28px)] font-semibold tracking-[0.34em]">
              {hud.banner}
            </div>
          </div>
        )}

        {/* Bottom hint / start prompt */}
        {hud.state === 'menu' && (
          <div className="animate-breathe absolute bottom-[clamp(22px,3.2vh,40px)] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#e7c07a]/30 bg-[#0a1322]/80 px-6 py-2.5 text-[10px] font-medium tracking-[0.28em] text-[#ffe6b0] shadow-[0_0_30px_rgba(231,192,122,0.12)]">
            ✦ &nbsp; BAŞLAMAK İÇİN YÖN TUŞLARINDAN BİRİNE BAS &nbsp; ✦
          </div>
        )}
        {hud.state === 'playing' && (
          <div className="absolute bottom-[clamp(14px,2.2vh,28px)] left-1/2 -translate-x-1/2 flex items-center gap-3 whitespace-nowrap text-[9.5px] tracking-[0.22em] text-[#e7c07a]/45">
            {!compact && (
              <>
                <span className="flex items-center gap-1.5">
                  <span className="keycap">WASD</span>
                  <span>/</span>
                  <span className="keycap">↑↓←→</span>
                  <span>YÖN</span>
                </span>
                <span className="h-3 w-px bg-[#e7c07a]/20" />
                <span>
                  <span className="keycap">P</span> DURAKLAT
                </span>
                <span className="h-3 w-px bg-[#e7c07a]/20" />
                <span>
                  <span className="keycap">M</span> SES
                </span>
              </>
            )}
            {compact && <span>YÖNLENDİRMEK İÇİN KAYDIR</span>}
          </div>
        )}

        {/* Pause overlay */}
        {hud.state === 'paused' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#040710]/55 backdrop-blur-[3px]">
            <div className="glass-card animate-float-up px-12 py-9 text-center">
              <div className="text-[10px] tracking-[0.42em] text-[#e7c07a]/60">YILDIZLAR BEKLİYOR</div>
              <h2 className="font-display gold-text mt-3 text-[36px] font-semibold tracking-[0.2em]">
                DURAKLATILDI
              </h2>
              <div className="panel-rule my-6 h-px w-full" />
              <div className="text-[11px] tracking-[0.2em] text-[#d8e4f2]/60">
                Devam etmek için <span className="keycap">P</span> veya <span className="keycap">BOŞLUK</span>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="pointer-events-auto mt-6 rounded-sm border border-[#e7c07a]/45 bg-[#e7c07a]/10 px-8 py-2.5 font-display text-[12px] tracking-[0.28em] text-[#ffe6b0] transition-all hover:bg-[#e7c07a]/20 active:scale-95"
              >
                DEVAM ET
              </button>
            </div>
          </div>
        )}

        {/* Game over overlay */}
        {hud.state === 'dead' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#040710]/65 backdrop-blur-[4px]">
            <div className="glass-card animate-float-up w-[min(440px,90vw)] rounded-sm px-8 py-8 text-center sm:px-10">
              <div className="flex justify-center">
                <CometGlyph className="h-10 w-10 opacity-75" />
              </div>
              <div className="mt-2 text-[9.5px] tracking-[0.42em] text-[#ff9b7a]/75">
                YOLCULUK TAMAMLANDI
              </div>
              <h2 className="font-display gold-text mt-2 text-[clamp(28px,3vw,42px)] font-bold tracking-[0.18em]">
                IŞIK SÖNDÜ
              </h2>

              {hud.isNewRecord && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-sm border border-[#ffd584]/40 bg-[#ffd584]/10 px-3 py-1 text-[9.5px] tracking-[0.28em] text-[#ffe6b0]">
                  ✦ YENİ REKOR ✦
                </div>
              )}

              <div className="panel-rule my-6 h-px w-full" />

              <div className="text-[9.5px] tracking-[0.42em] text-[#e7c07a]/55">PUAN</div>
              <div className="font-display gold-text tabular-nums mt-0.5 text-[62px] font-bold leading-none">
                {hud.score.toLocaleString('tr-TR')}
              </div>
              <div className="mt-2 text-[11px] tracking-[0.14em] text-[#d8e4f2]/45">
                EN İYİ{' '}
                <span className="font-display tabular-nums text-[13px] text-[#ffe6b0]/85">
                  {hud.best.toLocaleString('tr-TR')}
                </span>
              </div>

              <div className="mt-7 grid grid-cols-4 gap-1 border-y border-[#e7c07a]/15 py-4">
                <Stat label="UZUNLUK" value={hud.length} />
                <Stat label="YILDIZ" value={hud.stars} />
                <Stat label="SÜRE" value={formatTime(hud.elapsed)} />
                <Stat label="ZİNCİR" value={hud.bestCombo > 0 ? `×${hud.bestCombo}` : '—'} />
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.startGame('right')}
                className="pointer-events-auto mt-7 w-full rounded-sm border border-[#e7c07a]/50 bg-gradient-to-b from-[#e7c07a]/20 to-[#e7c07a]/[0.06] py-3 font-display text-[13px] font-semibold tracking-[0.3em] text-[#fff1cf] shadow-[0_0_28px_rgba(231,192,122,0.12)] transition-all duration-200 hover:border-[#ffe6b0]/80 hover:from-[#e7c07a]/30 hover:shadow-[0_0_36px_rgba(231,192,122,0.25)] active:scale-[0.98]"
              >
                YENİDEN BAŞLA
              </button>
              <div className="mt-4 text-[9px] tracking-[0.24em] text-[#e7c07a]/45">
                HERHANGİ BİR TUŞLA YENİDEN BAŞLA
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
