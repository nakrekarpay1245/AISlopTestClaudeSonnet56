import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameOverOverlay } from './components/GameOverOverlay';
import { HUD } from './components/HUD';
import { PauseOverlay } from './components/PauseOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import {
  buildHudSnapshot,
  createInitialGameState,
  queueDirection,
  startNewRun,
  updateGameState,
} from './game/engine';
import { createDustMotes, renderGame, updateDustMotes } from './game/renderer';
import { Direction, GameMode, GameState, HudSnapshot } from './types/game';

function keyToDirection(code: string, key: string): Direction | null {
  switch (code) {
    case 'ArrowUp':
    case 'KeyW':
      return 'UP';
    case 'ArrowDown':
    case 'KeyS':
      return 'DOWN';
    case 'ArrowLeft':
    case 'KeyA':
      return 'LEFT';
    case 'ArrowRight':
    case 'KeyD':
      return 'RIGHT';
    default: {
      const k = key.toLowerCase();
      if (k === 'w') return 'UP';
      if (k === 's') return 'DOWN';
      if (k === 'a') return 'LEFT';
      if (k === 'd') return 'RIGHT';
      return null;
    }
  }
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState>(createInitialGameState('TITLE', 'KILN'));
  const motesRef = useRef(createDustMotes(44));
  const gameOverTimerRef = useRef<number | null>(null);
  const crashWallTimeRef = useRef<number>(0);
  const [hud, setHud] = useState<HudSnapshot>(() => buildHudSnapshot(stateRef.current));
  const [showGameOverCard, setShowGameOverCard] = useState(false);
  const [muted, setMuted] = useState(false);

  const syncHudImmediate = useCallback(() => {
    setHud(buildHudSnapshot(stateRef.current));
  }, []);

  const handleStart = useCallback(
    (overrideMode?: GameMode) => {
      if (gameOverTimerRef.current !== null) {
        window.clearTimeout(gameOverTimerRef.current);
        gameOverTimerRef.current = null;
      }
      const next = startNewRun(stateRef.current, overrideMode);
      stateRef.current = next;
      setShowGameOverCard(false);
      setHud(buildHudSnapshot(next));
    },
    []
  );

  const handleSelectMode = useCallback(
    (mode: GameMode) => {
      stateRef.current.mode = mode;
      syncHudImmediate();
    },
    [syncHudImmediate]
  );

  const handleTogglePause = useCallback(() => {
    const st = stateRef.current;
    if (st.phase === 'PLAYING') {
      st.phase = 'PAUSED';
      st.isSurging = false;
      soundEngine.syncState('PAUSED', st.stageIndex, st.combo, false);
      syncHudImmediate();
    } else if (st.phase === 'PAUSED') {
      st.phase = 'PLAYING';
      soundEngine.syncState('PLAYING', st.stageIndex, st.combo, st.isSurging);
      syncHudImmediate();
    }
  }, [syncHudImmediate]);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  // Main requestAnimationFrame game + render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cssW = window.innerWidth;
    let cssH = window.innerHeight;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = window.innerWidth;
      cssH = window.innerHeight;
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    let rafId = 0;
    let lastTime = performance.now();
    let lastHudSync = 0;
    let prevPhase = stateRef.current.phase;

    const frame = (now: number) => {
      const dtMs = Math.min(50, Math.max(0, now - lastTime));
      lastTime = now;

      const state = stateRef.current;
      updateGameState(state, dtMs);
      updateDustMotes(motesRef.current, dtMs / 1000);

      renderGame(ctx, state, motesRef.current, cssW, cssH, now / 1000);

      // Detect transition to GAMEOVER to display overlay after brief shatter moment
      if (state.phase === 'GAMEOVER' && prevPhase !== 'GAMEOVER') {
        crashWallTimeRef.current = performance.now();
        syncHudImmediate();
        gameOverTimerRef.current = window.setTimeout(() => {
          gameOverTimerRef.current = null;
          if (stateRef.current.phase === 'GAMEOVER') {
            setShowGameOverCard(true);
          }
        }, 320);
      } else if (now - lastHudSync > 65 || state.phase !== prevPhase) {
        lastHudSync = now;
        syncHudImmediate();
      }
      prevPhase = state.phase;

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [syncHudImmediate]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();

      if (e.code === 'KeyM') {
        e.preventDefault();
        const nextMuted = soundEngine.toggleMute();
        setMuted(nextMuted);
        return;
      }

      const st = stateRef.current;
      const dir = keyToDirection(e.code, e.key);

      if (
        dir ||
        e.code === 'Space' ||
        e.code === 'Enter' ||
        e.code === 'Escape' ||
        e.code === 'KeyP' ||
        e.code === 'KeyR'
      ) {
        e.preventDefault();
      }

      if (st.phase === 'TITLE') {
        if (e.code === 'Space' || e.code === 'Enter' || dir) {
          handleStart();
          if (dir) {
            queueDirection(stateRef.current, dir);
          }
        }
        return;
      }

      if (st.phase === 'PLAYING') {
        if (dir) {
          queueDirection(st, dir);
          return;
        }
        if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          st.isSurging = true;
          return;
        }
        if (e.code === 'KeyP' || e.code === 'Escape') {
          handleTogglePause();
          return;
        }
        if (e.code === 'KeyR' && !e.repeat) {
          handleStart();
          return;
        }
        return;
      }

      if (st.phase === 'PAUSED') {
        if (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'Space') {
          handleTogglePause();
        } else if (e.code === 'KeyR') {
          handleStart();
        }
        return;
      }

      if (st.phase === 'GAMEOVER') {
        if (e.repeat) return;
        const sinceCrash = performance.now() - crashWallTimeRef.current;
        if (sinceCrash < 120) return;

        if (e.code === 'Space' || e.code === 'KeyR' || e.code === 'Enter') {
          handleStart();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        stateRef.current.isSurging = false;
      }
    };

    const onBlur = () => {
      stateRef.current.isSurging = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleStart, handleTogglePause]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#090b0e]">
      <canvas ref={canvasRef} className="block h-full w-full" />

      <HUD
        hud={hud}
        muted={muted}
        onToggleMute={handleToggleMute}
        onTogglePause={handleTogglePause}
      />

      {hud.phase === 'TITLE' && (
        <TitleOverlay
          mode={hud.mode}
          bestScore={hud.bestScore}
          onSelectMode={handleSelectMode}
          onStart={() => handleStart()}
        />
      )}

      {hud.phase === 'PAUSED' && (
        <PauseOverlay onResume={handleTogglePause} onRestart={() => handleStart()} />
      )}

      {hud.phase === 'GAMEOVER' && showGameOverCard && (
        <GameOverOverlay
          hud={hud}
          onRestart={() => handleStart()}
          onSelectMode={handleSelectMode}
        />
      )}
    </main>
  );
}

export default App;
