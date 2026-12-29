import { useEffect, useRef, useState } from "react";
import { GameController, type Snapshot } from "../game/controller";
import { Hud } from "./Hud";
import { ChapterToast, GameOverOverlay, HintPill, PauseOverlay, TitleOverlay } from "./Overlays";

const INITIAL: Snapshot = {
  phase: "title",
  score: 0,
  best: 0,
  eaten: 0,
  chain: 1,
  chainFrac: 0,
  stage: 0,
  stageGot: 0,
  stageNeed: 5,
  stageFinal: false,
  muted: false,
  newBest: false,
  bonusFrac: 0,
  hintVisible: false,
  toast: null,
};

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctrl = useRef<GameController | null>(null);
  const [snap, setSnap] = useState<Snapshot>(INITIAL);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const controller = new GameController(canvas, setSnap);
    ctrl.current = controller;
    controller.start();
    const env = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
    if (env?.DEV) {
      (window as unknown as { __ay?: GameController }).__ay = controller;
    }
    return () => {
      controller.destroy();
      ctrl.current = null;
    };
  }, []);

  return (
    <div className="flex h-full w-full items-center justify-center bg-[#04060d]">
      <div className="stage select-none">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

        {snap.phase !== "title" && (
          <Hud
            snap={snap}
            onToggleMute={() => ctrl.current?.toggleMute()}
            onPause={() => ctrl.current?.pause()}
          />
        )}

        {snap.toast && snap.phase === "playing" && <ChapterToast toast={snap.toast} />}
        {snap.phase === "playing" && <HintPill visible={snap.hintVisible} />}

        {snap.phase === "title" && (
          <TitleOverlay best={snap.best} onStart={() => ctrl.current?.startGame()} />
        )}
        {snap.phase === "paused" && (
          <PauseOverlay
            onResume={() => ctrl.current?.resume()}
            onRestart={() => ctrl.current?.startGame()}
          />
        )}
        {snap.phase === "gameover" && (
          <GameOverOverlay snap={snap} onRestart={() => ctrl.current?.startGame()} />
        )}
      </div>
    </div>
  );
}
