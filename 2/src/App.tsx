import { useEffect, useRef } from "react";
import { Game } from "./game/game";

export default function App() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const game = new Game(ref.current!);
    ref.current!.focus();
    return () => game.destroy();
  }, []);

  return <canvas ref={ref} tabIndex={0} aria-label="SIR — Şahmaran'ın Çinileri oyunu" className="fixed inset-0 block h-screen w-screen outline-none" />;
}
