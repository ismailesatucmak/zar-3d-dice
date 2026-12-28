import { describe, expect, test } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { getDieModel, getResultFace, type DieKind } from '../../src/dice/models';

const FACE_COUNTS: Record<DieKind, number> = { d4: 4, d6: 6, d8: 8, d10: 10, d10tens: 10, d12: 12, d20: 20 };
const OPPOSITE_SUMS: Partial<Record<DieKind, number>> = { d6: 7, d8: 9, d12: 13, d20: 21 };
const KINDS = Object.keys(FACE_COUNTS) as DieKind[];

function opposite(kind: DieKind, i: number): number {
  const m = getDieModel(kind);
  const n = m.faceInfo[i].normal;
  return m.faceInfo.findIndex((f) => f.normal.dot(n) < -0.999);
}

describe('die models', () => {
  test.each(KINDS)('face count %s', (kind) => {
    expect(getDieModel(kind).faceInfo).toHaveLength(FACE_COUNTS[kind]);
    expect(getDieModel(kind).faces).toHaveLength(FACE_COUNTS[kind]);
  });

  test.each(KINDS)('values are a permutation %s', (kind) => {
    const values = getDieModel(kind).faceInfo.map((f) => f.value).sort((a, b) => a - b);
    const n = FACE_COUNTS[kind];
    const expected = kind === 'd10tens' ? Array.from({ length: 10 }, (_, i) => (i + 1) * 10) : Array.from({ length: n }, (_, i) => i + 1);
    expect(values).toEqual(expected);
  });

  test('d10 labels: 10 shows as 0, d10tens 100 shows as 00', () => {
    expect(getDieModel('d10').faceInfo.find((f) => f.value === 10)!.label).toBe('0');
    expect(getDieModel('d10tens').faceInfo.find((f) => f.value === 100)!.label).toBe('00');
    expect(getDieModel('d10tens').faceInfo.find((f) => f.value === 30)!.label).toBe('30');
  });

  test.each(Object.entries(OPPOSITE_SUMS))('opposite faces sum %s', (kind, sum) => {
    const m = getDieModel(kind as DieKind);
    m.faceInfo.forEach((f, i) => {
      const j = opposite(kind as DieKind, i);
      expect(j).toBeGreaterThanOrEqual(0);
      expect(f.value + m.faceInfo[j].value).toBe(sum);
    });
  });

  test.each(KINDS)('normals are unit and outward %s', (kind) => {
    const m = getDieModel(kind);
    m.faces.forEach((face, i) => {
      const n = m.faceInfo[i].normal;
      expect(n.length()).toBeCloseTo(1, 6);
      const centroid = face.reduce((c, vi) => c.add(m.vertices[vi]), new Vector3()).divideScalar(face.length);
      expect(n.dot(centroid)).toBeGreaterThan(0);
      // planar: every vertex of the face has the same distance along the normal
      for (const vi of face) expect(m.vertices[vi].dot(n)).toBeCloseTo(centroid.dot(n), 6);
    });
  });

  test('d4 reads from bottom and exposes vertex values', () => {
    const m = getDieModel('d4');
    expect(m.readFrom).toBe('bottom');
    expect([...m.vertexValues!].sort()).toEqual([1, 2, 3, 4]);
    // face value = value of the vertex not on that face (the top vertex when resting on it)
    m.faces.forEach((face, i) => {
      const apex = [0, 1, 2, 3].find((v) => !face.includes(v))!;
      expect(m.faceInfo[i].value).toBe(m.vertexValues![apex]);
    });
  });

  test('getResultFace identity', () => {
    const m = getDieModel('d6');
    const idx = getResultFace(m, new Quaternion());
    expect(m.faceInfo[idx].normal.y).toBeCloseTo(1, 6);
  });

  test('getResultFace after rotation', () => {
    const m = getDieModel('d20');
    const q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 1.234);
    const idx = getResultFace(m, q);
    const up = m.faceInfo[idx].normal.clone().applyQuaternion(q);
    for (const f of m.faceInfo) expect(up.y).toBeGreaterThanOrEqual(f.normal.clone().applyQuaternion(q).y - 1e-9);
  });

  test('d4 getResultFace picks the bottom face', () => {
    const m = getDieModel('d4');
    const idx = getResultFace(m, new Quaternion());
    const minY = Math.min(...m.faceInfo.map((f) => f.normal.y));
    expect(m.faceInfo[idx].normal.y).toBeCloseTo(minY, 9);
  });
});
