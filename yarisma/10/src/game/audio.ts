type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

class GardenAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientStarted = false;
  private enabled = true;
  private playing = false;

  unlock() {
    try {
      if (!this.context) {
        const Constructor = window.AudioContext || (window as AudioWindow).webkitAudioContext;
        if (!Constructor) return;
        this.context = new Constructor();
        this.master = this.context.createGain();
        this.master.gain.value = this.enabled ? 0.42 : 0;
        this.master.connect(this.context.destination);
        this.createAmbient();
      }
      if (this.context.state === 'suspended') void this.context.resume();
    } catch {
      // The game remains fully playable if a browser does not support Web Audio.
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(enabled ? 0.42 : 0, this.context.currentTime, 0.12);
    }
  }

  setPlaying(playing: boolean) {
    this.playing = playing;
    if (this.context && this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(playing ? 0.11 : 0, this.context.currentTime, 0.6);
    }
  }

  private createAmbient() {
    if (!this.context || !this.master || this.ambientStarted) return;
    this.ambientStarted = true;
    const ctx = this.context;
    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.3;
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.master);
    [110, 164.81, 220.2].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      const voice = ctx.createGain();
      voice.gain.value = index === 0 ? 0.45 : 0.19;
      oscillator.connect(voice);
      voice.connect(filter);
      oscillator.start();
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 200;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    this.ambientGain.gain.setTargetAtTime(this.playing ? 0.11 : 0, ctx.currentTime, 0.6);
  }

  private tone(frequency: number, duration: number, volume: number, delay = 0, type: OscillatorType = 'sine', endFrequency?: number) {
    if (!this.context || !this.master || !this.enabled) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  play(kind: 'eat' | 'start' | 'go' | 'death' | 'level' | 'turn' | 'pause' | 'resume' | 'win' | 'ui') {
    this.unlock();
    switch (kind) {
      case 'eat':
        this.tone(659.25, 0.18, 0.23, 0, 'sine');
        this.tone(987.77, 0.22, 0.15, 0.065, 'sine');
        this.tone(1318.51, 0.2, 0.07, 0.13, 'triangle');
        this.tone(220, 0.13, 0.12, 0, 'sine', 140);
        break;
      case 'start':
        [329.63, 440, 659.25].forEach((note, i) => this.tone(note, 0.24, 0.11, i * 0.12));
        break;
      case 'go':
        this.tone(880, 0.24, 0.14, 0, 'sine');
        this.tone(1320, 0.26, 0.08, 0.04, 'sine');
        break;
      case 'death':
        this.tone(185, 0.6, 0.28, 0, 'triangle', 48);
        [392, 329.63, 261.63].forEach((note, i) => this.tone(note, 0.32, 0.13, 0.1 + i * 0.14, 'sine'));
        break;
      case 'level':
        [523.25, 659.25, 783.99, 1046.5].forEach((note, i) => this.tone(note, 0.3, 0.16, i * 0.1));
        break;
      case 'turn':
        this.tone(340, 0.065, 0.035, 0, 'sine', 440);
        break;
      case 'pause':
        this.tone(440, 0.16, 0.1);
        this.tone(329.63, 0.2, 0.08, 0.09);
        break;
      case 'resume':
        this.tone(329.63, 0.16, 0.1);
        this.tone(440, 0.2, 0.1, 0.08);
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((note, i) => this.tone(note, 0.45, 0.18, i * 0.13));
        break;
      case 'ui':
        this.tone(540, 0.075, 0.06);
        break;
    }
  }
}

export const audio = new GardenAudio();
