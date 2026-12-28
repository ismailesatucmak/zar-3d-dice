import { Quaternion, Vector3 } from 'three';

export type DieKind = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd10tens';
export type FaceInfo = { normal: Vector3; label: string; value: number };
export type DieModel = {
  kind: DieKind;
  vertices: Vector3[];
  /** Vertex indices per face, counter-clockwise seen from outside. */
  faces: number[][];
  faceInfo: FaceInfo[];
  /** d4 is read from the face it rests on (its top vertex); everything else from the top face. */
  readFrom: 'top' | 'bottom';
  /** d4 only: the number printed at each vertex. */
  vertexValues?: number[];
  /** Circumradius after scaling. */
  radius: number;
};

const EPS = 1e-6;
const PHI = (1 + Math.sqrt(5)) / 2;

/** Circumradius per die kind — sets relative sizes on the table. */
const SIZE: Record<DieKind, number> = { d4: 0.75, d6: 0.6, d8: 0.66, d10: 0.66, d10tens: 0.66, d12: 0.72, d20: 0.75 };

const cache = new Map<DieKind, DieModel>();

export function getDieModel(kind: DieKind): DieModel {
  let model = cache.get(kind);
  if (!model) {
    model = buildModel(kind);
    cache.set(kind, model);
  }
  return model;
}

/** Index into `faceInfo` of the face that determines the result for orientation `q`. */
export function getResultFace(model: DieModel, q: Quaternion): number {
  const sign = model.readFrom === 'top' ? 1 : -1;
  let best = 0;
  let bestY = -Infinity;
  const n = new Vector3();
  model.faceInfo.forEach((f, i) => {
    const y = sign * n.copy(f.normal).applyQuaternion(q).y;
    if (y > bestY) {
      bestY = y;
      best = i;
    }
  });
  return best;
}

function rawVertices(kind: DieKind): Vector3[] {
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  switch (kind) {
    case 'd4':
      return [v(1, 1, 1), v(1, -1, -1), v(-1, 1, -1), v(-1, -1, 1)];
    case 'd6': {
      const out: Vector3[] = [];
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push(v(x, y, z));
      return out;
    }
    case 'd8':
      return [v(1, 0, 0), v(-1, 0, 0), v(0, 1, 0), v(0, -1, 0), v(0, 0, 1), v(0, 0, -1)];
    case 'd20': {
      const out: Vector3[] = [];
      for (const a of [-1, 1]) for (const b of [-PHI, PHI]) out.push(v(0, a, b), v(a, b, 0), v(b, 0, a));
      return out;
    }
    case 'd12': {
      const out: Vector3[] = [];
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push(v(x, y, z));
      const a = 1 / PHI;
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        out.push(v(0, s * a, t * PHI), v(s * a, t * PHI, 0), v(s * PHI, 0, t * a));
      }
      return out;
    }
    case 'd10':
    case 'd10tens': {
      // Pentagonal trapezohedron: apexes at ±h, two staggered rings at ±e.
      // e is chosen so every kite is planar: e = h (1 - cos36°) / (1 + cos36°).
      const h = 1.1;
      const c = Math.cos(Math.PI / 5);
      const e = (h * (1 - c)) / (1 + c);
      const out = [v(0, h, 0), v(0, -h, 0)];
      for (let k = 0; k < 5; k++) {
        const a = (2 * Math.PI * k) / 5;
        out.push(v(Math.cos(a), e, Math.sin(a)));
        out.push(v(Math.cos(a + Math.PI / 5), -e, Math.sin(a + Math.PI / 5)));
      }
      return out;
    }
  }
}

/** Finds the faces of a convex polyhedron centred at the origin. */
function convexFaces(vertices: Vector3[]): { faces: number[][]; normals: Vector3[] } {
  const faces: number[][] = [];
  const normals: Vector3[] = [];
  const seen = new Set<string>();
  const n = vertices.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const normal = new Vector3()
          .subVectors(vertices[j], vertices[i])
          .cross(new Vector3().subVectors(vertices[k], vertices[i]));
        if (normal.lengthSq() < EPS) continue;
        normal.normalize();
        const d = normal.dot(vertices[i]);
        if (d < 0) normal.negate();
        const dist = Math.abs(d);
        const onPlane: number[] = [];
        let valid = true;
        for (let m = 0; m < n; m++) {
          const s = normal.dot(vertices[m]) - dist;
          if (s > EPS * 10) {
            valid = false;
            break;
          }
          if (Math.abs(s) <= EPS * 10) onPlane.push(m);
        }
        if (!valid) continue;
        const key = onPlane.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        faces.push(sortCounterClockwise(onPlane, vertices, normal));
        normals.push(normal);
      }
  return { faces, normals };
}

function sortCounterClockwise(idx: number[], vertices: Vector3[], normal: Vector3): number[] {
  const centroid = idx.reduce((c, i) => c.add(vertices[i]), new Vector3()).divideScalar(idx.length);
  const u = new Vector3().subVectors(vertices[idx[0]], centroid).normalize();
  const w = new Vector3().crossVectors(normal, u);
  const angle = (i: number) => {
    const p = new Vector3().subVectors(vertices[i], centroid);
    return Math.atan2(p.dot(w), p.dot(u));
  };
  return [...idx].sort((a, b) => angle(a) - angle(b));
}

function buildModel(kind: DieKind): DieModel {
  const raw = rawVertices(kind);
  const maxLen = Math.max(...raw.map((p) => p.length()));
  const vertices = raw.map((p) => p.multiplyScalar(SIZE[kind] / maxLen));
  const { faces, normals } = convexFaces(vertices);

  if (kind === 'd4') {
    const vertexValues = [1, 2, 3, 4];
    const faceInfo = faces.map((face, i) => {
      const apex = [0, 1, 2, 3].find((v) => !face.includes(v))!;
      const value = vertexValues[apex];
      return { normal: normals[i], value, label: String(value) };
    });
    return { kind, vertices, faces, faceInfo, readFrom: 'bottom', vertexValues, radius: SIZE[kind] };
  }

  const values = assignOppositeValues(normals, faces.length);
  const faceInfo = normals.map((normal, i) => ({ normal, ...labelFor(kind, values[i]) }));
  return { kind, vertices, faces, faceInfo, readFrom: 'top', radius: SIZE[kind] };
}

/**
 * Gives each pair of opposite faces numbers summing to N+1 (d10: digits summing to 9).
 * Returns the raw rank 1..N per face.
 */
function assignOppositeValues(normals: Vector3[], count: number): number[] {
  const ranks = new Array<number>(count).fill(0);
  let next = 1;
  for (let i = 0; i < count; i++) {
    if (ranks[i]) continue;
    const j = normals.findIndex((n) => n.dot(normals[i]) < -1 + EPS);
    if (j < 0) throw new Error('Karşı yüz bulunamadı');
    ranks[i] = next;
    ranks[j] = count + 1 - next;
    next++;
  }
  return ranks;
}

function labelFor(kind: DieKind, rank: number): { value: number; label: string } {
  if (kind === 'd10' || kind === 'd10tens') {
    const digit = rank - 1; // opposite digits sum to 9
    if (kind === 'd10') return { value: digit === 0 ? 10 : digit, label: String(digit) };
    return { value: digit === 0 ? 100 : digit * 10, label: `${digit}0` };
  }
  return { value: rank, label: String(rank) };
}
