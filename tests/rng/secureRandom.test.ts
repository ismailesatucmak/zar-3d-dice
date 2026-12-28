import { describe, expect, test } from 'vitest';
import { createSecureRandom } from '../../src/rng/secureRandom';

describe('createSecureRandom', () => {
  test('returns values within 1..sides', () => {
    const rng = createSecureRandom();
    for (let i = 0; i < 10_000; i++) {
      const v = rng(6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      expect(Number.isInteger(v)).toBe(true);
    }
  });

  test('uses rejection sampling', () => {
    const values = [0xffffffff, 0];
    let calls = 0;
    const rng = createSecureRandom((buf) => {
      buf[0] = values[calls++];
    });
    expect(rng(6)).toBe(1);
    expect(calls).toBe(2);
  });

  test('is roughly uniform', () => {
    const rng = createSecureRandom();
    const counts = new Array(21).fill(0);
    for (let i = 0; i < 200_000; i++) counts[rng(20)]++;
    for (let face = 1; face <= 20; face++) {
      expect(counts[face]).toBeGreaterThan(9_500);
      expect(counts[face]).toBeLessThan(10_500);
    }
  });
});
