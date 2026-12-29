import { AudioEngine } from "./audio";
import {
  createSnake,
  DIR,
  emptyEvents,
  placeStarterFood,
  queueDir,
  stageProgress,
  updateSnake,
  VIEW_H,
  VIEW_W,
  type Cell,
  type Events,
  type SnakeState,
} from "./core";
import { Renderer, type View } from "./renderer";
import { clamp, mixTheme, smooth, THEMES, type Theme } from "./themes";

export type Phase = "title" | "playing" | "paused" | "dying" | "gameover";

export interface ChapterToast {
  id: number;
  name: string;
  subtitle: string;
  numeral: string;
}

export interface Snapshot {
  phase: Phase;
  score: number;
  best: number;
  eaten: number;
  chain: number;
  chainFrac: number;
  stage: number;
  stageGot: number;
  stageNeed: number;
  stageFinal: boolean;
  muted: boolean;
  newBest: boolean;
  bonusFrac: number;
  hintVisible: boolean;
  toast: ChapterToast | null;
}

const BEST_KEY = "aysarmali.best";
const MUTE_KEY = "aysarmali.muted";
const NUMERALS = ["I", "II", "III", "IV", "V"];
const DEATH_FADE = 0.46;
const DEATH_TOTAL = 1.15;

export class GameController {
  private renderer: Renderer;
  private audio = new AudioEngine();
  private state: SnakeState;
  private ev: Events = emptyEvents();
  private phase: Phase = "title";
  private time = 0;
  private last = 0;
  private raf = 0;
  private deathT = 0;
  private respawnT = 0;
  private themePrev = 0;
  private themeCur = 0;
  private themeMix = 1;
  private best = 0;
  private newBest = false;
  private muted = false;
  private hintUntil = 0;
  private toast: ChapterToast | null = null;
  private toastId = 0;
  private toastUntil = 0;
  private lastJson = "";
  private musicStarted = false;
  private disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    private onSnapshot: (s: Snapshot) => void
  ) {
    this.renderer = new Renderer(canvas);
    this.state = createSnake(true);
    try {
      this.best = Number(localStorage.getItem(BEST_KEY) ?? "0") || 0;
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      this.best = 0;
    }
    this.audio.muted = this.muted;
    this.renderer.shakeBy(0);
  }

  start(): void {
    this.last = performance.now();
    window.addEventListener("keydown", this.onKeyDown, { passive: false });
    window.addEventListener("pointerdown", this.onPointerDown);
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("blur", this.onBlur);
    this.raf = requestAnimationFrame(this.tick);
    this.publish(true);
  }

  destroy(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("pointerdown", this.onPointerDown);
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("blur", this.onBlur);
    this.audio.dispose();
  }

  // ------------------------------------------------------------- input

  private onPointerDown = (): void => {
    this.unlockAudio();
  };

  private unlockAudio(): void {
    this.audio.unlock();
    if (!this.musicStarted) {
      this.musicStarted = true;
      this.audio.startMusic();
      this.audio.setStage(this.phase === "title" ? 0 : this.themeCur);
    }
  }

  private onVisibility = (): void => {
    if (document.hidden && this.phase === "playing") this.pause();
  };

  private onBlur = (): void => {
    if (this.phase === "playing") this.pause();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    const nav = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code);
    if (nav) e.preventDefault();
    if (e.repeat) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    this.unlockAudio();

    const dir = this.dirFromCode(code);
    const confirm = code === "Space" || code === "Enter" || code === "NumpadEnter";
    const mute = code === "KeyM";

    if (mute) {
      this.toggleMute();
      return;
    }

    switch (this.phase) {
      case "title":
        if (confirm || dir) this.startGame(dir ?? undefined);
        break;
      case "playing":
        if (dir) queueDir(this.state, dir);
        else if (code === "KeyP" || code === "Escape") this.pause();
        break;
      case "paused":
        if (code === "KeyP" || code === "Escape" || confirm) this.resume();
        else if (code === "KeyR") this.startGame();
        break;
      case "dying":
        if (confirm || code === "KeyR") this.startGame();
        break;
      case "gameover":
        if (confirm || code === "KeyR") this.startGame();
        break;
    }
    this.publish();
  };

  private dirFromCode(code: string): Cell | null {
    switch (code) {
      case "ArrowUp":
      case "KeyW":
        return DIR.up;
      case "ArrowDown":
      case "KeyS":
        return DIR.down;
      case "ArrowLeft":
      case "KeyA":
        return DIR.left;
      case "ArrowRight":
      case "KeyD":
        return DIR.right;
      default:
        return null;
    }
  }

  // ------------------------------------------------------------- public UI API

  toggleMute(): void {
    this.muted = !this.muted;
    this.audio.unlock();
    this.audio.setMuted(this.muted);
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
    this.publish(true);
  }

  setMuted(muted: boolean): void {
    if (this.muted !== muted) this.toggleMute();
  }

  pause(): void {
    if (this.phase !== "playing") return;
    this.phase = "paused";
    this.audio.sfxUi(false);
    this.publish(true);
  }

  resume(): void {
    if (this.phase !== "paused") return;
    this.phase = "playing";
    this.audio.sfxUi(true);
    this.publish(true);
  }

  /** Start / restart a run. A direction may be supplied from the title screen. */
  startGame(dir?: Cell): void {
    this.unlockAudio();
    this.state = createSnake(false, dir ?? DIR.right);
    placeStarterFood(this.state);
    // A short breath before the first move gives the player time to orient.
    this.state.acc = -900;
    this.ev = emptyEvents();
    this.phase = "playing";
    this.deathT = 0;
    this.themePrev = 0;
    this.themeCur = 0;
    this.themeMix = 1;
    this.newBest = false;
    this.hintUntil = this.time + 4.2;
    this.toast = null;
    this.toastUntil = 0;
    this.audio.setStage(0);
    this.audio.duck(1, 0.6);
    this.audio.sfxStart();
    this.renderer.flashBy(0.05);
    this.publish(true);
  }

  // ------------------------------------------------------------- loop

  private effectiveTheme(): Theme {
    return mixTheme(THEMES[this.themePrev], THEMES[this.themeCur], smooth(this.themeMix));
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    this.time += dt;

    const dtMs = dt * 1000;
    const st = this.state;
    const theme = this.effectiveTheme();

    this.ev = emptyEvents();

    if (this.phase === "title") {
      if (st.alive) {
        updateSnake(st, dtMs, this.ev);
        this.handleEvents(theme, true);
      } else {
        this.respawnT -= dt;
        if (this.respawnT <= 0) {
          this.state = createSnake(true);
          this.respawnT = 0;
        }
      }
    } else if (this.phase === "playing") {
      updateSnake(st, dtMs, this.ev);
      this.handleEvents(theme, false);
    } else if (this.phase === "dying") {
      this.deathT += dt;
      if (this.deathT >= DEATH_TOTAL) {
        this.phase = "gameover";
        this.publish(true);
      }
    }

    if (this.themeMix < 1) {
      this.themeMix = Math.min(1, this.themeMix + dt / 2.0);
    }

    if (this.toast && this.time > this.toastUntil) {
      this.toast = null;
    }

    const death =
      this.phase === "dying"
        ? clamp(this.deathT / DEATH_FADE, 0, 1)
        : this.phase === "gameover"
          ? 1
          : this.phase === "title" && !this.state.alive
            ? 1 - clamp(this.respawnT / 1.15, 0, 1)
            : 0;

    const view: View = {
      state: this.state,
      theme,
      time: this.time,
      dt,
      death,
      paused: this.phase === "paused",
    };
    this.renderer.frame(view, dt);
    this.publish();
  };

  private handleEvents(theme: Theme, attract: boolean): void {
    const ev = this.ev;

    if (ev.ate) {
      this.renderer.burstEat(ev.ate, theme, ev.chain, false, ev.gained);
      this.audio.sfxEat(ev.chain, false);
      this.renderer.shakeBy(attract ? 1.6 : 2.6 + Math.min(4, ev.chain * 0.55));
      this.renderer.flashBy(0.018);
    }
    if (ev.ateBonus) {
      this.renderer.burstEat(ev.ateBonus, theme, ev.chain, true, ev.gained);
      this.audio.sfxEat(ev.chain, true);
      this.renderer.shakeBy(attract ? 3 : 8);
      this.renderer.flashBy(0.06);
    }
    if (ev.stageUp > this.themeCur) {
      this.beginTheme(ev.stageUp, attract);
    }
    if (ev.died) {
      this.onDeath(attract);
    }
  }

  private beginTheme(stage: number, attract: boolean): void {
    this.themePrev = this.themeCur;
    this.themeCur = clamp(stage, 0, THEMES.length - 1);
    this.themeMix = this.themeMix >= 1 ? 0 : this.themeMix;
    const theme = THEMES[this.themeCur];
    this.audio.setStage(this.themeCur);
    this.renderer.chapterBurst(theme);
    if (!attract) {
      this.audio.sfxStageUp(this.themeCur);
      this.renderer.flashBy(0.05);
      this.toastId++;
      this.toast = {
        id: this.toastId,
        name: theme.name,
        subtitle: theme.subtitle,
        numeral: NUMERALS[this.themeCur] ?? "",
      };
      this.toastUntil = this.time + 2.7;
    }
  }

  private onDeath(attract: boolean): void {
    this.renderer.explode(this.state);
    if (attract) {
      this.respawnT = 1.15;
      this.renderer.shakeBy(6);
      this.audio.sfxUi(false);
      return;
    }
    this.phase = "dying";
    this.deathT = 0;
    this.renderer.shakeBy(28);
    this.renderer.flashBy(0.16);
    this.audio.sfxDie();
    this.audio.duck(0.4, 4.5);
    if (this.state.score > this.best) {
      this.best = this.state.score;
      this.newBest = true;
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch {
        /* storage unavailable */
      }
    }
  }

  // ------------------------------------------------------------- snapshot

  private publish(force = false): void {
    const st = this.state;
    const prog = stageProgress(st.eaten);
    const chainFrac = st.chainTimer > 0 ? st.chainTimer / 5200 : 0;
    const snap: Snapshot = {
      phase: this.phase,
      score: st.score,
      best: Math.max(this.best, st.score),
      eaten: st.eaten,
      chain: st.chain,
      chainFrac: Math.round(chainFrac * 20) / 20,
      stage: prog.stage,
      stageGot: prog.got,
      stageNeed: prog.need,
      stageFinal: prog.stage >= THEMES.length - 1,
      muted: this.muted,
      newBest: this.newBest,
      bonusFrac: st.bonus ? Math.round(clamp(st.bonus.ttl / st.bonus.max, 0, 1) * 20) / 20 : 0,
      hintVisible: this.phase === "playing" && this.time < this.hintUntil,
      toast: this.toast,
    };
    const json = JSON.stringify(snap);
    if (force || json !== this.lastJson) {
      this.lastJson = json;
      this.onSnapshot(snap);
    }
  }
}

export const STAGE_COUNT = THEMES.length;
export const VIEW = { w: VIEW_W, h: VIEW_H };
