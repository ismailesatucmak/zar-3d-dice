import { describe, expect, test } from 'vitest';
import { DEFAULT_DICE_THEME_ID, DICE_THEMES } from '../../src/themes/diceThemes';
import { DEFAULT_SURFACE_ID, SURFACES } from '../../src/themes/surfaces';
import { contrastRatio } from '../../src/themes/types';

describe('theme data', () => {
  test('has 6 dice themes and 5 surfaces with unique ids', () => {
    expect(DICE_THEMES).toHaveLength(6);
    expect(SURFACES).toHaveLength(5);
    expect(new Set(DICE_THEMES.map((t) => t.id)).size).toBe(6);
    expect(new Set(SURFACES.map((s) => s.id)).size).toBe(5);
  });

  test('defaults exist in their lists', () => {
    expect(DICE_THEMES.some((t) => t.id === DEFAULT_DICE_THEME_ID)).toBe(true);
    expect(SURFACES.some((s) => s.id === DEFAULT_SURFACE_ID)).toBe(true);
  });

  test.each(DICE_THEMES.map((t) => [t.id, t] as const))('%s has ink/body contrast >= 4.5', (_, t) => {
    expect(contrastRatio(t.ink, t.body)).toBeGreaterThanOrEqual(4.5);
  });

  test('contrastRatio matches WCAG extremes', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 1);
    expect(contrastRatio('#336699', '#336699')).toBe(1);
  });

  test('material numbers are in range', () => {
    for (const t of DICE_THEMES) {
      expect(t.opacity).toBeGreaterThan(0.5);
      expect(t.opacity).toBeLessThanOrEqual(1);
      for (const v of [t.roughness, t.metalness, t.clearcoat]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });

  test('surface texture paths point into textures/ or are null', () => {
    for (const s of SURFACES) {
      for (const p of [s.map, s.normalMap]) {
        if (p !== null) expect(p.startsWith('textures/')).toBe(true);
      }
      expect(s.tileSize).toBeGreaterThan(0);
    }
  });
});
