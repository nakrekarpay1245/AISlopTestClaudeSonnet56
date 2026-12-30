import { useEffect, useRef, type RefObject } from 'react';
import { SnakeEngine, directionOf, type Direction, type GameEvent, type GameState } from '../game/engine';
import { FieldRenderer } from '../game/renderer';

interface GameCanvasProps {
  engineRef: RefObject<SnakeEngine | null>;
  rendererRef: RefObject<FieldRenderer | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onState: (state: GameState) => void;
  onEvent: (event: GameEvent) => void;
  onSwipe: (direction: Direction) => void;
  score: number;
}

export default function GameCanvas({ engineRef, rendererRef, canvasRef, onState, onEvent, onSwipe, score }: GameCanvasProps) {
  const stateCallback = useRef(onState);
  const eventCallback = useRef(onEvent);
  const swipeCallback = useRef(onSwipe);
  const pointerStart = useRef({ x: 0, y: 0 });
  stateCallback.current = onState;
  eventCallback.current = onEvent;
  swipeCallback.current = onSwipe;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new SnakeEngine((state) => stateCallback.current(state), (event) => eventCallback.current(event));
    const renderer = new FieldRenderer(canvas, engine);
    engineRef.current = engine;
    rendererRef.current = renderer;
    stateCallback.current({ ...engine.state });
    const observer = new ResizeObserver(() => renderer.resize());
    observer.observe(canvas);
    let frameId = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const delta = now - last;
      last = now;
      engine.update(delta);
      renderer.draw(delta);
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      renderer.dispose();
      if (engineRef.current === engine) engineRef.current = null;
      if (rendererRef.current === renderer) rendererRef.current = null;
    };
  }, [canvasRef, engineRef, rendererRef]);

  return <canvas
    ref={canvasRef}
    className="game-canvas"
    tabIndex={0}
    aria-label={`Yankı oyun alanı. Ok tuşları veya WASD ile yön ver. Boşluk ile duraklat. Skor: ${score}.`}
    onPointerDown={(event) => {
      pointerStart.current = { x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.focus({ preventScroll: true });
    }}
    onPointerUp={(event) => {
      const dx = event.clientX - pointerStart.current.x;
      const dy = event.clientY - pointerStart.current.y;
      if (Math.hypot(dx, dy) < 16) return;
      const direction = directionOf(dx, dy);
      if (direction) swipeCallback.current(direction);
    }}
  />;
}
