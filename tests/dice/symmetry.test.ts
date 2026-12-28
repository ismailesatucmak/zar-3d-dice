import { describe, expect, test } from 'vitest';
import { getDieModel, type DieKind } from '../../src/dice/models';
import { findRelabelRotation, getSymmetries } from '../../src/dice/symmetry';

const GROUP_SIZES: Record<DieKind, number> = { d4: 12, d6: 24, d8: 24, d10: 10, d10tens: 10, d12: 60, d20: 60 };
const KINDS = Object.keys(GROUP_SIZES) as DieKind[];

describe('symmetry', () => {
  test.each(KINDS)('symmetry group size %s', (kind) => {
    expect(getSymmetries(getDieModel(kind))).toHaveLength(GROUP_SIZES[kind]);
  });

  test.each(KINDS)('symmetries map the vertex set onto itself %s', (kind) => {
    const m = getDieModel(kind);
    for (const s of getSymmetries(m)) {
      for (const v of m.vertices) {
        const r = v.clone().applyQuaternion(s);
        expect(m.vertices.some((w) => w.distanceTo(r) < 1e-6)).toBe(true);
      }
    }
  });

  test.each(KINDS)('relabel works for every face/value pair %s', (kind) => {
    const m = getDieModel(kind);
    m.faceInfo.forEach((target, resultFace) => {
      for (const { value } of m.faceInfo) {
        const s = findRelabelRotation(m, resultFace, value);
        const landed = m.faceInfo.find((f) => f.normal.clone().applyQuaternion(s).dot(target.normal) > 1 - 1e-6);
        expect(landed?.value).toBe(value);
      }
    });
  });

  test('throws for a value the die does not have', () => {
    expect(() => findRelabelRotation(getDieModel('d6'), 0, 7)).toThrow();
  });
});
