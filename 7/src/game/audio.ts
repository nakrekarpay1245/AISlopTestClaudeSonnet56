/**
 * YILDIZ YILANI — every sound is synthesised live with the Web Audio API.
 * A generative pad + pentatonic plucks carry the music; events trigger short
 * bell/noise gestures. No audio files are loaded.
 */

export type SfxName =
  | 'start'
  | 'eat'
  | 'cometSpawn'
  | 'cometEat'
  | 'levelup'
  | 'death'
  | 'comboEnd'
  | 'pause'
  | 'resume'
  | 'newRecord';

type DuckMode = 'title' | 'play' | 'pause' | 'dead' | 'over';

const DUCK: Record<DuckMode, number> = {
  title: 0.72,
  play: 1,
  pause: 0.2,
  dead: 0.38,
  over: 0.5,
};

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

interface Chord {
  root: number;
  pad: [number, number, number, number];
  pool: number[];
}

/** Am – F – C – G, two bars each. */
const CHORDS: Chord[] = [
  { root: 45, pad: [0, 3, 7, 12], pool: [57, 60, 64, 67, 69, 72, 76, 79] },
  { root: 41, pad: [0, 4, 7, 12], pool: [53, 57, 60, 65, 69, 72, 77, 81] },
  { root: 48, pad: [0, 4, 7, 12], pool: [55, 60, 64, 67, 72, 76, 79, 84] },
  { root: 43, pad: [0, 4, 7, 12], pool: [55, 59, 62, 67, 71, 74, 79, 83] },
];

