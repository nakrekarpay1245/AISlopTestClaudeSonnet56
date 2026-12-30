/**
 * Everything you hear is synthesized at runtime with the Web Audio API:
 * an evolving ambient score (pads, drone, arpeggio, bells) plus diegetic SFX.
 */

interface StageMusic {
  scale: number[];
  chord: number[];
  seq: number[];
}

const STAGE_MUSIC: StageMusic[] = [
  {
    // Alacakaranlık — D minor pentatonic, curious and open
    scale: [62, 65, 67, 69, 72, 74],
    chord: [38, 45, 53, 57],
    seq: [0, -1, 2, 3, -1, 4, -1, 2, 0, -1, 3, 4, -1, 5, -1, 3],
  },
  {
    // Gece Yarısı — deeper colour, a little more space between notes
    scale: [62, 65, 67, 69, 72, 74],
    chord: [34, 41, 50, 57],
    seq: [0, -1, -1, 3, -1, 2, -1, -1, 4, -1, 2, -1, 5, -1, 3, -1],
  },
  {
    // Kuzey Işıkları — shimmering, higher register
    scale: [64, 67, 69, 71, 74, 76],
    chord: [41, 48, 57, 64],
    seq: [0, 2, -1, 4, 3, -1, 5, -1, 2, 3, -1, 4, -1, 5, 4, -1],
  },
  {
    // Şafak Öncesi — suspended, waiting
    scale: [62, 64, 67, 69, 71, 74],
    chord: [36, 43, 52, 59],
    seq: [0, -1, 3, -1, 4, -1, 2, -1, 5, -1, 4, 3, -1, 2, -1, 1],
  },
  {
    // Şafak — D major pentatonic, warm and resolved
    scale: [62, 64, 66, 69, 71, 74],
    chord: [38, 45, 54, 57],
    seq: [0, 2, 3, -1, 4, 5, -1, 3, 2, -1, 4, 5, -1, 4, 3, -1],
  },
];

