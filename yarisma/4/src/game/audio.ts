/**
 * Fully procedural audio engine. No sample assets — everything is synthesized
 * with the Web Audio API at runtime.
 */

type Wave = OscillatorType;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private convolver: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private started = false;
  private muted = false;
  private musicIntensity = 0;
  private schedulerId: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private tempo = 132;
  private padOscs: OscillatorNode[] = [];
  private padGain: GainNode | null = null;
  private lfo: OscillatorNode | null = null;

  get ready() {
    return this.started && this.ctx !== null;
  }

  /** Must be called from a user gesture. */
  async init() {
    if (this.started) {
      if (this.ctx && this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;

    // gentle bus compression so the mix never clips
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 22;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;

    this.master.connect(comp);
    comp.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.42;

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.62;

    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = "lowpass";
    this.musicFilter.frequency.value = 1400;
    this.musicFilter.Q.value = 0.8;
    this.musicFilter.connect(this.musicBus);
    this.musicBus.connect(this.master);

    this.sfxBus.connect(this.master);

    // Procedural reverb impulse response (exponentially decaying noise)
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this.makeImpulse(1.9, 2.6);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.3;
    this.reverbSend.connect(this.convolver);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.convolver.connect(wet);
    wet.connect(this.master);
    this.sfxBus.connect(this.reverbSend);

    // shared noise buffer
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    this.started = true;
    if (ctx.state === "suspended") await ctx.resume();
  }

  private makeImpulse(duration: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // slightly different noise per channel for stereo width
        const n = (Math.random() * 2 - 1) * (1 - ch * 0.35);
        data[i] = n * Math.pow(1 - t, decay);
      }
    }
    return impulse;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(m ? 0 : 0.85, t, 0.05);
    }
  }

  isMuted() {
    return this.muted;
  }

  private now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private env(
    node: GainNode,
    peak: number,
    attack: number,
    decay: number,
    start = this.now(),
  ) {
    const g = node.gain;
    g.cancelScheduledValues(start);
    g.setValueAtTime(0.0001, start);
    g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), start + attack);
    g.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  }

  private tone(
    freq: number,
    dur: number,
    opts: {
      type?: Wave;
      gain?: number;
      attack?: number;
      decay?: number;
      detune?: number;
      slideTo?: number;
      slideTime?: number;
      filter?: number;
      filterQ?: number;
      pan?: number;
      reverb?: number;
      delay?: number;
      bus?: GainNode | null;
    } = {},
  ) {
    if (!this.ctx || !this.ready) return;
    const ctx = this.ctx;
    const t = this.now() + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? "square";
    osc.frequency.setValueAtTime(freq, t);
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, t);
    if (opts.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(opts.slideTo, 1),
        t + (opts.slideTime ?? dur),
      );
    }
    const g = ctx.createGain();
    this.env(g, opts.gain ?? 0.2, opts.attack ?? 0.005, opts.decay ?? dur, t);

    let last: AudioNode = osc;
    if (opts.filter) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(opts.filter, t);
      f.Q.value = opts.filterQ ?? 1;
      osc.connect(f);
      last = f;
    }
    last.connect(g);

    const out = opts.bus ?? this.sfxBus!;
    if (opts.pan !== undefined) {
      const p = ctx.createStereoPanner();
      p.pan.value = opts.pan;
      g.connect(p);
      p.connect(out);
      if (opts.reverb) {
        const rs = ctx.createGain();
        rs.gain.value = opts.reverb;
        p.connect(rs);
        rs.connect(this.reverbSend!);
      }
    } else {
      g.connect(out);
      if (opts.reverb && this.reverbSend) {
        const rs = ctx.createGain();
        rs.gain.value = opts.reverb;
        g.connect(rs);
        rs.connect(this.reverbSend);
      }
    }

    osc.start(t);
    osc.stop(t + dur + (opts.attack ?? 0.005) + 0.05);
  }

  private noise(
    dur: number,
    opts: {
      gain?: number;
      type?: BiquadFilterType;
      freq?: number;
      q?: number;
      sweepTo?: number;
      delay?: number;
      reverb?: number;
      bus?: GainNode | null;
    } = {},
  ) {
    if (!this.ctx || !this.ready || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t = this.now() + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? "bandpass";
    f.frequency.setValueAtTime(opts.freq ?? 900, t);
    f.Q.value = opts.q ?? 1;
    if (opts.sweepTo) {
      f.frequency.exponentialRampToValueAtTime(
        Math.max(opts.sweepTo, 20),
        t + dur,
      );
    }
    const g = ctx.createGain();
    this.env(g, opts.gain ?? 0.2, 0.004, dur, t);
    src.connect(f);
    f.connect(g);
    const out = opts.bus ?? this.sfxBus!;
    g.connect(out);
    if (opts.reverb && this.reverbSend) {
      const rs = ctx.createGain();
      rs.gain.value = opts.reverb;
      g.connect(rs);
      rs.connect(this.reverbSend);
    }
    src.start(t);
    src.stop(t + dur + 0.08);
  }

  // ---------------------------------------------------------------- SFX

  eat() {
    // bright rising blip
    this.tone(520, 0.09, {
      type: "square",
      gain: 0.16,
      slideTo: 980,
      slideTime: 0.09,
      filter: 3200,
      reverb: 0.1,
    });
    this.tone(1040, 0.06, {
      type: "triangle",
      gain: 0.09,
      delay: 0.02,
      slideTo: 1560,
      slideTime: 0.06,
    });
  }

  eatSpecial() {
    // arpeggio for gold/rare food
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.16, {
        type: "triangle",
        gain: 0.15,
        delay: i * 0.055,
        filter: 4200,
        reverb: 0.35,
      });
    });
  }

  turn() {
    this.noise(0.045, {
      gain: 0.05,
      type: "bandpass",
      freq: 2600,
      q: 3,
      sweepTo: 1200,
    });
  }

  shift() {
    // dimension warp
    this.tone(180, 0.28, {
      type: "sawtooth",
      gain: 0.12,
      slideTo: 880,
      slideTime: 0.24,
      filter: 2600,
      filterQ: 6,
      reverb: 0.5,
    });
    this.noise(0.3, {
      gain: 0.08,
      type: "bandpass",
      freq: 400,
      q: 2,
      sweepTo: 5200,
      reverb: 0.4,
    });
  }

  crash() {
    this.noise(0.5, {
      gain: 0.28,
      type: "lowpass",
      freq: 3200,
      q: 0.7,
      sweepTo: 120,
      reverb: 0.4,
    });
    this.tone(160, 0.55, {
      type: "sawtooth",
      gain: 0.2,
      slideTo: 34,
      slideTime: 0.5,
      filter: 1400,
      filterQ: 3,
      reverb: 0.35,
    });
    this.tone(88, 0.7, {
      type: "square",
      gain: 0.14,
      slideTo: 30,
      slideTime: 0.65,
      filter: 700,
    });
  }

  levelUp() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) =>
      this.tone(n, 0.3, {
        type: "square",
        gain: 0.13,
        delay: i * 0.08,
        filter: 3600,
        reverb: 0.4,
      }),
    );
  }

  start() {
    this.tone(330, 0.12, { type: "square", gain: 0.13, slideTo: 660, slideTime: 0.1, filter: 3000 });
    this.tone(495, 0.16, { type: "triangle", gain: 0.11, delay: 0.1, slideTo: 990, slideTime: 0.14, reverb: 0.3 });
  }

  gameOver() {
    const notes = [523.25, 440, 349.23, 261.63];
    notes.forEach((n, i) =>
      this.tone(n, 0.45, {
        type: "triangle",
        gain: 0.14,
        delay: i * 0.17,
        filter: 2400,
        reverb: 0.5,
      }),
    );
  }

  uiBlip() {
    this.tone(880, 0.05, { type: "square", gain: 0.07, filter: 3000 });
  }

  countdown() {
    this.tone(440, 0.12, { type: "square", gain: 0.1, filter: 2200, reverb: 0.15 });
  }

  countdownGo() {
    this.tone(880, 0.3, { type: "square", gain: 0.14, filter: 3600, reverb: 0.3 });
    this.tone(1320, 0.3, { type: "triangle", gain: 0.09, delay: 0.02, reverb: 0.3 });
  }

  // ------------------------------------------------------------- MUSIC

  /** Start the generative music bed. */
  startMusic() {
    if (!this.ctx || !this.ready || !this.musicFilter) return;
    if (this.schedulerId !== null) return;
    this.nextNoteTime = this.now() + 0.08;
    this.step = 0;
    this.startPad();
    this.schedulerId = window.setInterval(() => this.scheduler(), 40);
  }

  stopMusic() {
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.stopPad();
  }

  private startPad() {
    if (!this.ctx || !this.musicFilter || this.padOscs.length) return;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    this.padGain = g;
    g.connect(this.musicFilter);

    const freqs = [55, 82.41, 110, 164.81];
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 === 0 ? "sawtooth" : "triangle";
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 7;
      const og = ctx.createGain();
      og.gain.value = 0.25 / (i + 1);
      o.connect(og);
      og.connect(g);
      o.start();
      this.padOscs.push(o);
    });

    // slow filter LFO for movement
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 320;
    lfo.connect(lg);
    lg.connect(this.musicFilter.frequency);
    lfo.start();
    this.lfo = lfo;

    g.gain.setTargetAtTime(0.5, this.now(), 2.5);
  }

  private stopPad() {
    if (this.padGain && this.ctx) {
      this.padGain.gain.setTargetAtTime(0.0001, this.now(), 0.4);
    }
    this.padOscs.forEach((o) => {
      try {
        o.stop(this.now() + 1.2);
      } catch {
        /* already stopped */
      }
    });
    this.padOscs = [];
    if (this.lfo) {
      try {
        this.lfo.stop(this.now() + 0.5);
      } catch {
        /* noop */
      }
      this.lfo = null;
    }
  }

  /** 0 = calm, 1 = intense. Drives filter openness + tempo. */
  setIntensity(v: number) {
    this.musicIntensity = v;
    this.tempo = 118 + v * 44;
    if (this.musicFilter && this.ctx) {
      this.musicFilter.frequency.setTargetAtTime(
        700 + v * 2600,
        this.now(),
        0.6,
      );
    }
  }

  private scheduler() {
    if (!this.ctx) return;
    const spb = 60 / this.tempo / 4; // 16th notes
    while (this.nextNoteTime < this.now() + 0.18) {
      this.playStep(this.step, this.nextNoteTime);
      this.nextNoteTime += spb;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(step: number, when: number) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const beat = step % 16;

    // --- bass line (minor-ish arpeggio)
    const bassPat = [0, null, 7, null, 3, null, 5, null, 0, null, 10, null, 7, null, 5, null];
    const root = 55;
    const b = bassPat[beat];
    if (b !== null && b !== undefined) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      const f = root * Math.pow(2, b / 12);
      o.frequency.setValueAtTime(f, when);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.13, when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
      const flt = ctx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(340 + this.musicIntensity * 700, when);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.musicFilter!);
      o.start(when);
      o.stop(when + 0.22);
    }

    // --- kick on beats 1 and 3(+)
    if (beat === 0 || beat === 6 || beat === 10) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(180, when);
      f.frequency.exponentialRampToValueAtTime(45, when + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.2, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
      src.connect(f);
      f.connect(g);
      g.connect(this.musicBus!);
      src.start(when);
      src.stop(when + 0.2);
    }

    // --- hats
    if (beat % 2 === 1) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = 7200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(
        beat % 4 === 3 ? 0.055 : 0.028,
        when + 0.002,
      );
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
      src.connect(f);
      f.connect(g);
      g.connect(this.musicBus!);
      src.start(when);
      src.stop(when + 0.08);
    }

    // --- snare/clap on 5 and 13
    if (beat === 4 || beat === 12) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 1900;
      f.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.13, when + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.13);
      src.connect(f);
      f.connect(g);
      g.connect(this.musicBus!);
      const rs = ctx.createGain();
      rs.gain.value = 0.22;
      g.connect(rs);
      rs.connect(this.reverbSend!);
      src.start(when);
      src.stop(when + 0.2);
    }

    // --- melodic arp appears with intensity
    if (this.musicIntensity > 0.25) {
      const arpPat = [12, 15, 19, 22, 19, 15];
      const idx = Math.floor(step / 2) % arpPat.length;
      if (step % 2 === 0) {
        const semi = arpPat[idx];
        const f = 220 * Math.pow(2, semi / 12);
        const o = ctx.createOscillator();
        o.type = "triangle";
        o.frequency.setValueAtTime(f, when);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(
          0.035 + this.musicIntensity * 0.045,
          when + 0.01,
        );
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.2);
        o.connect(g);
        g.connect(this.musicFilter!);
        const rs = ctx.createGain();
        rs.gain.value = 0.3;
        g.connect(rs);
        rs.connect(this.reverbSend!);
        o.start(when);
        o.stop(when + 0.28);
      }
    }
  }
}

export const audio = new AudioEngine();
