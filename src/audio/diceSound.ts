import type { DieKind } from '../dice/models';
import { createLimiter } from './limiter';

/** Base click pitch (Hz): smaller dice sound higher. */
const BASE_FREQ: Record<DieKind, number> = {
  d4: 3400,
  d6: 2800,
  d8: 2600,
  d10: 2400,
  d10tens: 2400,
  d12: 2100,
  d20: 1800,
};
const PITCH_SPREAD = 0.08;
const MAX_GAIN = 0.6;
const MASTER_GAIN = 0.8;
const NOISE_SECONDS = 0.25;
const MAX_VOICES = 4;
const VOICE_WINDOW_MS = 50;

export type Voice = { freq: number; decayMs: number; gain: number };

/** Sound parameters for one hit. Pure, so pitch/volume rules are testable without audio. */
export function impactVoice(kind: DieKind, strength: number, rand: () => number = Math.random): Voice {
  const s = Math.max(0, Math.min(1, strength));
  return {
    freq: BASE_FREQ[kind] * (1 + (rand() * 2 - 1) * PITCH_SPREAD),
    decayMs: 25 + s * 55,
    gain: 0.08 + s * (MAX_GAIN - 0.08),
  };
}

export type DiceSound = { unlock(): void; impact(kind: DieKind, strength: number): void };

type AudioContextCtor = new () => AudioContext;

function audioContextCtor(): AudioContextCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext;
}

/**
 * Synthesised dice clicks: a burst of filtered noise per hit, no sound files.
 * The context is created on the first `unlock()` (a user tap), as browsers require.
 */
export function createDiceSound(): DiceSound {
  let ctx: AudioContext | null = null;
  let noise: AudioBuffer | null = null;
  let master: GainNode | null = null;
  let broken = false;
  const limiter = createLimiter(MAX_VOICES, VOICE_WINDOW_MS);

  function setUp(): void {
    const Ctor = audioContextCtor();
    if (!Ctor) {
      broken = true;
      return;
    }
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = MASTER_GAIN;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * NOISE_SECONDS), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  return {
    unlock() {
      if (broken) return;
      try {
        if (!ctx) setUp();
        if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      } catch {
        broken = true;
      }
    },
    impact(kind, strength) {
      if (!ctx || !noise || !master || ctx.state !== 'running' || !limiter.allow()) return;
      const voice = impactVoice(kind, strength);
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = voice.freq;
      band.Q.value = 8;
      const env = ctx.createGain();
      env.gain.setValueAtTime(voice.gain, t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + voice.decayMs / 1000);
      src.connect(band).connect(env).connect(master);
      src.start(t, Math.random() * (NOISE_SECONDS - 0.1));
      src.stop(t + voice.decayMs / 1000 + 0.02);
    },
  };
}
