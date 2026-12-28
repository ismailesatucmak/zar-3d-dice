import { describe, expect, test } from 'vitest';
import { surfaceRepeat } from '../../src/render/surfaceMaterial';

describe('surfaceRepeat', () => {
  test('repeats the texture once per tile across the plane', () => {
    expect(surfaceRepeat(80, 4)).toBe(20);
  });

  test('rejects a non-positive tile size', () => {
    expect(() => surfaceRepeat(80, 0)).toThrow();
  });
});
