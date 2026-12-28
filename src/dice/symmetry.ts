import { Matrix4, Quaternion, Vector3 } from 'three';
import type { DieModel } from './models';

const EPS = 1e-6;
const cache = new WeakMap<DieModel, Quaternion[]>();

/** All proper rotations that map the die onto itself. */
export function getSymmetries(model: DieModel): Quaternion[] {
  let syms = cache.get(model);
  if (!syms) {
    syms = computeSymmetries(model);
    cache.set(model, syms);
  }
  return syms;
}

/**
 * Rotation S (in mesh-local space) such that the face labelled `desiredValue`
 * ends up where `resultFace` is. Rendering the mesh with `bodyQuat * S` keeps
 * the physical shape identical while showing `desiredValue` on the result face.
 */
export function findRelabelRotation(model: DieModel, resultFace: number, desiredValue: number): Quaternion {
  const source = model.faceInfo.find((f) => f.value === desiredValue);
  if (!source) throw new Error(`${model.kind} zarında ${desiredValue} değeri yok`);
  const target = model.faceInfo[resultFace].normal;
  const n = new Vector3();
  const s = getSymmetries(model).find((q) => n.copy(source.normal).applyQuaternion(q).dot(target) > 1 - EPS);
  if (!s) throw new Error(`${model.kind}: uygun simetri bulunamadı`);
  return s.clone();
}

/** Orthonormal frame from a face normal and a direction towards one of its vertices. */
function frame(normal: Vector3, vertex: Vector3): Matrix4 {
  const x = vertex.clone().sub(normal.clone().multiplyScalar(vertex.dot(normal))).normalize();
  const z = new Vector3().crossVectors(x, normal);
  return new Matrix4().makeBasis(x, normal, z);
}

function computeSymmetries(model: DieModel): Quaternion[] {
  const { faces, faceInfo, vertices } = model;
  const base = frame(faceInfo[0].normal, vertices[faces[0][0]]);
  const baseInv = base.clone().transpose();
  const result: Quaternion[] = [];

  faces.forEach((face, b) => {
    for (const vi of face) {
      const rot = frame(faceInfo[b].normal, vertices[vi]).multiply(baseInv);
      const q = new Quaternion().setFromRotationMatrix(rot);
      if (!preservesVertices(q, vertices)) continue;
      if (result.some((r) => Math.abs(r.dot(q)) > 1 - EPS)) continue;
      result.push(q);
    }
  });
  return result;
}

function preservesVertices(q: Quaternion, vertices: Vector3[]): boolean {
  const p = new Vector3();
  return vertices.every((v) => {
    p.copy(v).applyQuaternion(q);
    return vertices.some((w) => w.distanceToSquared(p) < EPS);
  });
}
