import { describe, expect, test } from 'vitest';
import { Quaternion } from 'three';
import { getDieModel, getResultFace, type DieKind } from '../../src/dice/models';
import { MAX_FRAMES, simulateThrow, type Recording } from '../../src/physics/simulate';

const KINDS: DieKind[] = ['d4', 'd6', 'd8', 'd10', 'd10tens', 'd12', 'd20'];
const BOUNDS = { width: 7, depth: 10 };

/** Small deterministic PRNG for reproducible tests (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finalQuat(rec: Recording, die: number): Quaternion {
  const q = rec.quaternions[die];
  const o = (rec.frameCount - 1) * 4;
  return new Quaternion(q[o], q[o + 1], q[o + 2], q[o + 3]);
}

describe('simulateThrow', () => {
  test.each(KINDS)('settles within MAX_FRAMES and face matches final pose — %s', (kind) => {
    const rand = seeded(kind.length * 977);
    for (let i = 0; i < 30; i++) {
      const rec = simulateThrow([{ kind }, { kind }], BOUNDS, rand);
      expect(rec.frameCount).toBeLessThanOrEqual(MAX_FRAMES);
      expect(rec.positions[0]).toHaveLength(rec.frameCount * 3);
      expect(rec.quaternions[0]).toHaveLength(rec.frameCount * 4);
      for (let d = 0; d < 2; d++) {
        const model = getDieModel(kind);
        const q = finalQuat(rec, d);
        expect(getResultFace(model, q)).toBe(rec.resultFaces[d]);
        // resting flat: the result face points (almost) straight up / down
        const n = model.faceInfo[rec.resultFaces[d]].normal.clone().applyQuaternion(q);
        expect(Math.abs(n.y)).toBeGreaterThan(0.9);
      }
    }
  });

  test('dice stay on table', () => {
    const rand = seeded(42);
    for (let i = 0; i < 20; i++) {
      const rec = simulateThrow(Array.from({ length: 6 }, () => ({ kind: 'd6' as const })), BOUNDS, rand);
      rec.positions.forEach((p) => {
        const o = (rec.frameCount - 1) * 3;
        expect(Math.abs(p[o])).toBeLessThan(BOUNDS.width / 2);
        expect(Math.abs(p[o + 2])).toBeLessThan(BOUNDS.depth / 2);
        expect(p[o + 1]).toBeGreaterThan(0);
        expect(p[o + 1]).toBeLessThan(2);
      });
    }
  });

  test('deterministic with seeded rand', () => {
    const a = simulateThrow([{ kind: 'd20' }, { kind: 'd8' }], BOUNDS, seeded(7));
    const b = simulateThrow([{ kind: 'd20' }, { kind: 'd8' }], BOUNDS, seeded(7));
    expect(a.frameCount).toBe(b.frameCount);
    expect(a.resultFaces).toEqual(b.resultFaces);
    expect(Array.from(a.positions[0])).toEqual(Array.from(b.positions[0]));
  });

  test('20 dice perf', () => {
    const t0 = performance.now();
    simulateThrow(Array.from({ length: 20 }, () => ({ kind: 'd6' as const })), BOUNDS, seeded(3));
    expect(performance.now() - t0).toBeLessThan(300);
  });
});
