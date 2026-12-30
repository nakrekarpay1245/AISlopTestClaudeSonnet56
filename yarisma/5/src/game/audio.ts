const SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
const MELODY: Array<number | null> = [
  0,
  null,
  2,
  null,
  4,
  null,
  3,
  null,
  1,
  null,
  2,
  5,
  null,
  4,
  null,
  null,
];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private timer: number | undefined;
  private nextNote = 0;
  private musicStep = 0;
  private muted: boolean;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  get isMuted() {
    return this.muted;
  }

  ensure() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext;
      if (!AudioContextClass) return;
      this.ctx = new AudioContextClass();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 18;
      compressor.ratio.value = 5;
      this.master.gain.value = this.muted ? 0 : 0.82;
      this.musicGain.gain.value = 0.2;
      this.sfxGain.gain.value = 0.48;
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(compressor);
      compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(
      muted ? 0 : 0.82,
      this.ctx.currentTime,
      0.025,
    );
  }

  setPaused(paused: boolean) {
    if (!this.ctx || !this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(
      paused ? 0.075 : 0.2,
      this.ctx.currentTime,
      0.25,
    );
  }

  startMusic() {
    this.ensure();
    if (!this.ctx || this.timer !== undefined) return;
    this.nextNote = this.ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.scheduleMusic(), 100);
  }

  private scheduleMusic() {
    if (!this.ctx || !this.musicGain) return;
    if (this.nextNote < this.ctx.currentTime - 1) {
      this.nextNote = this.ctx.currentTime + 0.05;
    }
    while (this.nextNote < this.ctx.currentTime + 0.35) {
      const index = this.musicStep % MELODY.length;
      const note = MELODY[index];
      const beat = 60 / 76 / 2;
      if (note !== null) {
        const frequency = 196 * Math.pow(2, SCALE[note] / 12);
        this.tone(frequency, this.nextNote, 1.15, 0.075, "sine", 0.025, this.musicGain);
        if (this.musicStep % 4 === 2) {
          this.tone(
            frequency * 2,
            this.nextNote + 0.02,
            0.55,
            0.018,
            "sine",
            0.01,
            this.musicGain,
          );
        }
      }
      if (this.musicStep % 16 === 0) {
        const root = this.musicStep % 32 === 0 ? 98 : 87.31;
        [root, root * 1.5, root * 2].forEach((frequency, chordIndex) => {
          this.tone(
            frequency,
            this.nextNote + chordIndex * 0.03,
            4.8,
            0.035,
            "sine",
            0.8,
            this.musicGain!,
          );
        });
      }
      this.nextNote += beat;
      this.musicStep += 1;
    }
  }

  private tone(
    frequency: number,
    when: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    attack: number,
    destination: GainNode,
  ) {
    if (!this.ctx) return;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.start(when);
    oscillator.stop(when + duration + 0.05);
  }

  private sweep(
    from: number,
    to: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    whenOffset = 0,
  ) {
    if (!this.ctx || !this.sfxGain) return;
    const when = this.ctx.currentTime + whenOffset;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, when);
    oscillator.frequency.exponentialRampToValueAtTime(to, when + duration);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    oscillator.connect(gain);
    gain.connect(this.sfxGain);
    oscillator.start(when);
    oscillator.stop(when + duration + 0.05);
  }

  playStart() {
    this.ensure();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [0, 4, 7].forEach((interval, index) => {
      this.tone(
        293.66 * Math.pow(2, interval / 12),
        now + index * 0.075,
        0.7,
        0.12,
        "triangle",
        0.012,
        this.sfxGain!,
      );
    });
  }

  playEat(combo: number) {
    this.ensure();
    if (!this.ctx || !this.sfxGain) return;
    const degree = SCALE[(combo - 1) % SCALE.length];
    const frequency = 329.63 * Math.pow(2, degree / 12);
    const now = this.ctx.currentTime;
    this.tone(frequency, now, 0.32, 0.24, "triangle", 0.008, this.sfxGain);
    this.tone(frequency * 2, now + 0.02, 0.23, 0.075, "sine", 0.008, this.sfxGain);
    this.sweep(frequency * 0.75, frequency * 1.5, 0.18, 0.05, "sine");
  }

  playRealm() {
    this.ensure();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [0, 5, 7, 12].forEach((interval, index) => {
      this.tone(
        220 * Math.pow(2, interval / 12),
        now + index * 0.09,
        1.05,
        0.1,
        "sine",
        0.02,
        this.sfxGain!,
      );
    });
  }

  playDeath() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.sweep(170, 42, 0.82, 0.24, "sawtooth");
    this.sweep(92, 35, 1.05, 0.2, "sine", 0.04);
    const length = Math.floor(this.ctx.sampleRate * 0.42);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const decay = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * decay * decay;
    }
    const noise = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    noise.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.42);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  destroy() {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
  }
}