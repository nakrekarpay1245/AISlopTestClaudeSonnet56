import { useCallback, useEffect, useRef, useState } from "react";
import Hud from "./components/Hud";
import {
  CountdownOverlay,
  GameOverScreen,
  PauseScreen,
  TitleScreen,
} from "./components/Overlays";
import { audio } from "./game/audio";
import { SnakeGame } from "./game/engine";
import { Renderer } from "./game/renderer";
import type { Dir, FoodKind } from "./game/types";

const BEST_KEY = "yanilan-loop-best";

function loadBest(): number {
  try {
    const v = window.localStorage.getItem(BEST_KEY);
    return v ? parseInt(v, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

function saveBest(v: number) {
  try {
    window.localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* storage unavailable */
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const gameRef = useRef<SnakeGame | null>(null);
  const accRef = useRef(0);
  const lastTimeRef = useRef(0);
  const rafRef = useRef(0);
  const countdownRef = useRef(3);
  const causeRef = useRef("");
  const hudRef = useRef({
    shift: 0,
    shiftCd: false,
    score: 0,
    combo: 0,
    mult: 1,
    len: 3,
    dirty: true,
  });

  const [phase, setPhase] = useState<"title" | "countdown" | "playing" | "paused" | "dead">("title");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [level, setLevel] = useState(1);
  const [combo, setCombo] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [length, setLength] = useState(3);
  const [shiftCharge, setShiftCharge] = useState(0);
  const [shiftCooldown, setShiftCooldown] = useState(false);
  const [muted, setMuted] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [isNewBest, setIsNewBest] = useState(false);
  const [cause, setCause] = useState("");
  const [showGrid, setShowGrid] = useState(true);

  // ---- boot -------------------------------------------------------------
  useEffect(() => {
    const g = new SnakeGame(Date.now());
    g.setBest(loadBest());
    gameRef.current = g;

    g.onEat = (kind: FoodKind) => {
      if (kind === "ember") audio.eat();
      else if (kind === "void") audio.crash();
      else audio.eatSpecial();
    };
    g.onLevel = (lvl: number) => {
      audio.levelUp();
      setLevel(lvl);
    };
    g.onShift = () => {
      audio.shift();
    };
    g.onDeath = () => {
      audio.crash();
      audio.gameOver();
      const s = g.state;
      const prevBest = s.best;
      if (s.score > prevBest) {
        s.best = s.score;
        saveBest(s.score);
        setIsNewBest(true);
      } else {
        setIsNewBest(false);
      }
      setBest(s.best);
      setScore(s.score);
      setLength(s.snake.length);
      setCombo(s.combo);
      setMultiplier(s.multiplier);
      setCause(
        s.crashDir === "up" || s.crashDir === "down"
          ? "Dikey duvara çarptın."
          : "Yatay duvara çarptın.",
      );
      causeRef.current = s.crashDir;
      setPhase("dead");
    };

    if (canvasRef.current) {
      rendererRef.current = new Renderer(canvasRef.current);
      rendererRef.current.resize();
    }

    // Expose the live game for automated testing / debugging.
    (window as unknown as { __game: SnakeGame }).__game = g;

    const onResize = () => rendererRef.current?.resize();
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(onResize);
    if (wrapRef.current) ro.observe(wrapRef.current);

    return () => {
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // ---- audio unlock -----------------------------------------------------
  const unlock = useCallback(async () => {
    await audio.init();
    audio.startMusic();
  }, []);

  // ---- main loop --------------------------------------------------------
  useEffect(() => {
    const loop = (now: number) => {
      rafRef.current = requestAnimationFrame(loop);
      const g = gameRef.current;
      const r = rendererRef.current;
      if (!g || !r) return;

      const t = now / 1000;
      if (lastTimeRef.current === 0) lastTimeRef.current = now;
      let dt = (now - lastTimeRef.current) / 1000;
      lastTimeRef.current = now;
      if (dt > 0.25) dt = 0.25;

      const s = g.state;

      // countdown handling
      if (s.phase === "countdown") {
        accRef.current += dt * 1000;
        const remain = 1000 - accRef.current;
        if (remain <= 0) {
          accRef.current = 0;
          countdownRef.current -= 1;
          if (countdownRef.current <= 0) {
            s.phase = "playing";
            countdownRef.current = 3;
            setPhase("playing");
            audio.countdownGo();
          } else {
            setCountdown(countdownRef.current);
            audio.countdown();
          }
        }
      } else if (s.phase === "playing") {
        accRef.current += dt * 1000;
        const step = s.speedMs;
        let guard = 0;
        while (accRef.current >= step && guard < 4) {
          accRef.current -= step;
          g.tick();
          guard++;
          if (g.state.phase !== "playing") break;
        }
      } else {
        accRef.current = 0;
      }

      g.updateEffects(dt);

      // HUD sync — only push React state when a value actually changed,
      // otherwise the whole tree re-renders 60 times a second.
      const h = hudRef.current;
      if (
        h.score !== s.score ||
        h.combo !== s.combo ||
        h.mult !== s.multiplier ||
        h.len !== s.snake.length ||
        h.shift !== s.shiftCharge ||
        h.shiftCd !== (s.shiftCooldown > 0)
      ) {
        h.score = s.score;
        h.combo = s.combo;
        h.mult = s.multiplier;
        h.len = s.snake.length;
        h.shift = s.shiftCharge;
        h.shiftCd = s.shiftCooldown > 0;
        setShiftCharge(s.shiftCharge);
        setShiftCooldown(s.shiftCooldown > 0);
        setScore(s.score);
        setCombo(s.combo);
        setMultiplier(s.multiplier);
        setLength(s.snake.length);
      }

      // music intensity follows progress
      const intensity = Math.min(1, s.score / 900 + (s.level - 1) * 0.16);
      audio.setIntensity(intensity);

      r.render(g, { time: t, showGrid });
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [showGrid]);

  // ---- actions ----------------------------------------------------------
  const startGame = useCallback(async () => {
    const g = gameRef.current;
    if (!g) return;
    await unlock();
    g.start();
    g.state.phase = "playing";
    countdownRef.current = 3;
    accRef.current = 0;
    setCountdown(3);
    setPhase("playing");
    setScore(0);
    setCombo(0);
    setMultiplier(1);
    setLength(g.state.snake.length);
    setLevel(1);
    setIsNewBest(false);
    setCause("");
    audio.start();
  }, [unlock]);

  const restart = useCallback(async () => {
    await startGame();
  }, [startGame]);

  const togglePause = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    if (g.state.phase === "playing") {
      g.state.phase = "paused";
      setPhase("paused");
    } else if (g.state.phase === "paused") {
      g.state.phase = "playing";
      setPhase("playing");
      audio.uiBlip();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const m = !audio.isMuted();
    audio.setMuted(m);
    setMuted(m);
  }, []);

  const toggleGrid = useCallback(() => {
    setShowGrid((v) => !v);
  }, []);

  // ---- input ------------------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (!g) return;
      const k = e.key.toLowerCase();

      if (k === "m") {
        e.preventDefault();
        toggleMute();
        return;
      }
      if (k === "g") {
        e.preventDefault();
        toggleGrid();
        return;
      }

      if (g.state.phase === "title") {
        if (k === "enter" || k === " " || k === "spacebar") {
          e.preventDefault();
          void startGame();
        }
        return;
      }

      if (g.state.phase === "dead") {
        if (
          k === "enter" ||
          k === " " ||
          k === "spacebar" ||
          k === "r"
        ) {
          e.preventDefault();
          void restart();
        }
        return;
      }

      if (k === "p" || k === "escape") {
        e.preventDefault();
        togglePause();
        return;
      }
      if (k === "r") {
        e.preventDefault();
        void restart();
        return;
      }

      if (g.state.phase === "paused") {
        if (k === " " || k === "spacebar") {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      // steering
      let dir: Dir | null = null;
      switch (k) {
        case "arrowup":
        case "w":
          dir = "up";
          break;
        case "arrowdown":
        case "s":
          dir = "down";
          break;
        case "arrowleft":
        case "a":
          dir = "left";
          break;
        case "arrowright":
        case "d":
          dir = "right";
          break;
        case " ":
        case "spacebar":
          e.preventDefault();
          g.requestShift();
          return;
        default:
          return;
      }
      e.preventDefault();
      if (dir) {
        const before = g.state.dir;
        g.steer(dir);
        if (g.state.queuedDirs.length || before !== dir) audio.turn();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [startGame, restart, togglePause, toggleMute, toggleGrid]);

  // pause when the tab loses focus
  useEffect(() => {
    const onBlur = () => {
      const g = gameRef.current;
      if (g && g.state.phase === "playing") {
        g.state.phase = "paused";
        setPhase("paused");
      }
    };
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, []);

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#03040a] font-sans text-cyan-50"
      onPointerDown={unlock}
    >
      <Hud
        score={score}
        best={best}
        level={level}
        combo={combo}
        multiplier={multiplier}
        length={length}
        shiftCharge={shiftCharge}
        shiftCooldown={shiftCooldown}
        muted={muted}
        onToggleMute={toggleMute}
        onRestart={() => void restart()}
        onPause={togglePause}
      />

      <main
        ref={wrapRef}
        className="relative min-h-0 flex-1 overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          style={{ imageRendering: "auto" }}
        />

        {/* in-world banner */}
        {phase === "playing" && gameRef.current?.state.message && (
          <div className="pointer-events-none absolute left-1/2 top-6 z-20 -translate-x-1/2">
            <div className="animate-[cdpop_.4s_ease-out] rounded-full border border-cyan-300/30 bg-cyan-400/[0.07] px-6 py-2 font-display text-lg font-bold uppercase tracking-[0.35em] text-cyan-100 [text-shadow:0_0_22px_rgba(103,232,249,.7)] backdrop-blur-sm">
              {gameRef.current.state.message}
            </div>
          </div>
        )}

        {/* combo indicator */}
        {phase === "playing" && combo >= 3 && (
          <div className="pointer-events-none absolute right-4 top-4 z-20 text-right">
            <div
              className="font-display text-4xl font-black leading-none tabular-nums text-[#ff8ad8] [text-shadow:0_0_26px_rgba(255,138,216,.8)]"
              style={{ transform: `scale(${1 + Math.min(combo, 12) * 0.02})` }}
            >
              ×{multiplier.toFixed(1)}
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-fuchsia-200/60">
              {combo} seri
            </div>
          </div>
        )}

        {phase === "countdown" && <CountdownOverlay value={countdown} />}
        {phase === "title" && (
          <TitleScreen best={best} onStart={() => void startGame()} />
        )}
        {phase === "paused" && (
          <PauseScreen onResume={togglePause} onRestart={() => void restart()} />
        )}
        {phase === "dead" && (
          <GameOverScreen
            score={score}
            best={best}
            length={length}
            level={level}
            isNewBest={isNewBest}
            cause={cause}
            onRestart={() => void restart()}
          />
        )}
      </main>
    </div>
  );
}
