import { describe, expect, test } from 'vitest';
import { shortcutFor } from '../../src/ui/shortcuts';

const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...mods,
});
const FREE = { typing: false, dialogOpen: false };

describe('shortcutFor', () => {
  test.each([
    ['a', 'adv'],
    ['d', 'dis'],
    ['k', 'crit'],
    ['r', 'reroll'],
    ['/', 'focus'],
  ] as const)('%s → %s', (k, action) => {
    expect(shortcutFor(key(k), FREE)).toBe(action);
  });

  test('upper-case letters work too (Caps Lock, Turkish keyboard)', () => {
    expect(shortcutFor(key('A'), FREE)).toBe('adv');
    expect(shortcutFor(key('K'), FREE)).toBe('crit');
    expect(shortcutFor(key('R'), FREE)).toBe('reroll');
  });

  test('nothing fires while typing', () => {
    expect(shortcutFor(key('a'), { typing: true, dialogOpen: false })).toBeNull();
    expect(shortcutFor(key('/'), { typing: true, dialogOpen: false })).toBeNull();
  });

  test('nothing fires while a dialog is open', () => {
    expect(shortcutFor(key('r'), { typing: false, dialogOpen: true })).toBeNull();
  });

  test('browser shortcuts are left alone', () => {
    expect(shortcutFor(key('r', { ctrlKey: true }), FREE)).toBeNull();
    expect(shortcutFor(key('a', { metaKey: true }), FREE)).toBeNull();
    expect(shortcutFor(key('d', { altKey: true }), FREE)).toBeNull();
  });

  test('other keys do nothing', () => {
    for (const k of ['x', 'ı', 'İ', 'Enter', ' ', 'ArrowUp']) expect(shortcutFor(key(k), FREE)).toBeNull();
  });
});
