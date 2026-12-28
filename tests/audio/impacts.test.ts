import { describe, expect, test } from 'vitest';
import { findImpacts, FULL_IMPACT_SPEED } from '../../src/audio/impacts';
import { FPS, simulateThrow, type Recording } from '../../src/physics/simulate';

/** One-die recording from a list of heights, one per frame. */
function recordingOf(...heights: number[][]): Recording {
  const frameCount = heights[0].length;
  return {
    frameCount,
    positions: heights.map((ys) => Float32Array.from(ys.flatMap((y) => [0, y, 0]))),
    quaternions: heights.map(() => new Float32Array(frameCount * 4)),
    resultFaces: heights.map(() => 0),
  };
}

/** Free fall from `h` under gravity `g` (units/s²) onto y = r, then rest. */
function drop(h: number, frames: number, g = 60, r = 0.5): number[] {
  return Array.from({ length: frames }, (_, f) => Math.max(r, h - 0.5 * g * (f / FPS) ** 2));
}

describe('findImpacts', () => {
  test('a die dropped onto the table yields one impact when it lands', () => {
    const ys = drop(4, 40);
    const landing = ys.findIndex((y) => y === 0.5);
    const impacts = findImpacts(recordingOf(ys));
    expect(impacts).toHaveLength(1);
    expect(impacts[0].die).toBe(0);
    expect(Math.abs(impacts[0].frame - landing)).toBeLessThanOrEqual(1);
  });

  test('a resting die yields no impacts', () => {
    expect(findImpacts(recordingOf(Array(60).fill(0.5)))).toEqual([]);
  });

  test('a bounce yields a weaker second impact', () => {
    const first = drop(4, 25);
    // Bounce: leave the table at 8 units/s and fall back (y = 0.5 + 8t - 30t²), then rest.
    const arc = Array.from({ length: 20 }, (_, f) => Math.max(0.5, 0.5 + 8 * ((f + 1) / FPS) - 30 * ((f + 1) / FPS) ** 2));
    const impacts = findImpacts(recordingOf([...first, ...arc, ...Array(10).fill(0.5)]));
    expect(impacts.length).toBeGreaterThanOrEqual(2);
    expect(impacts[1].strength).toBeLessThan(impacts[0].strength);
  });

  test('strength is clamped to [0, 1]', () => {
    const fast = [20, 10, 0.5, 0.5];
    const [hit] = findImpacts(recordingOf(fast));
    expect(hit.strength).toBe(1);
    expect((20 - 10) * FPS).toBeGreaterThan(FULL_IMPACT_SPEED);
  });

  test('impacts of several dice come out in frame order', () => {
    const impacts = findImpacts(recordingOf(drop(6, 40), drop(2, 40)));
    expect(impacts.map((i) => i.die)).toEqual([1, 0]);
  });

  test('a real 3d6 throw gives at least one impact per die', () => {
    const rec = simulateThrow([{ kind: 'd6' }, { kind: 'd6' }, { kind: 'd6' }], { width: 7, depth: 10 }, () => 0.5);
    const dice = new Set(findImpacts(rec).map((i) => i.die));
    expect(dice).toEqual(new Set([0, 1, 2]));
  });
});
