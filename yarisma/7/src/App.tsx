import { useEffect, useRef, useState } from 'react';
import { AudioEngine } from '@/game/audio';
import { COMBO_WINDOW, GRID_W, levelName, paletteFor, type Vec } from '@/game/config';
import {
  createGame,
  queueDir,
  resetAttract,
  starsToNext,
  startGame,
  update,
} from '@/game/engine';
import { computeView, Renderer, type View } from '@/game/render';
import { Hud, type HudSnapshot } from '@/ui/Hud';
import { GameOverScreen, PauseScreen, TitleScreen } from '@/ui/Screens';

const BEST_KEY = 'yildiz-yilani.best';
const MUTE_KEY = 'yildiz-yilani.muted.v1';

function readBest(): number {
  try {
    const v = parseInt(localStorage.getItem(BEST_KEY) ?? '0', 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeBest(v: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* storage may be blocked */
  }
}

function writeMuted(v: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, v ? '1' : '0');
  } catch {
    /* storage may be blocked */
  }
}

const KEY_DIRS: Record<string, Vec> = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

interface Controls {
  start: () => void;
  restart: () => void;
  resume: () => void;
  toggleMute: () => void;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controlsRef = useRef<Controls | null>(null);
  const mutedInit = useRef<boolean>(readMuted());
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new Renderer(canvas);
    const game = createGame(readBest());
    const audio = new AudioEngine(mutedInit.current);
    let muted = mutedInit.current;

    let view: View = computeView(canvas, window.innerWidth, window.innerHeight);
    let raf = 0;
    let last = performance.now();
    let tSec = 0;
    let hudAt = 0;
    let hudKey = '';
    let alive = true;
    let pendingBest = -1;

    const syncHud = (): void => {
      const ratio = Math.max(0, Math.min(1, game.comboTimer / COMBO_WINDOW));
      const snap: HudSnapshot = {
        phase: game.phase,
        score: game.score,
        best: game.best,
        level: game.level,
        levelName: levelName(game.level),
        combo: game.combo,
        comboRatio: ratio,
        eaten: game.eaten,
        elapsed: game.elapsed,
        reason: game.deathReason,
        newRecord: game.newRecord,
        starsToNext: starsToNext(game),
        muted,
      };
      const key = [
        snap.phase,
        snap.score,
        snap.best,
        snap.level,
        snap.combo,
        Math.round(ratio * 24),
        snap.eaten,
        Math.floor(game.elapsed),
        snap.reason,
        snap.newRecord,
        snap.starsToNext,
        muted,
      ].join('|');
      if (key !== hudKey) {
        hudKey = key;
        setHud(snap);
      }
    };

    const panFor = (pos?: Vec): number => (pos ? ((pos.x + 0.5) / GRID_W) * 1.5 - 0.75 : 0);

    /* ── flow control ───────────────────────────────────────────────── */

    const begin = (dir?: Vec): void => {
      audio.unlock();
      startGame(game, dir);
      renderer.reset();
      audio.setIntensity(1);
      audio.setDuck('play');
      syncHud();
    };

    const pause = (): void => {
      if (game.phase !== 'playing') return;
      game.phase = 'paused';
      audio.setDuck('pause');
      audio.sfx('pause');
      syncHud();
    };

    const resume = (): void => {
      if (game.phase !== 'paused') return;
      game.phase = 'playing';
      audio.setDuck('play');
      audio.sfx('resume');
      syncHud();
    };

    const toTitle = (): void => {
      resetAttract(game);
      renderer.reset();
      audio.setIntensity(0);
      audio.setDuck('title');
      syncHud();
    };

    const toggleMute = (): void => {
      muted = !muted;
      audio.unlock();
      audio.setMuted(muted);
      writeMuted(muted);
      syncHud();
    };

    /* ── keyboard ───────────────────────────────────────────────────── */

    const onKeyDown = (e: KeyboardEvent): void => {
      const code = e.code;
      const dir = KEY_DIRS[code];
      if (dir) e.preventDefault();
      if (e.repeat) return;

      if (code === 'KeyM') {
        e.preventDefault();
        toggleMute();
        return;
      }

      const phase = game.phase;

      if (dir) {
        if (phase === 'title') begin(dir);
        else if (phase === 'playing') {
          audio.unlock();
          queueDir(game, dir);
        } else if (phase === 'paused') {
          resume();
          queueDir(game, dir);
        } else if (phase === 'gameover' && game.gameoverAge > 0.2) {
          begin(dir);
        } else if (phase === 'gameover') {
          audio.unlock();
        }
        return;
      }

      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
        e.preventDefault();
        if (phase === 'title') begin();
        else if (phase === 'paused') resume();
        else if (phase === 'gameover') {
          if (game.gameoverAge > 0.2) begin();
          else audio.unlock();
        }
        return;
      }

