import { describe, expect, test } from 'vitest';
import { getDieModel, type DieKind } from '../../src/dice/models';
import { ATLAS_SIZE, buildDieGeometry, faceLayouts } from '../../src/render/dieMesh';

const KINDS: DieKind[] = ['d4', 'd6', 'd8', 'd10', 'd10tens', 'd12', 'd20'];

describe('die geometry', () => {
  test.each(KINDS)('fan-triangulates every face with UVs inside the atlas — %s', (kind) => {
    const model = getDieModel(kind);
    const geo = buildDieGeometry(model);
    const expectedVerts = model.faces.reduce((n, f) => n + (f.length - 2) * 3, 0);
    expect(geo.getAttribute('position').count).toBe(expectedVerts);
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      expect(uv.getX(i)).toBeGreaterThanOrEqual(0);
      expect(uv.getX(i)).toBeLessThanOrEqual(1);
      expect(uv.getY(i)).toBeGreaterThanOrEqual(0);
      expect(uv.getY(i)).toBeLessThanOrEqual(1);
    }
  });

  test.each(KINDS)('face cells do not overlap — %s', (kind) => {
    const layouts = faceLayouts(getDieModel(kind));
    const cells = new Set(layouts.map((l) => `${l.cx},${l.cy}`));
    expect(cells.size).toBe(layouts.length);
    for (const l of layouts) {
      for (const [x, y] of l.points) {
        expect(Math.abs(x - l.cx)).toBeLessThanOrEqual(l.cellSize / 2);
        expect(Math.abs(y - l.cy)).toBeLessThanOrEqual(l.cellSize / 2);
        expect(x).toBeLessThanOrEqual(ATLAS_SIZE);
      }
    }
  });
});
