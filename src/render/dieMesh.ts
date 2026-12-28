import { BufferGeometry, Float32BufferAttribute, Mesh, MeshPhysicalMaterial, Vector3, type Texture } from 'three';
import type { DieKind, DieModel } from '../dice/models';
import type { DiceTheme } from '../themes/types';

export const ATLAS_SIZE = 1024;
const CELL_MARGIN = 0.92;

/** Where one face sits in the texture atlas (canvas pixels, y down). */
export type FaceLayout = {
  cx: number;
  cy: number;
  cellSize: number;
  /** Face polygon in canvas pixels, same order as model.faces[i]. */
  points: [number, number][];
};

function textUp(model: DieModel, face: number[], centroid: Vector3, normal: Vector3): Vector3 {
  const v = model.vertices;
  let target: Vector3;
  if (model.kind === 'd6') {
    target = v[face[0]].clone().add(v[face[1]]).multiplyScalar(0.5);
  } else if (model.kind === 'd10' || model.kind === 'd10tens') {
    // Numbers point to the kite's apex (the vertex farthest from the centre).
    target = face.map((i) => v[i]).reduce((a, b) => (b.lengthSq() > a.lengthSq() ? b : a));
  } else {
    target = v[face[0]];
  }
  const up = target.clone().sub(centroid);
  return up.sub(normal.clone().multiplyScalar(up.dot(normal))).normalize();
}

const layoutCache = new Map<DieKind, FaceLayout[]>();

export function faceLayouts(model: DieModel): FaceLayout[] {
  const cached = layoutCache.get(model.kind);
  if (cached) return cached;

  const n = model.faces.length;
  const cols = Math.ceil(Math.sqrt(n));
  const cellSize = ATLAS_SIZE / cols;
  const layouts = model.faces.map((face, i): FaceLayout => {
    const normal = model.faceInfo[i].normal;
    const centroid = face.reduce((c, vi) => c.add(model.vertices[vi]), new Vector3()).divideScalar(face.length);
    const up = textUp(model, face, centroid, normal);
    const right = new Vector3().crossVectors(up, normal);
    const local = face.map((vi) => {
      const p = model.vertices[vi].clone().sub(centroid);
      return [p.dot(right), p.dot(up)] as const;
    });
    const extent = Math.max(...local.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y))));
    const scale = ((cellSize / 2) * CELL_MARGIN) / extent;
    const cx = (i % cols) * cellSize + cellSize / 2;
    const cy = Math.floor(i / cols) * cellSize + cellSize / 2;
    return { cx, cy, cellSize, points: local.map(([x, y]) => [cx + x * scale, cy - y * scale]) };
  });
  layoutCache.set(model.kind, layouts);
  return layouts;
}

/** Non-indexed (flat-shaded) geometry with per-face atlas UVs. */
export function buildDieGeometry(model: DieModel): BufferGeometry {
  const layouts = faceLayouts(model);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  model.faces.forEach((face, i) => {
    const n = model.faceInfo[i].normal;
    const pts = layouts[i].points;
    for (let k = 1; k < face.length - 1; k++) {
      for (const idx of [0, k, k + 1]) {
        const v = model.vertices[face[idx]];
        positions.push(v.x, v.y, v.z);
        normals.push(n.x, n.y, n.z);
        uvs.push(pts[idx][0] / ATLAS_SIZE, 1 - pts[idx][1] / ATLAS_SIZE);
      }
    }
  });
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  return geo;
}

const geometryCache = new Map<DieKind, BufferGeometry>();

export function createDieMaterial(theme: DiceTheme, texture: Texture): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    map: texture,
    roughness: theme.roughness,
    metalness: theme.metalness,
    clearcoat: theme.clearcoat,
    clearcoatRoughness: 0.15,
    opacity: theme.opacity,
    transparent: theme.opacity < 1,
  });
}

export function createDieMesh(model: DieModel, texture: Texture, theme: DiceTheme): Mesh {
  let geo = geometryCache.get(model.kind);
  if (!geo) {
    geo = buildDieGeometry(model);
    geometryCache.set(model.kind, geo);
  }
  const mesh = new Mesh(geo, createDieMaterial(theme, texture));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.kind = model.kind;
  mesh.userData.baseOpacity = theme.opacity;
  return mesh;
}
