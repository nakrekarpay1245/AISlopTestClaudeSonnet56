import { Direction, GamePhase } from '../types/game';

const YO_SCALE_HZ = [
  146.83, // D3
  164.81, // E3
  196.0,  // G3
  220.0,  // A3
  246.94, // B3
  293.66, // D4
  329.63, // E4
  392.0,  // G4
  440.0,  // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
];

const ARPEGGIO_PATTERN = [5, 7, 8, 10, 8, 7, 9, 6, 5, 8, 10, 12, 10, 8, 7, 6];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private unlocked = false;
  private schedulerTimer: number | null = null;
  private stepIndex = 0;

  private currentPhase: GamePhase = 'TITLE';
  private currentStage = 0;
  private currentCombo = 1;
  private isSurging = false;

  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.78, now, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.78;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.38;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;

      this.reverbNode = this.createReverb(2.1, 2.8);
      const reverbSend = this.ctx.createGain();
      reverbSend.gain.value = 0.34;

      this.musicGain.connect(compressor);
      this.musicGain.connect(reverbSend);
      this.sfxGain.connect(compressor);
      this.sfxGain.connect(reverbSend);

      reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(compressor);

      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(1.5);
      this.startDrone();
      this.startMusicScheduler();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  public syncState(phase: GamePhase, stageIndex: number, combo: number, surging: boolean): void {
    this.currentPhase = phase;
    this.currentStage = stageIndex;
    this.currentCombo = combo;
    this.isSurging = surging;

    if (this.droneGain && this.ctx) {
      const target =
        phase === 'PLAYING' ? (surging ? 0.11 : 0.075) : phase === 'TITLE' ? 0.055 : 0.035;
      this.droneGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
  }

  private createNoiseBuffer(durationSec: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createReverb(durationSec: number, decay: number): ConvolverNode {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  private startDrone(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.Q.value = 1.2;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.05, now);

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'triangle';
    this.droneOsc1.frequency.value = 73.42; // D2

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'sine';
    this.droneOsc2.frequency.value = 110.0; // A2

    this.droneOsc1.connect(filter);
    this.droneOsc2.connect(filter);
    filter.connect(this.droneGain);
    this.droneGain.connect(this.musicGain);

    this.droneOsc1.start(now);
    this.droneOsc2.start(now);
  }

  private startMusicScheduler(): void {
    if (this.schedulerTimer !== null) return;
    this.schedulerTimer = window.setInterval(() => {
      if (!this.ctx || !this.unlocked || this.muted || this.ctx.state !== 'running') return;
      this.tickMusicStep();
    }, 240);
  }

  private tickMusicStep(): void {
    if (!this.ctx || !this.musicGain) return;
    const step = this.stepIndex++;
    const now = this.ctx.currentTime;

    if (this.currentPhase === 'GAMEOVER' || this.currentPhase === 'PAUSED') {
      // Sparse gentle harmonic chime every 8 steps
      if (step % 8 === 0) {
        const idx = ARPEGGIO_PATTERN[(step / 8) % ARPEGGIO_PATTERN.length | 0];
        this.playKotoPluck(YO_SCALE_HZ[idx], now, 0.08, 1.8);
      }
      return;
    }

    if (this.currentPhase === 'TITLE') {
      // Calm meditative koto melody
      if (step % 3 === 0) {
        const idx = ARPEGGIO_PATTERN[(step / 3) % ARPEGGIO_PATTERN.length | 0];
        this.playKotoPluck(YO_SCALE_HZ[idx], now, 0.11, 1.5);
      }
      if (step % 12 === 0) {
        this.playKotoPluck(YO_SCALE_HZ[0], now, 0.12, 2.2);
      }
      return;
    }

    // PLAYING: active rhythmic Hirajoshi/Yo accompaniment scaling with stage & combo
    const density = this.isSurging ? 1 : this.currentStage >= 2 ? 1 : 2;
    if (step % density === 0) {
      const patternPos = (step + this.currentStage * 3) % ARPEGGIO_PATTERN.length;
      const scaleShift = this.currentCombo >= 4 ? 1 : 0;
      const noteIdx = Math.min(YO_SCALE_HZ.length - 1, ARPEGGIO_PATTERN[patternPos] + scaleShift);
      const vol = this.isSurging ? 0.13 : 0.105;
      this.playKotoPluck(YO_SCALE_HZ[noteIdx], now, vol, 0.95);
    }

    // Bass anchor on downbeats
    if (step % 4 === 0) {
      const bassIdx = step % 16 === 8 ? 3 : 0; // A3 or D3
      this.playKotoPluck(YO_SCALE_HZ[bassIdx] * 0.5, now, 0.14, 1.4);
    }

    // Soft bamboo percussion pulse
    if (step % 2 === 0) {
      this.playBambooTick(now, step % 4 === 0 ? 0.07 : 0.038, step % 4 === 0 ? 480 : 690);
    }
  }

  private playKotoPluck(freq: number, time: number, volume: number, duration: number): void {
    if (!this.ctx || !this.musicGain) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 5.2, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 1.1), time + duration * 0.65);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.28;

    osc1.connect(filter);
    osc2.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.05);
    osc2.stop(time + duration + 0.05);
  }

  private playBambooTick(time: number, volume: number, pitchHz: number): void {
    if (!this.ctx || !this.musicGain) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitchHz, time);
    osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.45, time + 0.045);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.07);
  }

  public playTurn(dir: Direction): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const pitchMap: Record<Direction, number> = {
      UP: 540,
      RIGHT: 490,
      DOWN: 430,
      LEFT: 465,
    };

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitchMap[dir], now);
    osc.frequency.exponentialRampToValueAtTime(pitchMap[dir] * 0.65, now + 0.032);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playEat(combo: number, isLotus: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const baseIdx = Math.min(YO_SCALE_HZ.length - 4, 5 + (combo - 1));
    const notes = isLotus
      ? [YO_SCALE_HZ[baseIdx], YO_SCALE_HZ[baseIdx + 2], YO_SCALE_HZ[baseIdx + 3], YO_SCALE_HZ[baseIdx + 5] || 1174.66]
      : [YO_SCALE_HZ[baseIdx], YO_SCALE_HZ[baseIdx + 2]];

    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * (isLotus ? 0.055 : 0.04);

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const harmonic = this.ctx.createOscillator();
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(freq * 2.0, t);

      const harmGain = this.ctx.createGain();
      harmGain.gain.value = 0.22;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(isLotus ? 0.22 : 0.19, t + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (isLotus ? 0.65 : 0.42));

      osc.connect(gain);
      harmonic.connect(harmGain);
      harmGain.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      harmonic.start(t);
      osc.stop(t + 0.7);
      harmonic.stop(t + 0.7);
    });
  }

  public playStageUp(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Deep resonant kiln gong
    const gong = this.ctx.createOscillator();
    gong.type = 'sine';
    gong.frequency.setValueAtTime(146.83, now);
    gong.frequency.exponentialRampToValueAtTime(142.0, now + 1.8);

    const overtone = this.ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(293.66 * 1.18, now);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(0.12, now);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

    const gongGain = this.ctx.createGain();
    gongGain.gain.setValueAtTime(0.0001, now);
    gongGain.gain.linearRampToValueAtTime(0.32, now + 0.018);
    gongGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

    gong.connect(gongGain);
    overtone.connect(overGain);
    overGain.connect(gongGain);
    gongGain.connect(this.sfxGain);

    gong.start(now);
    overtone.start(now);
    gong.stop(now + 2.2);
    overtone.stop(now + 1.1);
  }

  public playMonolithWarn(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(246.94, now + 0.25);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playStart(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [293.66, 392.0, 440.0, 587.33].forEach((freq, idx) => {
      const t = now + idx * 0.045;
      this.playKotoPluck(freq, t, 0.18, 0.9);
    });
  }

  public playShatter(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Low impact thud
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.32);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.45, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.4);

    // 2. Crisp porcelain crack noise burst
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 3400;
      hp.Q.value = 1.4;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.35, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.25);
    }

    // 3. Staggered tumbling ceramic shard clinks
    const shardFreqs = [1820, 2410, 1460, 2980, 2120, 3340, 1690];
    shardFreqs.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const delay = 0.015 + i * 0.032 + Math.random() * 0.025;
      const t = now + delay;

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t + 0.14);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11 / (1 + i * 0.15), t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }
}

export const soundEngine = new SoundEngine();
