import { describe, expect, test, vi } from 'vitest';
import { impactVoice } from '../../src/audio/diceSound';
import { createHaptics } from '../../src/audio/haptics';
import { createLimiter } from '../../src/audio/limiter';

describe('createLimiter', () => {
  test('allows up to maxEvents inside the window, then refuses', () => {
    let t = 0;
    const limiter = createLimiter(3, 50, () => t);
    expect([limiter.allow(), limiter.allow(), limiter.allow(), limiter.allow()]).toEqual([true, true, true, false]);
  });

  test('allows again once the window has passed', () => {
    let t = 0;
    const limiter = createLimiter(1, 50, () => t);
    expect(limiter.allow()).toBe(true);
    t = 49;
    expect(limiter.allow()).toBe(false);
    t = 50;
    expect(limiter.allow()).toBe(true);
  });
});

describe('impactVoice', () => {
  const mid = () => 0.5;

  test('small dice click higher than big ones', () => {
    expect(impactVoice('d4', 1, mid).freq).toBeGreaterThan(impactVoice('d20', 1, mid).freq);
  });

  test('gain grows with strength and never exceeds 0.6', () => {
    const soft = impactVoice('d6', 0.1, mid).gain;
    const hard = impactVoice('d6', 1, mid).gain;
    expect(hard).toBeGreaterThan(soft);
    expect(hard).toBeLessThanOrEqual(0.6);
    expect(soft).toBeGreaterThan(0);
  });

  test('the same random draw gives the same voice; pitch varies at most 8%', () => {
    expect(impactVoice('d8', 0.5, () => 0.3)).toEqual(impactVoice('d8', 0.5, () => 0.3));
    const low = impactVoice('d8', 0.5, () => 0).freq;
    const high = impactVoice('d8', 0.5, () => 1).freq;
    const centre = impactVoice('d8', 0.5, mid).freq;
    expect(high / centre).toBeLessThanOrEqual(1.08 + 1e-9);
    expect(low / centre).toBeGreaterThanOrEqual(0.92 - 1e-9);
  });

  test('decay is short', () => {
    const { decayMs } = impactVoice('d12', 1, mid);
    expect(decayMs).toBeGreaterThan(10);
    expect(decayMs).toBeLessThan(200);
  });
});

describe('createHaptics', () => {
  test('vibrates longer for harder hits', () => {
    let t = 0;
    const vibrate = vi.fn(() => true);
    const haptics = createHaptics(vibrate, () => t);
    haptics.impact(0.4);
    t = 1000;
    haptics.impact(1);
    expect(vibrate.mock.calls).toEqual([[17], [30]]);
  });

  test('vibrates at most once per 90 ms', () => {
    let t = 0;
    const vibrate = vi.fn(() => true);
    const haptics = createHaptics(vibrate, () => t);
    haptics.impact(1);
    t = 89;
    haptics.impact(1);
    t = 90;
    haptics.impact(1);
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  test('does nothing without a vibration API', () => {
    expect(() => createHaptics(undefined).impact(1)).not.toThrow();
  });

  test('a throwing vibration API is swallowed', () => {
    const haptics = createHaptics(() => {
      throw new Error('blocked');
    });
    expect(() => haptics.impact(1)).not.toThrow();
  });

  test('ignores weak hits', () => {
    const vibrate = vi.fn(() => true);
    createHaptics(vibrate, () => 0).impact(0.2);
    expect(vibrate).not.toHaveBeenCalled();
  });

  test('a big roll buzzes at most 5 times, and a new roll starts the count again', () => {
    let t = 0;
    const vibrate = vi.fn(() => true);
    const haptics = createHaptics(vibrate, () => t);
    for (let i = 0; i < 30; i++) {
      t += 100;
      haptics.impact(1);
    }
    expect(vibrate).toHaveBeenCalledTimes(5);
    haptics.newRoll();
    t += 100;
    haptics.impact(1);
    expect(vibrate).toHaveBeenCalledTimes(6);
  });
});