      if (code === 'KeyR') {
        e.preventDefault();
        if (phase === 'title') begin();
        else if (phase === 'gameover') {
          if (game.gameoverAge > 0.2) begin();
          else audio.unlock();
        }
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        if (phase === 'playing') pause();
        else if (phase === 'paused') resume();
        else if (phase === 'gameover') toTitle();
      }
    };

    const onBlur = (): void => pause();
    const onVisibility = (): void => {
      if (document.hidden) pause();
    };

    /* ── frame loop ─────────────────────────────────────────────────── */

    const loop = (now: number): void => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);

      let dt = (now - last) / 1000;
      last = now;
      if (!(dt > 0)) dt = 0;
      if (dt > 0.05) dt = 0.05;
      tSec += dt;

      view = computeView(canvas, window.innerWidth, window.innerHeight, game.phase === 'title');
      update(game, dt);

      const events = game.events;
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        renderer.handleEvent(ev, game);
        switch (ev.type) {
          case 'start':
            audio.startMusic();
            audio.setDuck('play');
            audio.setIntensity(1);
            audio.sfx('start');
            break;
          case 'eat':
            audio.sfx('eat', { combo: ev.combo });
            break;
          case 'cometSpawn':
            audio.sfx('cometSpawn', { pan: panFor(ev.pos) });
            break;
          case 'cometEat':
            audio.sfx('cometEat');
            break;
          case 'levelup':
            audio.setIntensity(game.level);
            audio.sfx('levelup');
            break;
          case 'death':
            audio.setDuck('dead');
            audio.sfx('death');
            if (game.best > readBest()) writeBest(game.best);
            break;
          case 'comboEnd':
            audio.sfx('comboEnd');
            break;
          case 'gameover':
            audio.setDuck('over');
            if (game.newRecord) audio.sfx('newRecord');
            break;
          default:
            break;
        }
      }
      events.length = 0;

      if (game.best !== pendingBest) {
        pendingBest = game.best;
        if (game.best > 0) writeBest(game.best);
      }

      renderer.draw(game, view, dt, tSec);

      if (now - hudAt > 60) {
        hudAt = now;
        syncHud();
      }
    };

    controlsRef.current = {
      start: () => begin(),
      restart: () => begin(),
      resume: () => resume(),
      toggleMute: () => toggleMute(),
    };

    if (import.meta.env.DEV) {
      (window as unknown as { __yildiz?: unknown }).__yildiz = {
        game,
        renderer,
        audio,
        begin,
        pause,
        resume,
        toTitle,
      };
    }

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    syncHud();
    last = performance.now();
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      audio.dispose();
      renderer.dispose();
      controlsRef.current = null;
    };
  }, []);

  const accent = paletteFor(hud?.level ?? 1).accent;
  const accent2 = paletteFor(hud?.level ?? 1).accent2;

  return (
    <div
      data-hud-phase={hud?.phase ?? 'title'}
      className="relative h-dvh w-full select-none overflow-hidden bg-[#03051a] font-sans text-white"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full"
        role="img"
        aria-label="Yıldız Yılanı oyun alanı"
      />

      {hud && (
        <Hud snap={hud} accent={accent} onToggleMute={() => controlsRef.current?.toggleMute()} />
      )}

      {hud && (
        <span className="sr-only" data-hud-score aria-live="off">
          {hud.score}
        </span>
      )}

      {hud?.phase === 'title' && (
        <TitleScreen best={hud.best} onStart={() => controlsRef.current?.start()} />
      )}

      {hud?.phase === 'paused' && (
        <PauseScreen
          score={hud.score}
          accent={accent}
          onResume={() => controlsRef.current?.resume()}
        />
      )}

      {hud?.phase === 'gameover' && (
        <GameOverScreen
          snap={hud}
          accent={accent}
          accent2={accent2}
          onRestart={() => controlsRef.current?.restart()}
        />
      )}
    </div>
  );
}
