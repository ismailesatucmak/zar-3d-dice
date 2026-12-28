import { FPS, type Recording } from '../physics/simulate';

/** A die hitting something hard enough to be heard: `frame` of the recording, `strength` 0–1. */
export type Impact = { frame: number; die: number; strength: number };

/** Falling slower than this (units/s) is a tumble, not a hit. */
export const MIN_IMPACT_SPEED = 2;
/** Falling this fast or faster is a full-strength hit. */
export const FULL_IMPACT_SPEED = 15;
/** A hit stops at least this share of the falling speed within one frame. */
const STOP_SHARE = 0.5;
/** A landing can straddle two frames; ignore the same die for this many frames after a hit. */
const SETTLE_FRAMES = 3;

function verticalSpeeds(positions: Float32Array, frameCount: number): number[] {
  const v = [0];
  for (let f = 1; f < frameCount; f++) v.push((positions[f * 3 + 1] - positions[(f - 1) * 3 + 1]) * FPS);
  return v;
}

/**
 * Moments a die's fall is suddenly stopped (table, wall or another die), found from the recording
 * alone so sound and vibration follow exactly what is on screen.
 */
export function findImpacts(recording: Recording): Impact[] {
  const impacts: Impact[] = [];
  recording.positions.forEach((positions, die) => {
    const v = verticalSpeeds(positions, recording.frameCount);
    for (let f = 1; f < v.length - 1; f++) {
      const falling = -v[f];
      if (falling < MIN_IMPACT_SPEED) continue;
      if (v[f + 1] <= v[f] * STOP_SHARE) continue; // still falling at least half as fast
      impacts.push({ frame: f, die, strength: Math.min(1, falling / FULL_IMPACT_SPEED) });
      f += SETTLE_FRAMES;
    }
  });
  return impacts.sort((a, b) => a.frame - b.frame || a.die - b.die);
}
