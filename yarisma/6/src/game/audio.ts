// Fully procedural audio — no samples, no external files.
const PENTATONIC = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0, // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0, // A5
  987.77, // B5
  1174.66, // D6
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private reverbIn: DelayNode | null = null;
  private droneGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  constructor(muted = false) {
    this.muted = muted;
  }

  /** Must be called from a user gesture. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 18;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.18;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.85;
        this.master.connect(compressor);
        compressor.connect(this.ctx.destination);

        // Celestial echo: a short feedback delay with gentle lowpass
        const delay = this.ctx.createDelay(1.0);
        delay.delayTime.value = 0.26;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.26;
        const damp = this.ctx.createBiquadFilter();
        damp.type = 'lowpass';
        damp.frequency.value = 2600;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.34;
        delay.connect(damp);
        damp.connect(fb);
        fb.connect(delay);
        damp.connect(wet);
        wet.connect(this.master);
        this.reverbIn = delay;

        // Short noise buffer for sparkles / impacts
        const len = Math.floor(this.ctx.sampleRate * 0.6);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;

        this.buildDrone();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      // Audio is optional; never break gameplay.
    }
  }

  private buildDrone(): void {
    if (!this.ctx || !this.master) return;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    lp.Q.value = 0.7;
    g.connect(lp);
    lp.connect(this.master);
    this.droneGain = g;

    const freqs = [73.42, 110.0, 146.83, 220.4];
    const types: OscillatorType[] = ['sine', 'sine', 'triangle', 'sine'];
    const gains = [0.45, 0.28, 0.14, 0.06];
    freqs.forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      o.type = types[i];
      o.frequency.value = f;
      o.detune.value = (i % 2 === 0 ? 1 : -1) * (3 + i);
      const og = this.ctx!.createGain();
      og.gain.value = gains[i];
      o.connect(og);
      og.connect(g);
      o.start();
      this.droneOscs.push(o);
    });

    // Slow breathing LFO on filter cutoff
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 130;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start();
    this.droneOscs.push(lfo);
  }

  setDroneActive(active: boolean): void {
    if (!this.ctx || !this.droneGain) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.cancelScheduledValues(now);
    this.droneGain.gain.setTargetAtTime(active ? 0.08 : 0.028, now, 0.9);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.04);
  }

  isMuted(): boolean {
    return this.muted;
  }

  private tone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
    echo = true,
    delay = 0,
    frequencyEnd?: number
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (frequencyEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, frequencyEnd), t + duration);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g);
    g.connect(this.master);
    if (echo && this.reverbIn) g.connect(this.reverbIn);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  private sparkle(volume = 0.04, duration = 0.14, hp = 3200, delay = 0): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    if (this.reverbIn) g.connect(this.reverbIn);
    src.start(t);
    src.stop(t + duration + 0.01);
  }

  playStart(): void {
    this.unlock();
    this.tone(293.66, 0.7, 0.11, 'sine', true, 0);
    this.tone(440.0, 0.75, 0.09, 'triangle', true, 0.07);
    this.tone(587.33, 0.9, 0.08, 'sine', true, 0.14);
    this.sparkle(0.03, 0.25, 4000, 0.08);
  }

  playTurn(): void {
    this.tone(540 + Math.random() * 80, 0.045, 0.016, 'triangle', false);
  }

  playEat(combo: number, supernova = false): void {
    const idx = Math.min(Math.max(0, combo - 1), PENTATONIC.length - 1);
    const f = PENTATONIC[idx];
    this.tone(f, 0.48, 0.15, 'sine', true);
    this.tone(f * 2, 0.34, 0.045, 'triangle', true, 0.012);
    this.tone(f * 3, 0.2, 0.014, 'sine', true, 0.018);
    this.sparkle(0.035, 0.12, 4200);

    if (supernova) {
      [0, 2, 4, 7].forEach((step, i) => {
        const base = PENTATONIC[Math.min(4 + step, PENTATONIC.length - 1)];
        this.tone(base * 1.5, 0.6, 0.09, 'sine', true, 0.06 + i * 0.065);
      });
      this.sparkle(0.06, 0.35, 2500, 0.06);
    }
  }

  playStage(): void {
    [293.66, 369.99, 440.0, 587.33].forEach((f, i) => {
      this.tone(f, 1.2, 0.075, 'sine', true, i * 0.09);
    });
    this.sparkle(0.035, 0.5, 3400, 0.1);
  }

  playDeath(): void {
    this.tone(196, 0.95, 0.16, 'sawtooth', true, 0, 42);
    this.tone(185, 1.1, 0.1, 'sine', true, 0.03, 36);
    this.tone(98, 0.8, 0.12, 'triangle', false, 0, 32);
    this.sparkle(0.09, 0.4, 900);
  }

  playExpire(): void {
    this.tone(340, 0.32, 0.04, 'sine', false, 0, 180);
  }
}
