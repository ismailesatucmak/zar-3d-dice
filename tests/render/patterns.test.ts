import { describe, expect, test } from 'vitest';
import { patternStrokes } from '../../src/render/patterns';
import { FADED_OPACITY, fadedOpacity } from '../../src/render/playback';

describe('patternStrokes', () => {
  test('is deterministic for the same seed', () => {
    expect(patternStrokes('marble', 1024, 7)).toEqual(patternStrokes('marble', 1024, 7));
  });

  test('differs for another seed', () => {
    expect(patternStrokes('marble', 1024, 7)).not.toEqual(patternStrokes('marble', 1024, 8));
  });

  test('none draws nothing', () => {
    expect(patternStrokes('none', 1024, 1)).toEqual([]);
  });

  test('marble draws 6..10 veins, speckle 300..500 dots', () => {
    const marble = patternStrokes('marble', 1024, 3);
    expect(marble.length).toBeGreaterThanOrEqual(6);
    expect(marble.length).toBeLessThanOrEqual(10);
    const speckle = patternStrokes('speckle', 1024, 3);
    expect(speckle.length).toBeGreaterThanOrEqual(300);
    expect(speckle.length).toBeLessThanOrEqual(500);
    expect(speckle.every((s) => s.points.length === 1)).toBe(true);
  });

  test('every point stays inside the atlas', () => {
    for (const p of ['marble', 'speckle'] as const) {
      for (const s of patternStrokes(p, 512, 11)) {
        for (const [x, y] of s.points) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(512);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(512);
        }
        expect(s.alpha).toBeGreaterThan(0);
        expect(s.alpha).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('fadedOpacity', () => {
  test('opaque dice fade to the standard level', () => {
    expect(fadedOpacity(1)).toBe(FADED_OPACITY);
  });

  test('see-through dice fade well below their own opacity', () => {
    expect(fadedOpacity(0.82)).toBeLessThan(0.82 * 0.5);
  });
});
