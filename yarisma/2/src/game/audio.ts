// Tüm sesler WebAudio ile üretilir: tel çalgı (Karplus-Strong), darbuka, porselen çınlaması.

const A = 220;
// Hicaz dizisi (La): La Si♭ Do♯ Re Mi Fa Sol La
const HICAZ = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19, 20, 22, 24];
const note = (deg: number, oct = 1) => A * oct * Math.pow(2, HICAZ[Math.max(0, Math.min(HICAZ.length - 1, deg))] / 12);

// 8'lik notalar; -1 = sus
const PHRASES = [
  [0, -1, 2, 3, 4, -1, 3, 2, 3, -1, 2, 1, 0, -1, -1, -1],
  [4, -1, 4, 5, 4, 3, 2, -1, 3, 4, 3, 2, 1, -1, 2, -1],
  [7, -1, 6, 5, 4, -1, 5, 4, 3, -1, 4, 3, 2, 1, 0, -1],
  [4, 5, 6, 7, -1, 7, 8, 7, 6, 5, 4, -1, 3, -1, 4, -1],
  [2, -1, 3, 2, 1, -1, 2, 1, 0, -1, 1, 2, 0, -1, -1, -1],
];
const ORDER = [0, 1, 0, 4, 2, 3, 2, 4];

export class Audio {
  ctx: AudioContext | null = null;
  muted = false;
  intensity = 0; // 0: sakin, 1: ritimli
  private master!: GainNode;
  private music!: GainNode;
  private fx!: GainNode;
  private verb!: ConvolverNode;
  private noise!: AudioBuffer;
  private cache = new Map<number, AudioBuffer>();
  private step = 0;
  private nextTime = 0;
  private timer: number | undefined;

  start() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(comp);
    this.music = ctx.createGain();
    this.music.gain.value = 0.5;
    this.music.connect(this.master);
    this.fx = ctx.createGain();
    this.fx.gain.value = 0.8;
    this.fx.connect(this.master);

    const len = ctx.sampleRate * 2;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.verb = ctx.createConvolver();
    this.verb.buffer = ir;
    const vg = ctx.createGain();
    vg.gain.value = 0.28;
    this.verb.connect(vg);
    vg.connect(this.master);

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

    this.nextTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  dispose() {
    window.clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.value = this.muted ? 0 : 0.8;
  }

  private pluckBuffer(freq: number) {
    const ctx = this.ctx!;
    const key = Math.round(freq * 10);
    let b = this.cache.get(key);
    if (b) return b;
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 1.4);
    b = ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    const p = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(p);
    let prev = 0;
    for (let i = 0; i < p; i++) {
      prev = (Math.random() * 2 - 1) * 0.6 + prev * 0.4;
      ring[i] = prev;
    }
    for (let i = 0; i < len; i++) {
      const j = i % p;
      const v = ring[j];
      ring[j] = (v + ring[(j + 1) % p]) * 0.4975;
      d[i] = v * Math.min(1, (len - i) / (sr * 0.1));
    }
    this.cache.set(key, b);
    return b;
  }

  private pluck(freq: number, t: number, vol: number, out: AudioNode) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.pluckBuffer(freq);
    const g = ctx.createGain();
    g.gain.value = vol;
    s.connect(g);
    g.connect(out);
    g.connect(this.verb);
    s.start(t);
  }

  private tone(freq: number, t: number, dur: number, vol: number, type: OscillatorType, out: AudioNode, slideTo?: number, wet = true) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(out);
    if (wet) g.connect(this.verb);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(t: number, dur: number, vol: number, freq: number, type: BiquadFilterType, out: AudioNode) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(out);
    s.start(t, Math.random() * 0.4);
    s.stop(t + dur + 0.02);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    const eighth = 60 / 100 / 2;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.18) {
      const t = this.nextTime;
      const s = this.step % 16;
      const bar = Math.floor(this.step / 16);
      const ph = PHRASES[ORDER[bar % ORDER.length]];
      const deg = ph[s];
      if (deg >= 0) {
        this.pluck(note(deg, 2), t, 0.16, this.music);
        // kanun tremolosu
        if (ph[(s + 1) % 16] < 0) this.pluck(note(deg, 2), t + eighth * 0.5, 0.07, this.music);
      }
      if (s === 0 || s === 8) this.pluck(note(0, 0.5), t, 0.3, this.music);
      if (s === 6 || s === 14) this.pluck(note(4, 0.5), t, 0.16, this.music);
      if (this.intensity > 0) {
        const m = s % 8; // maksum
        if (m === 0 || m === 4) this.tone(130, t, 0.22, 0.28, "sine", this.music, 62, false);
        if (m === 1 || m === 3 || m === 6) this.hiss(t, 0.07, 0.16, 3200, "bandpass", this.music);
        if (m === 7) this.hiss(t, 0.03, 0.06, 6000, "highpass", this.music);
      }
      this.step++;
      this.nextTime += eighth;
    }
  }

  eat(combo: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const d = Math.min(7, combo % 8);
    this.pluck(note(d, 2), t, 0.55, this.fx);
    this.pluck(note(d + 2, 2), t + 0.07, 0.5, this.fx);
    this.tone(180, t, 0.1, 0.25, "sine", this.fx, 420, false);
  }

  glaze(n: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const count = Math.min(10, 3 + Math.floor(n / 4));
    for (let i = 0; i < count; i++) {
      const f = note(i + 2, 4);
      const at = t + i * 0.055;
      this.tone(f, at, 0.7, 0.09, "sine", this.fx);
      this.tone(f * 2.76, at, 0.25, 0.035, "sine", this.fx);
    }
    this.hiss(t, 0.5, 0.08, 5000, "highpass", this.fx);
  }

  gold() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 2, 4, 7, 9].forEach((d, i) => this.tone(note(d, 4), t + i * 0.05, 0.4, 0.1, "triangle", this.fx));
  }

  turn() {
    if (!this.ctx) return;
    this.hiss(this.ctx.currentTime, 0.035, 0.07, 1800, "bandpass", this.fx);
  }

  die() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(220, t, 0.5, 0.4, "sawtooth", this.fx, 45);
    this.hiss(t, 0.35, 0.5, 900, "lowpass", this.fx);
    for (let i = 0; i < 16; i++) {
      const at = t + 0.05 + Math.random() * 0.6;
      this.tone(1200 + Math.random() * 3200, at, 0.18, 0.06, "sine", this.fx);
      this.hiss(at, 0.05, 0.12, 4000, "highpass", this.fx);
    }
    [4, 3, 1, 0].forEach((d, i) => this.pluck(note(d, 1), t + 0.6 + i * 0.22, 0.5, this.fx));
  }

  fanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 2, 3, 4, 5, 6, 7, 9].forEach((d, i) => this.pluck(note(d, 2), t + i * 0.1, 0.5, this.fx));
    [0, 2, 4, 7].forEach((d) => this.tone(note(d, 2), t + 0.85, 1.8, 0.09, "triangle", this.fx));
    for (let i = 0; i < 8; i++) this.tone(note(i + 3, 4), t + 0.9 + i * 0.09, 0.6, 0.05, "sine", this.fx);
  }
}
