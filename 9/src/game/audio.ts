type AudioWindow = Window & typeof globalThis;

export class AbyssAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private nextNote = 0;
  private step = 0;
  private intensity = 0;
  private boss = false;
  private droneStarted = false;
  muted = localStorage.getItem('abis-muted') === '1';

  ensure() {
    if (!this.ctx) {
      const Ctx = (window as AudioWindow).AudioContext ||
        (window as AudioWindow & { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.reverb = this.ctx.createConvolver();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.musicBus.gain.value = 0.2;
      this.sfxBus.gain.value = 0.72;
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.reverb.connect(this.master);
      this.master.connect(this.ctx.destination);

      const length = this.ctx.sampleRate * 2.4;
      const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const data = impulse.getChannelData(c);
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2) * 0.42;
        }
      }
      this.reverb.buffer = impulse;
      this.startDrone();
      this.nextNote = this.ctx.currentTime + 0.05;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.nextNote < this.ctx.currentTime - 0.5) this.nextNote = this.ctx.currentTime + 0.05;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('abis-muted', this.muted ? '1' : '0');
    if (this.ctx && this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.linearRampToValueAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime + 0.08);
    }
  }

  setScene(intensity: number, boss: boolean, active: boolean) {
    this.intensity = intensity;
    this.boss = boss;
    if (this.ctx && this.musicBus) {
      const target = active ? (boss ? 0.25 : 0.2) : 0.055;
      this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
  }

  private startDrone() {
    if (!this.ctx || !this.musicBus || this.droneStarted) return;
    this.droneStarted = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.055;
    filter.connect(gain);
    gain.connect(this.musicBus);
    [43.65, 65.41, 87.31].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = i * 4 - 3;
      const g = this.ctx!.createGain();
      g.gain.value = i === 0 ? 0.7 : 0.16;
      osc.connect(g);
      g.connect(filter);
      osc.start();
    });
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.075;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
  }

  update() {
    if (!this.ctx || !this.musicBus || this.ctx.state !== 'running') return;
    const secondsPerStep = this.boss ? 0.145 : 0.19;
    if (this.nextNote < this.ctx.currentTime - 0.25) this.nextNote = this.ctx.currentTime + 0.05;
    let scheduled = 0;
    while (this.nextNote < this.ctx.currentTime + 0.16 && scheduled < 8) {
      this.scheduleStep(this.step, this.nextNote);
      this.nextNote += secondsPerStep;
      this.step = (this.step + 1) % 32;
      scheduled++;
    }
  }

  private scheduleStep(step: number, at: number) {
    const scale = this.boss ? [0, 1, 5, 6, 10] : [0, 3, 5, 7, 10];
    const root = this.boss ? 55 : 65.41;
    if (step % 4 === 0) {
      const degree = [0, 0, 2, 1][Math.floor(step / 4) % 4];
      this.tone(root * Math.pow(2, scale[degree] / 12) / 2, at, 0.5, 'sine', 0.12, this.musicBus!);
    }
    const gate = this.boss ? step % 2 === 0 : [0, 3, 6, 10, 12, 15, 19, 22, 26, 30].includes(step);
    if (gate) {
      const degree = scale[(step * 3 + Math.floor(step / 4)) % scale.length];
      const octave = step % 8 === 6 ? 4 : 2;
      this.tone(root * octave * Math.pow(2, degree / 12), at, 0.32, 'triangle', 0.032 + this.intensity * 0.018, this.musicBus!, 900);
    }
    if ((this.boss || this.intensity > 0.45) && step % 2 === 0) {
      this.noise(at, 0.045, 0.012 + this.intensity * 0.012, 4500, this.musicBus!);
    }
  }

  private tone(
    freq: number,
    at: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    destination: AudioNode,
    filterFreq = 1800,
    endFreq?: number,
  ) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), at + duration);
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    osc.start(at);
    osc.stop(at + duration + 0.04);
  }

  private noise(at: number, duration: number, volume: number, filterFreq: number, destination: AudioNode) {
    if (!this.ctx) return;
    const size = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start(at);
  }

  sfx(name: 'food' | 'surge' | 'pulse' | 'kill' | 'hurt' | 'shield' | 'beam' | 'bossHit' | 'upgrade' | 'start' | 'victory' | 'ui') {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'food':
        this.tone(330, t, 0.18, 'sine', 0.16, this.sfxBus, 2200, 660);
        this.tone(660, t + 0.055, 0.2, 'triangle', 0.07, this.reverb!, 2400, 990);
        break;
      case 'surge':
        [0, 4, 7, 12].forEach((n, i) => this.tone(330 * Math.pow(2, n / 12), t + i * 0.045, 0.28, 'sine', 0.11, this.reverb!, 2800));
        break;
      case 'pulse':
        this.tone(170, t, 0.52, 'sawtooth', 0.16, this.sfxBus, 1200, 42);
        this.noise(t, 0.34, 0.12, 740, this.reverb!);
        break;
      case 'kill':
        this.tone(240, t, 0.18, 'square', 0.07, this.sfxBus, 900, 90);
        this.noise(t, 0.12, 0.05, 1300, this.sfxBus);
        break;
      case 'hurt':
        this.tone(90, t, 0.8, 'sawtooth', 0.22, this.sfxBus, 620, 28);
        this.noise(t, 0.55, 0.2, 260, this.reverb!);
        break;
      case 'shield':
        this.tone(180, t, 0.5, 'sine', 0.16, this.reverb!, 2600, 880);
        break;
      case 'beam':
        this.tone(68, t, 0.48, 'sawtooth', 0.13, this.sfxBus, 850, 46);
        this.noise(t, 0.36, 0.09, 1100, this.sfxBus);
        break;
      case 'bossHit':
        this.tone(120, t, 0.7, 'square', 0.13, this.reverb!, 1500, 48);
        [0, 3, 7].forEach((n, i) => this.tone(440 * Math.pow(2, n / 12), t + i * 0.07, 0.4, 'sine', 0.08, this.reverb!));
        break;
      case 'upgrade':
        [0, 7, 12].forEach((n, i) => this.tone(220 * Math.pow(2, n / 12), t + i * 0.09, 0.6, 'triangle', 0.1, this.reverb!, 1800));
        break;
      case 'start':
        this.tone(110, t, 0.7, 'sine', 0.14, this.reverb!, 1200, 220);
        break;
      case 'victory':
        [0, 3, 7, 12, 15].forEach((n, i) => this.tone(220 * Math.pow(2, n / 12), t + i * 0.13, 1.1, 'sine', 0.1, this.reverb!, 2400));
        break;
      case 'ui':
        this.tone(440, t, 0.07, 'sine', 0.035, this.sfxBus, 1400, 520);
        break;
    }
  }
}
