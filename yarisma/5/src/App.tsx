import { useEffect, useRef, useState } from "react";
import { INITIAL_SNAPSHOT, type GameSnapshot } from "./game/types";
import { SnakeEngine } from "./game/SnakeEngine";

function formatScore(value: number) {
  return Math.floor(value).toString().padStart(6, "0");
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

function SerpentMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="60" cy="60" r="47" stroke="currentColor" strokeOpacity="0.18" />
      <path
        d="M82 30C69 14 42 15 29 31C13 50 23 80 47 88C68 95 91 80 89 59C87 41 68 31 53 39C39 47 39 65 50 72C59 78 72 73 73 64C74 56 66 51 60 55"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M78 26C82 22 89 23 92 28C95 33 92 39 87 41C82 43 76 39 76 34"
        fill="currentColor"
      />
      <circle cx="87" cy="29" r="1.8" fill="#17201c" />
      <path d="M93 34L103 31M93 34L103 38" stroke="#e4745b" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 9.5V14.5H8.5L13 18.5V5.5L8.5 9.5H5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {muted ? (
        <path d="M16 9L21 15M21 9L16 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      ) : (
        <>
          <path d="M16 9.2C17 10.1 17.5 11 17.5 12C17.5 13 17 13.9 16 14.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M18.2 6.8C20.7 8.6 21.2 11.2 18.2 17.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10H16M11.5 5.5L16 10L11.5 14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SnakeEngine | null>(null);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(INITIAL_SNAPSHOT);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new SnakeEngine(canvasRef.current, setSnapshot);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const start = () => engineRef.current?.start();
  const resume = () => engineRef.current?.resume();
  const toggleMute = () => engineRef.current?.toggleMute();

  const inMenu = snapshot.phase === "menu";
  const showRunHud = !inMenu;

  return (
    <main className={`game-shell phase-${snapshot.phase}`}>
      <canvas
        ref={canvasRef}
        className="game-canvas"
        aria-label="SUMI game board. Guide the serpent to the crimson sunseed."
      />

      <header className="topbar">
        <div className="brand">
          <SerpentMark className="brand-mark" />
          <div className="brand-type">
            <strong>SUMI</strong>
            <span>THE INK SERPENT</span>
          </div>
        </div>

        <div className={`score-hud ${showRunHud ? "is-visible" : ""}`}>
          <span className="hud-label">SCORE</span>
          <strong>{formatScore(snapshot.score)}</strong>
          <div className="flow-line" aria-hidden="true">
            <span style={{ transform: `scaleX(${snapshot.flow})` }} />
          </div>
          <small className={snapshot.multiplier > 1 ? "is-hot" : ""}>
            {snapshot.flow > 0 ? `FLOW  ×${snapshot.multiplier}` : "FLOW  ×1"}
          </small>
        </div>

        <div className="top-right">
          <div className={`run-stats ${showRunHud ? "is-visible" : ""}`}>
            <div>
              <span>BEST</span>
              <strong>{formatScore(snapshot.best)}</strong>
            </div>
            <div>
              <span>LENGTH</span>
              <strong>{snapshot.length.toString().padStart(2, "0")}</strong>
            </div>
          </div>
          <div className="utility-buttons">
            <button
              type="button"
              className="icon-button"
              onClick={toggleMute}
              aria-label={snapshot.muted ? "Turn sound on" : "Turn sound off"}
              title="Sound (M)"
            >
              <SoundIcon muted={snapshot.muted} />
            </button>
            {(snapshot.phase === "playing" || snapshot.phase === "paused") && (
              <button
                type="button"
                className="icon-button pause-button"
                onClick={() =>
                  snapshot.phase === "paused" ? resume() : engineRef.current?.pause()
                }
                aria-label={snapshot.phase === "paused" ? "Resume game" : "Pause game"}
                title="Pause (P)"
              >
                {snapshot.phase === "paused" ? (
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M8 5L19 12L8 19V5Z" fill="currentColor" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M8 6V18M16 6V18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      <footer className="bottombar">
        <div className="realm-readout">
          <span className="realm-number">0{snapshot.realm + 1}</span>
          <div>
            <small>CURRENT COIL</small>
            <strong>{snapshot.realmName}</strong>
          </div>
        </div>
        <div className="control-hint">
          <span><kbd>WASD</kbd> / <kbd>ARROWS</kbd> STEER</span>
          <i />
          <span><kbd>P</kbd> PAUSE</span>
          <i />
          <span><kbd>M</kbd> SOUND</span>
        </div>
        <div className="seed-count">
          <span>SUNSEEDS</span>
          <strong>{snapshot.eaten.toString().padStart(2, "0")}</strong>
        </div>
      </footer>

      {snapshot.phase === "menu" && (
        <section className="screen menu-screen" aria-label="Start menu">
          <div className="menu-panel">
            <div className="menu-sigil-wrap">
              <SerpentMark className="menu-sigil" />
              <span className="seal">墨</span>
            </div>
            <p className="eyebrow">AN INK-BRUSH ARCADE RITUAL</p>
            <h1>SUMI</h1>
            <p className="title-subtitle">THE INK SERPENT</p>
            <div className="ornament"><span /><i>◆</i><span /></div>
            <p className="menu-description">
              Eat the crimson sunseed. Grow your mark.<br />
              Avoid the walls and the path you leave behind.
            </p>
            <button type="button" className="primary-button" onClick={start}>
              <span>BEGIN THE COIL</span>
              <ArrowIcon />
            </button>
            <p className="press-hint">PRESS ENTER OR ANY DIRECTION</p>
            <div className="how-to">
              <div>
                <span>01 · STEER</span>
                <strong>Arrow keys / WASD</strong>
              </div>
              <div>
                <span>02 · DEVOUR</span>
                <strong>The crimson sunseed</strong>
              </div>
              <div>
                <span>03 · ENDURE</span>
                <strong>Don’t cross your coil</strong>
              </div>
            </div>
            {snapshot.best > 0 && (
              <p className="menu-best">PERSONAL BEST&nbsp;&nbsp; {formatScore(snapshot.best)}</p>
            )}
          </div>
        </section>
      )}

      {snapshot.phase === "paused" && (
        <section className="screen pause-screen" aria-label="Game paused">
          <div className="compact-panel">
            <p className="eyebrow">THE BRUSH IS STILL</p>
            <h2>Still waters.</h2>
            <p className="panel-copy">Your coil will wait for you.</p>
            <button type="button" className="primary-button" onClick={resume}>
              <span>RESUME</span>
              <ArrowIcon />
            </button>
            <button type="button" className="text-button" onClick={start}>
              RESTART RUN&nbsp;&nbsp; · &nbsp;&nbsp;R
            </button>
            <p className="press-hint">P / ESC / ENTER TO RESUME</p>
          </div>
        </section>
      )}

      {snapshot.phase === "gameover" && (
        <section className="screen gameover-screen" aria-label="Game over">
          <div className="compact-panel gameover-panel">
            <p className="eyebrow">THE INK SETTLES</p>
            {snapshot.isNewBest && <span className="new-best-seal">NEW BEST</span>}
            <h2>{snapshot.isNewBest ? "A new legend." : "The coil is complete."}</h2>
            <p className="panel-copy">
              {snapshot.isNewBest
                ? "The paper remembers your finest mark."
                : "Every ending leaves a mark. Begin another."}
            </p>
            <div className="final-score">
              <span>FINAL SCORE</span>
              <strong>{formatScore(snapshot.score)}</strong>
            </div>
            <div className="run-summary">
              <div>
                <span>LENGTH</span>
                <strong>{snapshot.length}</strong>
              </div>
              <div>
                <span>SUNSEEDS</span>
                <strong>{snapshot.eaten}</strong>
              </div>
              <div>
                <span>TIME</span>
                <strong>{formatTime(snapshot.elapsed)}</strong>
              </div>
            </div>
            <button type="button" className="primary-button" onClick={start}>
              <span>PAINT AGAIN</span>
              <ArrowIcon />
            </button>
            <p className="press-hint">PRESS ENTER OR SPACE FOR AN INSTANT RESTART</p>
          </div>
        </section>
      )}

      <p className="sr-only" aria-live="polite">
        {snapshot.phase === "gameover"
          ? `Run over. Score ${snapshot.score}. Press Enter to restart.`
          : snapshot.phase === "paused"
            ? "Game paused."
            : snapshot.phase === "playing"
              ? `Game running. Score ${snapshot.score}.`
              : "SUMI. Press Enter to begin."}
      </p>
    </main>
  );
}
