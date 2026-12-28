import { describe, expect, test } from 'vitest';
import { computeSchedule, frameAt, isFaded } from '../../src/render/playback';

describe('computeSchedule', () => {
  test('single short wave plays at normal speed', () => {
    expect(computeSchedule([90])).toEqual([{ start: 0, duration: 1500, speed: 1 }]);
  });

  test('later waves play 1.5x faster and start after the previous wave', () => {
    const s = computeSchedule([60, 90]);
    expect(s[0]).toEqual({ start: 0, duration: 1000, speed: 1 });
    expect(s[1].start).toBe(1000);
    expect(s[1].speed).toBe(1.5);
    expect(s[1].duration).toBeCloseTo(1000);
  });

  test('total is scaled down to 3 seconds', () => {
    const s = computeSchedule([150, 150, 150]);
    const end = s.at(-1)!.start + s.at(-1)!.duration;
    expect(end).toBeCloseTo(3000);
    expect(s[0].speed).toBeGreaterThan(1);
  });
});

describe('frameAt', () => {
  test('clamps to the last frame', () => {
    expect(frameAt(0, 100, 1)).toBe(0);
    expect(frameAt(500, 100, 1)).toBe(30);
    expect(frameAt(10_000, 100, 1)).toBe(99);
    expect(frameAt(500, 100, 2)).toBe(60);
  });
});

describe('isFaded', () => {
  const schedule = computeSchedule([60, 60]); // wave 0: 0–1000 ms, wave 1: 1000–1667 ms
  const fade = new Set([7]);

  test('a rerolled die fades when the next wave starts', () => {
    expect(isFaded(7, 0, 500, schedule, fade)).toBe(false);
    expect(isFaded(7, 0, 1000, schedule, fade)).toBe(true);
  });

  test('a rerolled die in the last visible wave fades when the animation ends', () => {
    expect(isFaded(7, 1, 1200, schedule, fade)).toBe(false);
    expect(isFaded(7, 1, Infinity, schedule, fade)).toBe(true);
  });

  test('kept dice never fade', () => {
    expect(isFaded(3, 0, Infinity, schedule, fade)).toBe(false);
  });
});