const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private delayIn: GainNode | null = null;
  private drone: { osc: OscillatorNode; sub: OscillatorNode; gain: GainNode } | null = null;
  private noise: AudioBuffer | null = null;

  private timer: number | null = null;
  private nextNoteTime = 0;
  private stepIndex = 0;
  private musicStage = 0;
  private musicOn = false;
  muted = false;

  get ready(): boolean {
    return this.ctx !== null;
  }

  /** Must be called from a user gesture. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    type AudioCtor = typeof AudioContext;
    const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
    const Ctor = w.AudioContext || w.webkitAudioContext;
    if (!Ctor) return;
    let ctx: AudioContext;
    try {
      ctx = new Ctor();
    } catch {
      return;
    }
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.85;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 22;
    comp.ratio.value = 3;
    comp.attack.value = 0.006;
    comp.release.value = 0.28;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.master = master;

    const musicBus = ctx.createGain();
    musicBus.gain.value = 0.62;
    musicBus.connect(master);
    this.musicBus = musicBus;

    const sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    this.sfxBus = sfxBus;

    // Procedural plate-ish reverb: filtered noise with an exponential tail.
    const conv = ctx.createConvolver();
    conv.buffer = this.makeImpulse(ctx, 3.4, 2.4);
    const wet = ctx.createGain();
    wet.gain.value = 0.34;
    conv.connect(wet);
    wet.connect(master);
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.55;
    reverbSend.connect(conv);
    this.reverbSend = reverbSend;

    // Dotted-eighth echo for the arpeggio.
    const delayIn = ctx.createGain();
    delayIn.gain.value = 1;
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.5;
    const fb = ctx.createGain();
    fb.gain.value = 0.36;
    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = 2000;
    const delayOut = ctx.createGain();
    delayOut.gain.value = 0.3;
    delayIn.connect(delay);
    delay.connect(damp);
    damp.connect(fb);
    fb.connect(delay);
    damp.connect(delayOut);
    delayOut.connect(musicBus);
    delayOut.connect(reverbSend);
    this.delayIn = delayIn;

    this.noise = this.makeNoise(ctx);

    this.startDrone();
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private makeImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        // A touch of comb-like colour keeps the tail from sounding like plain hiss.
        data[i] = (Math.random() * 2 - 1) * env * (i < 600 ? i / 600 : 1);
      }
    }
    return buf;
  }

  private startDrone(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || this.drone) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 220;
    filter.Q.value = 0.4;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    const sub = ctx.createOscillator();
    sub.type = "sine";
    const root = STAGE_MUSIC[0].chord[0];
    osc.frequency.value = midiToFreq(root);
    sub.frequency.value = midiToFreq(root - 12);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.9;
    osc.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    osc.start();
    sub.start();
    this.drone = { osc, sub, gain };
    gain.gain.linearRampToValueAtTime(0.075, ctx.currentTime + 2.4);
  }

  private drain(seconds: number, target = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.drone) return;
    this.drone.gain.gain.cancelScheduledValues(ctx.currentTime);
    this.drone.gain.gain.setValueAtTime(this.drone.gain.gain.value, ctx.currentTime);
    this.drone.gain.gain.linearRampToValueAtTime(target, ctx.currentTime + seconds);
  }

  startMusic(): void {
    this.unlock();
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.nextNoteTime = this.ctx.currentTime + 0.18;
    this.stepIndex = 0;
    this.startDrone();
    this.timer = window.setInterval(() => this.schedule(), 45);
  }

  stopMusic(): void {
    this.musicOn = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  setStage(stage: number): void {
    const clamped = Math.max(0, Math.min(STAGE_MUSIC.length - 1, stage));
    if (clamped === this.musicStage) return;
    this.musicStage = clamped;
    const ctx = this.ctx;
    if (!ctx || !this.drone) return;
    const root = STAGE_MUSIC[clamped].chord[0];
    this.drone.osc.frequency.cancelScheduledValues(ctx.currentTime);
    this.drone.sub.frequency.cancelScheduledValues(ctx.currentTime);
    this.drone.osc.frequency.linearRampToValueAtTime(midiToFreq(root), ctx.currentTime + 2.2);
    this.drone.sub.frequency.linearRampToValueAtTime(midiToFreq(root - 12), ctx.currentTime + 2.2);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const g = this.master.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(muted ? 0 : 0.85, ctx.currentTime + 0.18);
  }

  /** Duck the score briefly (used when the run ends). */
  duck(amount: number, seconds: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const g = this.musicBus.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(0.62 * amount, ctx.currentTime + 0.25);
    g.linearRampToValueAtTime(0.62, ctx.currentTime + seconds);
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicOn) return;
    const stepDur = 60 / 76 / 2; // eighth notes at 76 BPM
    let guard = 0;
    while (this.nextNoteTime < ctx.currentTime + 0.24 && guard < 16) {
      this.scheduleStep(this.stepIndex, this.nextNoteTime);
      this.stepIndex++;
      this.nextNoteTime += stepDur;
      guard++;
    }
  }

  private scheduleStep(globalStep: number, time: number): void {
    const m = STAGE_MUSIC[this.musicStage];
    const i = ((globalStep % m.seq.length) + m.seq.length) % m.seq.length;
    const deg = m.seq[i];
    if (deg >= 0) {
      const note = m.scale[deg % m.scale.length] + (i % 8 === 0 ? 0 : 12 * (deg > 3 ? 1 : 0));
      const accent = i % 8 === 0 ? 1 : 0.66;
      this.pluck(midiToFreq(note), time, 0.055 * accent, 0.62);
    }
    if (i === 0 || i === 8) this.pad(m.chord, time, i === 0 ? 1 : 0.75);
    if (i === 6 && Math.random() < 0.45) {
      this.bell(midiToFreq(m.scale[4] + 24), time, 0.022);
    }
    if (i === 13 && Math.random() < 0.35) {
      this.bell(midiToFreq(m.scale[2] + 24), time, 0.018);
    }
  }

  private pluck(freq: number, time: number, gain: number, dur: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(gain, time + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.7;
    filter.frequency.setValueAtTime(3000, time);
    filter.frequency.exponentialRampToValueAtTime(760, time + dur);

    const a = ctx.createOscillator();
    a.type = "triangle";
    a.frequency.value = freq;
    const b = ctx.createOscillator();
    b.type = "sine";
    b.frequency.value = freq * 2.004;
    const bGain = ctx.createGain();
    bGain.gain.value = 0.32;

    a.connect(filter);
    b.connect(bGain);
    bGain.connect(filter);
    filter.connect(amp);
    amp.connect(this.musicBus);
    if (this.delayIn) amp.connect(this.delayIn);
    if (this.reverbSend) amp.connect(this.reverbSend);

    a.start(time);
    b.start(time);
    a.stop(time + dur + 0.05);
    b.stop(time + dur + 0.05);
  }

  private pad(chord: number[], time: number, level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const dur = 6.4;
    chord.forEach((note, idx) => {
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, time);
      amp.gain.linearRampToValueAtTime(0.019 * level * (idx === 0 ? 1.15 : 1), time + 1.9);
      amp.gain.setValueAtTime(0.019 * level, time + dur - 2.6);
      amp.gain.linearRampToValueAtTime(0.0001, time + dur);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 0.5;
      filter.frequency.setValueAtTime(420, time);
      filter.frequency.linearRampToValueAtTime(980, time + dur * 0.55);
      filter.frequency.linearRampToValueAtTime(380, time + dur);

      for (const detune of [-6, 7]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = midiToFreq(note);
        o.detune.value = detune;
        const pan = ctx.createStereoPanner();
        pan.pan.value = detune < 0 ? -0.45 : 0.45;
        o.connect(pan);
        pan.connect(filter);
        o.start(time);
        o.stop(time + dur + 0.1);
      }
      filter.connect(amp);
      amp.connect(this.musicBus!);
      if (this.reverbSend) amp.connect(this.reverbSend);
    });
  }

  private bell(freq: number, time: number, gain: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(gain, time + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + 2.6);
    const partials = [1, 2.76, 5.4];
    partials.forEach((p, idx) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = freq * p;
      const g = ctx.createGain();
      g.gain.value = [1, 0.28, 0.1][idx];
      o.connect(g);
      g.connect(amp);
      o.start(time);
      o.stop(time + 2.8);
    });
    amp.connect(this.musicBus);
    if (this.reverbSend) amp.connect(this.reverbSend);
  }

  // ------------------------------------------------------------------ SFX

  private tone(
    type: OscillatorType,
    freq: number,
    time: number,
    dur: number,
    gain: number,
    dest?: AudioNode,
    freqEnd?: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (freqEnd !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g);
    g.connect(dest ?? this.sfxBus);
    if (this.reverbSend) {
      const send = ctx.createGain();
      send.gain.value = 0.35;
      g.connect(send);
      send.connect(this.reverbSend);
    }
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  private noiseBurst(time: number, dur: number, gain: number, from: number, to: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(from, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, to), time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gain, time + Math.min(0.05, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxBus);
    src.start(time);
    src.stop(time + dur + 0.05);
  }

  sfxEat(chain: number, bonus = false): void {
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    const scale = STAGE_MUSIC[this.musicStage].scale;
    const steps = [0, 2, 4, 7, 9, 12, 14, 16];
    const semi = steps[Math.min(steps.length - 1, Math.max(0, chain - 1))];
    const base = midiToFreq(scale[2] + 12) * Math.pow(2, semi / 12);
    this.tone("sine", base, t, 0.34, 0.13, undefined, base * 1.5);
    this.tone("triangle", base * 2, t, 0.2, 0.05);
    this.tone("sine", 110, t, 0.16, 0.1, undefined, 70);
    if (bonus) {
      [0, 4, 7, 12].forEach((s, i) => {
        this.tone("sine", base * Math.pow(2, s / 12), t + 0.07 * i, 0.5, 0.075);
        this.tone("triangle", base * 2 * Math.pow(2, s / 12), t + 0.07 * i, 0.3, 0.028);
      });
      this.noiseBurst(t, 0.5, 0.035, 3000, 7000);
    }
  }

  sfxStageUp(stage: number): void {
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    const m = STAGE_MUSIC[Math.max(0, Math.min(STAGE_MUSIC.length - 1, stage))];
    const notes = [0, 1, 2, 3, 4, 5, 6, 7];
    notes.forEach((n, i) => {
      const midi = m.scale[n % m.scale.length] + 12 + (n >= m.scale.length ? 12 : 0);
      this.tone("sine", midiToFreq(midi), t + i * 0.075, 1.1, 0.07);
      this.tone("triangle", midiToFreq(midi) * 2, t + i * 0.075, 0.6, 0.022);
    });
    this.noiseBurst(t, 1.6, 0.05, 400, 5200);
  }

  sfxStart(): void {
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    this.noiseBurst(t, 0.7, 0.045, 260, 4600);
    this.tone("sine", midiToFreq(74), t + 0.05, 0.9, 0.075);
    this.tone("sine", midiToFreq(81), t + 0.16, 0.9, 0.055);
  }

  sfxDie(): void {
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    this.tone("sawtooth", 190, t, 1.0, 0.09, undefined, 42);
    this.tone("sine", 78, t, 0.8, 0.22, undefined, 34);
    this.noiseBurst(t, 0.9, 0.075, 1800, 140);
    this.tone("triangle", midiToFreq(50), t + 0.05, 1.4, 0.05, undefined, midiToFreq(38));
  }

  sfxUi(up = true): void {
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    const base = midiToFreq(74);
    this.tone("sine", up ? base : base * 0.85, t, 0.22, 0.05);
    this.tone("sine", up ? base * 1.5 : base * 0.63, t + 0.07, 0.26, 0.035);
  }

  sfxBonusGone(): void {
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    this.tone("sine", midiToFreq(69), ctx.currentTime, 0.4, 0.035, undefined, midiToFreq(62));
  }

  dispose(): void {
    this.stopMusic();
    this.drain(0.2, 0);
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) void ctx.close().catch(() => undefined);
  }
}
