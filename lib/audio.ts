import { SoundProfile } from './types';

export type TypewriterSound = 'key' | 'space' | 'backspace' | 'return' | 'bell' | 'feed' | 'page' | 'ink' | 'ribbon' | 'clip';

const SOUNDS: TypewriterSound[] = ['key', 'space', 'backspace', 'return', 'bell', 'feed', 'page', 'ink', 'ribbon', 'clip'];
const TAKES = 4;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function synthesize(ctx: AudioContext, sound: TypewriterSound, take: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const durations: Record<TypewriterSound, number> = {
    key: 0.09,
    backspace: 0.09,
    space: 0.12,
    return: 0.55,
    bell: 1.1,
    feed: 0.42,
    page: 0.5,
    ink: 0.72,
    ribbon: 0.14,
    clip: 0.075,
  };
  const length = Math.max(1, Math.floor(durations[sound] * rate));
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);

  const rand = mulberry32(take * 977 + sound.length * 131 + sound.charCodeAt(0) * 17 + 7);
  const noise = () => rand() * 2 - 1;
  const pitchShift = 1 + take * 0.035;

  let lowPassed = 0;
  let highPassed = 0;
  let previousNoise = 0;

  for (let i = 0; i < length; i++) {
    const t = i / rate;
    let value = 0;

    const click = (start: number, brightness: number, decay: number, gain: number) => {
      if (t < start) return 0;
      const local = t - start;
      const raw = noise();
      highPassed = brightness * (highPassed + raw - previousNoise);
      previousNoise = raw;
      return highPassed * Math.exp(-local / decay) * gain;
    };

    const thud = (start: number, frequency: number, decay: number, gain: number) => {
      if (t < start) return 0;
      const local = t - start;
      return Math.sin(2 * Math.PI * frequency * pitchShift * local) * Math.exp(-local / decay) * gain;
    };

    switch (sound) {
      case 'key':
        value += click(0, 0.55, 0.004, 0.34);
        value += thud(0, 240, 0.012, 0.17);
        break;
      case 'backspace':
        value += click(0, 0.55, 0.004, 0.28);
        value += thud(0, 195, 0.012, 0.14);
        break;
      case 'space':
        value += click(0, 0.5, 0.006, 0.26);
        value += thud(0, 168, 0.016, 0.19);
        break;
      case 'return':
        for (let step = 0; step < 9; step++) {
          value += click(step * 0.032, 0.8, 0.003, 0.32);
        }
        value += click(0.33, 0.7, 0.012, 0.85);
        value += thud(0.33, 95, 0.06, 0.78);
        break;
      case 'page': {
        const swell = Math.sin(Math.PI * Math.min(1, t / 0.32));
        value += noise() * 0.16 * swell * swell;
        value += thud(0.3, 90, 0.05, 0.24);
        value += click(0.3, 0.5, 0.01, 0.12);
        break;
      }
      case 'feed':
        for (let step = 0; step < 7; step++) {
          value += click(0.02 + step * 0.045, 0.7, 0.004, 0.3);
        }
        value += noise() * 0.05 * Math.sin(Math.PI * Math.min(1, t / 0.38));
        value += thud(0, 70, 0.12, 0.16);
        break;
      case 'bell': {
        const ring =
          Math.sin(2 * Math.PI * 2093 * t) * 0.5 +
          Math.sin(2 * Math.PI * 4186 * 1.003 * t) * 0.22 +
          Math.sin(2 * Math.PI * 5422 * t) * 0.1;
        value += ring * Math.exp(-t / 0.35) * 0.55;
        value += click(0, 0.9, 0.003, 0.36);
        break;
      }
      case 'ink': {
        // Liquid drop plink followed by a soft absorbent paper-wash sigh.
        const freq = 340 + 480 * Math.min(1, t / 0.06);
        const drop = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / 0.032) * 0.22;
        const swell = Math.sin(Math.PI * Math.min(1, t / 0.68));
        const wash = noise() * 0.16 * swell * swell * Math.exp(-t / 0.55);
        value = drop + wash;
        break;
      }
      case 'ribbon': {
        // Crisp two-stage mechanical brass selector detent click.
        value += click(0, 0.85, 0.0025, 0.42);
        value += thud(0, 620, 0.009, 0.18);
        value += click(0.038, 0.9, 0.003, 0.52);
        value += thud(0.038, 410, 0.014, 0.22);
        break;
      }
      case 'clip': {
        // Delicate brass detent / stationery tick.
        value += click(0, 0.82, 0.002, 0.28);
        value += thud(0, 880, 0.008, 0.12);
        break;
      }
    }

    const alpha = sound === 'ink' ? 0.14 : 0.3;
    lowPassed += (value - lowPassed) * alpha;
    data[i] = Math.max(-1, Math.min(1, lowPassed));
  }

  return buffer;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<TypewriterSound, AudioBuffer[]>();
  private customBuffers = new Map<TypewriterSound, AudioBuffer>();
  private enabled = true;
  private volume = 0.75;
  private profile: SoundProfile = 'desktop';

  configure(enabled: boolean, volume: number, profile: SoundProfile = this.profile) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    this.profile = profile;
  }

  /** Lets users drop in their own recorded WAV/MP3 key or bell sample. */
  async loadCustomSample(sound: TypewriterSound, file: File): Promise<boolean> {
    this.wake();
    if (!this.ctx) return false;
    try {
      const arrayBuf = await file.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arrayBuf);
      this.customBuffers.set(sound, decoded);
      return true;
    } catch {
      return false;
    }
  }

  clearCustomSamples() {
    this.customBuffers.clear();
  }

  hasCustomSamples(): boolean {
    return this.customBuffers.size > 0;
  }

  wake() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      for (const sound of SOUNDS) {
        this.buffers.set(
          sound,
          Array.from({ length: TAKES }, (_, take) => synthesize(this.ctx!, sound, take)),
        );
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  play(sound: TypewriterSound, force = false) {
    if ((!this.enabled && !force) || this.volume <= 0) return;
    this.wake();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const custom = this.customBuffers.get(sound);
    const takes = this.buffers.get(sound);
    const buffer = custom ?? (takes?.length ? takes[Math.floor(Math.random() * takes.length)] : null);
    if (!buffer) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    // Shape machine personality via playback rate and gentle filter.
    const profileRate =
      sound === 'bell' || sound === 'ink' || sound === 'ribbon' || sound === 'clip'
        ? 1
        : this.profile === 'portable'
          ? 1.18
          : this.profile === 'felt'
            ? 0.84
            : 0.98;
    source.playbackRate.value =
      profileRate + (sound === 'bell' || sound === 'ink' || sound === 'ribbon' || sound === 'clip' ? 0 : (Math.random() - 0.5) * 0.08);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value =
      sound === 'ink'
        ? 1200
        : sound === 'ribbon' || sound === 'clip'
          ? 4200
          : this.profile === 'felt'
            ? 1100
            : this.profile === 'portable'
              ? 5200
              : 3400;

    const gain = ctx.createGain();
    const baseGain =
      sound === 'bell'
        ? 0.3
        : sound === 'feed'
          ? 0.4
          : sound === 'page'
            ? 0.55
            : sound === 'ink'
              ? 0.65
              : sound === 'ribbon'
                ? 0.34
                : sound === 'clip'
                  ? 0.22
                  : (this.profile === 'felt' ? 0.24 : 0.36) + Math.random() * 0.08;
    gain.gain.value = baseGain * this.volume;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.buffers.clear();
    }
  }
}

export const soundEngine = new SoundEngine();
