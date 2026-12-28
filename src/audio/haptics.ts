import { createLimiter } from './limiter';

type Vibrate = (ms: number) => boolean;

const MIN_MS = 8;
const EXTRA_MS = 22;
const GAP_MS = 90;
/** Softer hits than this are tumbles, felt as noise rather than a hit. */
const MIN_STRENGTH = 0.35;
/** A big roll must feel like a few knocks, never a continuous buzz. */
const MAX_PER_ROLL = 5;

function browserVibrate(): Vibrate | undefined {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return undefined;
  return (ms) => navigator.vibrate(ms);
}

export type Haptics = { newRoll(): void; impact(strength: number): void };

/** Short buzz per die hit, rate-limited so a handful of dice never turn into one long rumble. */
export function createHaptics(vibrate: Vibrate | undefined = browserVibrate(), now?: () => number): Haptics {
  const limiter = createLimiter(1, GAP_MS, now);
  let thisRoll = 0;
  return {
    newRoll() {
      thisRoll = 0;
    },
    impact(strength) {
      if (!vibrate || strength < MIN_STRENGTH || thisRoll >= MAX_PER_ROLL || !limiter.allow()) return;
      thisRoll++;
      try {
        vibrate(Math.round(MIN_MS + strength * EXTRA_MS));
      } catch {
        // Some browsers throw when vibration is blocked; the roll goes on silently.
      }
    },
  };
}