const EAT_STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicIn!: GainNode;
  private musicBus!: GainNode;
  private duckGain!: GainNode;
  private sfxBus!: GainNode;
  private delayIn!: GainNode;
  private revIn!: GainNode;
  private noiseBuf: AudioBuffer | null = null;

  private padOsc: OscillatorNode[] = [];
  private padGain: GainNode | null = null;

  private running = false;
  private timer = 0;
  private nextTime = 0;
  private step = 0;
  private lastNote = -1;
  private intensity = 0;
  private muted: boolean;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  /* ── setup ─────────────────────────────────────────────────────────── */

  unlock(): void {
    if (!this.ctx) this.init();
    const ctx = this.ctx;
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  private init(): void {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 18;
    comp.ratio.value = 3;
    comp.attack.value = 0.006;
    comp.release.value = 0.28;
    comp.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(comp);

    this.musicIn = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.62;
    this.duckGain = ctx.createGain();
    this.duckGain.gain.value = DUCK.title;
    this.musicIn.connect(this.musicBus);
    this.musicBus.connect(this.duckGain);
    this.duckGain.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.85;
    this.sfxBus.connect(this.master);

    // gentle ping-pong-ish delay for plucks
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.36;
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.3;
    this.delayIn = ctx.createGain();
    this.delayIn.gain.value = 1;
    this.delayIn.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(delayWet);
    delayWet.connect(this.musicBus);

    // algorithmic reverb tail
    const rev = ctx.createConvolver();
    rev.buffer = this.makeImpulse(2.6, 2.7);
    const revOut = ctx.createGain();
    revOut.gain.value = 0.34;
    this.revIn = ctx.createGain();
    this.revIn.gain.value = 1;
    this.revIn.connect(rev);
    rev.connect(revOut);
    revOut.connect(this.musicIn);
  }

  private makeImpulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx as AudioContext;
    const rate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * seconds));
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  /* ── public controls ───────────────────────────────────────────────── */

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.04);
  }

  isMuted(): boolean {
    return this.muted;
  }

  setDuck(mode: DuckMode): void {
    if (!this.ctx) return;
    this.duckGain.gain.setTargetAtTime(DUCK[mode], this.ctx.currentTime, 0.22);
  }

  setIntensity(level: number): void {
    this.intensity = Math.max(0, level);
  }

  startMusic(): void {
    this.unlock();
    if (!this.ctx || this.running) return;
    this.running = true;
    this.buildPad();
    this.nextTime = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.timer = window.setInterval(() => this.schedule(), 60);
  }

  dispose(): void {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = 0;
    this.running = false;
    for (const o of this.padOsc) {
      try {
        o.stop();
      } catch {
        /* already stopped */
      }
    }
    this.padOsc = [];
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) void ctx.close().catch(() => undefined);
  }

  /* ── pad ───────────────────────────────────────────────────────────── */

  private buildPad(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const chord = CHORDS[0];
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 820;
    filt.Q.value = 0.7;
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.0001;
    filt.connect(this.padGain);
    this.padGain.connect(this.musicIn);

    const types: OscillatorType[] = ['sine', 'triangle', 'sine', 'sawtooth'];
    const gains = [0.075, 0.05, 0.052, 0.016];
    const detunes = [0, 4, -6, 5];
    chord.pad.forEach((interval, i) => {
      const osc = ctx.createOscillator();
      osc.type = types[i];
      osc.frequency.value = hz(chord.root + interval);
      osc.detune.value = detunes[i];
      const g = ctx.createGain();
      g.gain.value = gains[i];
      osc.connect(g);
      g.connect(filt);
      osc.start();
      this.padOsc.push(osc);
    });

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.055;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 280;
    lfo.connect(lfoGain);
    lfoGain.connect(filt.frequency);
    lfo.start();
    this.padOsc.push(lfo);

    this.padGain.gain.setTargetAtTime(1, ctx.currentTime, 1.2);
  }

  private setPadChord(chord: Chord, when: number): void {
    this.padOsc.forEach((osc, i) => {
      if (i >= chord.pad.length) return;
      osc.frequency.setTargetAtTime(hz(chord.root + chord.pad[i]), when, 0.45);
    });
  }

  /* ── sequencer ─────────────────────────────────────────────────────── */

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.running) return;
    const now = ctx.currentTime;
    if (this.nextTime < now - 0.4) this.nextTime = now + 0.05;
    let guard = 0;
    while (this.nextTime < now + 0.32 && guard++ < 16) {
      this.scheduleStep(this.step, this.nextTime);
      const bpm = 84 + Math.min(this.intensity, 8) * 4;
      this.nextTime += 30 / bpm;
      this.step += 1;
    }
  }

  private scheduleStep(step: number, when: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = step % 8;
    const bar = Math.floor(step / 8);
    const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
    const lv = this.intensity;

    if (s === 0 && bar % 2 === 0) this.setPadChord(chord, when);
    if (s === 0 || s === 4) this.bass(chord.root - 12, when, s === 0 ? 0.2 : 0.13);
    if (s === 0 && bar % 4 === 0) this.sparkleBell(hz(chord.root + 24), when, 0.05, 3.2);

    const active =
      lv <= 1 ? [0, 3, 6] : lv <= 3 ? [0, 2, 3, 5, 6] : [0, 1, 2, 3, 5, 6, 7];
    if (active.indexOf(s) !== -1 && Math.random() < 0.93) {
      const note = this.pickNote(chord);
      this.pluck(note, when + Math.random() * 0.012, 0.62 + Math.random() * 0.25);
    }
    if (lv >= 4 && (s === 1 || s === 7) && Math.random() < 0.5) {
      this.pluck(chord.pool[5] + 12, when, 0.3);
    }
    if (lv >= 3 && (s === 2 || s === 6) && Math.random() < 0.55) {
      this.hat(when, 0.05 + Math.random() * 0.03);
    }
  }

  private pickNote(chord: Chord): number {
    const pool = chord.pool;
    let i = pool[(Math.random() * pool.length) | 0];
    let guard = 0;
    while (i === this.lastNote && guard++ < 4) i = pool[(Math.random() * pool.length) | 0];
    this.lastNote = i;
    return i;
  }

  /* ── instruments ───────────────────────────────────────────────────── */

  private cleanup(sources: AudioScheduledSourceNode[], nodes: AudioNode[]): void {
    const first = sources[0];
    if (!first) return;
    first.onended = () => {
      for (const s of sources) {
        try {
          s.disconnect();
        } catch {
          /* ignore */
        }
      }
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          /* ignore */
        }
      }
    };
  }

  private pluck(midi: number, when: number, vel: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const f = hz(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.2 * vel, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 1.5);
    const o1 = ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f * 2.004;
    const g2 = ctx.createGain();
    g2.gain.value = 0.24;
    o1.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(this.musicIn);
    g.connect(this.delayIn);
    const send = ctx.createGain();
    send.gain.value = 0.35;
    g.connect(send);
    send.connect(this.revIn);
    o1.start(when);
    o2.start(when);
    o1.stop(when + 1.7);
    o2.stop(when + 1.7);
    this.cleanup([o1, o2], [g, g2, send]);
  }

  private bass(midi: number, when: number, vol: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 1.25);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = hz(midi);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = hz(midi + 12);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(this.musicIn);
    o.start(when);
    o2.start(when);
    o.stop(when + 1.4);
    o2.stop(when + 1.4);
    this.cleanup([o, o2], [g, g2]);
  }

  private sparkleBell(freq: number, when: number, vol: number, decay: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2.76;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.3, when);
    g2.gain.exponentialRampToValueAtTime(0.0001, when + decay * 0.35);
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(this.musicIn);
    const send = ctx.createGain();
    send.gain.value = 0.5;
    g.connect(send);
    send.connect(this.revIn);
    o.start(when);
    o2.start(when);
    o.stop(when + decay + 0.1);
    o2.stop(when + decay + 0.1);
    this.cleanup([o, o2], [g, g2, send]);
  }

  private hat(when: number, vol: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicIn);
    src.start(when);
    src.stop(when + 0.1);
    this.cleanup([src], [hp, g]);
  }

  private noiseBuffer(): AudioBuffer {
    const ctx = this.ctx as AudioContext;
    if (this.noiseBuf) return this.noiseBuf;
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    return buf;
  }

  /* ── one-shot SFX ──────────────────────────────────────────────────── */

  private sfxBell(
    freq: number,
    when: number,
    vol: number,
    decay: number,
    dest: AudioNode,
    type: OscillatorType = 'sine',
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2.01;
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(dest);
    const send = ctx.createGain();
    send.gain.value = 0.45;
    g.connect(send);
    send.connect(this.revIn);
    o.start(when);
    o2.start(when);
    o.stop(when + decay + 0.08);
    o2.stop(when + decay + 0.08);
    this.cleanup([o, o2], [g, g2, send]);
  }

  private sfxNoise(
    dur: number,
    when: number,
    vol: number,
    type: BiquadFilterType,
    f0: number,
    f1: number,
    dest: AudioNode,
    attack = 0.012,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(f0, when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(when, Math.random() * 0.5);
    src.stop(when + dur + 0.05);
    this.cleanup([src], [filter, g]);
  }

  private panNode(pan: number): AudioNode {
    const ctx = this.ctx as AudioContext;
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(this.sfxBus);
      return p;
    }
    return this.sfxBus;
  }

  private thump(freq: number, when: number, vol: number, dur: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, when);
    o.frequency.exponentialRampToValueAtTime(Math.max(24, freq * 0.3), when + dur);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(when);
    o.stop(when + dur + 0.05);
    this.cleanup([o], [g]);
  }

  sfx(name: SfxName, opts?: { combo?: number; pan?: number }): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.006;
    const out = typeof opts?.pan === 'number' ? this.panNode(opts.pan) : this.sfxBus;

    switch (name) {
      case 'eat': {
        const step = EAT_STEPS[Math.min(Math.max((opts?.combo ?? 2) - 2, 0), EAT_STEPS.length - 1)];
        const f = 880 * Math.pow(2, step / 12);
        this.sfxBell(f, t, 0.17, 0.42, out);
        this.sfxBell(f * 2.0, t, 0.05, 0.22, out);
        this.sfxNoise(0.1, t, 0.045, 'highpass', 5200, 7200, out, 0.004);
        break;
      }
      case 'cometSpawn': {
        this.sfxBell(1318, t, 0.07, 0.5, out);
        this.sfxBell(1568, t + 0.09, 0.06, 0.5, out);
        this.sfxBell(1976, t + 0.18, 0.055, 0.7, out);
        this.sfxNoise(0.5, t, 0.03, 'bandpass', 600, 3400, out, 0.2);
        break;
      }
      case 'cometEat': {
        const notes = [880, 1108.7, 1318.5, 1568, 1760, 2093];
        notes.forEach((f, i) => this.sfxBell(f, t + i * 0.055, 0.13 - i * 0.012, 0.75, out));
        this.thump(150, t, 0.22, 0.45);
        this.sfxNoise(0.55, t, 0.06, 'highpass', 4200, 9000, out, 0.03);
        break;
      }
      case 'levelup': {
        [440, 523.25, 659.25, 880].forEach((f, i) => {
          this.sfxBell(f, t + i * 0.02, 0.085, 2.1, out);
        });
        this.sfxNoise(0.75, t, 0.045, 'bandpass', 420, 4600, out, 0.35);
        this.thump(110, t, 0.3, 1.1);
        break;
      }
      case 'death': {
        this.thump(190, t, 0.4, 0.95);
        this.thump(70, t + 0.03, 0.3, 1.3);
        this.sfxNoise(1.0, t, 0.22, 'lowpass', 1400, 110, out, 0.01);
        this.sfxNoise(0.5, t, 0.05, 'highpass', 5200, 2600, out, 0.01);
        this.sfxBell(146.83, t, 0.09, 2.4, out, 'triangle');
        break;
      }
      case 'comboEnd': {
        this.sfxBell(349.23, t, 0.055, 0.24, out, 'triangle');
        break;
      }
      case 'pause': {
        this.sfxBell(523.25, t, 0.06, 0.35, out);
        break;
      }
      case 'resume': {
        this.sfxBell(659.25, t, 0.06, 0.35, out);
        break;
      }
      case 'newRecord': {
        const notes = [659.25, 830.61, 987.77, 1318.5, 1661.2];
        notes.forEach((f, i) => this.sfxBell(f, t + i * 0.075, 0.12, 1.2, out));
        this.sfxNoise(0.8, t, 0.04, 'highpass', 5000, 9500, out, 0.05);
        break;
      }
      case 'start': {
        this.sfxNoise(0.42, t, 0.06, 'bandpass', 320, 3600, out, 0.22);
        this.sfxBell(659.25, t + 0.06, 0.1, 0.9, out);
        this.sfxBell(987.77, t + 0.2, 0.09, 1.1, out);
        this.thump(120, t, 0.18, 0.6);
        break;
      }
      default:
        break;
    }
  }
}
