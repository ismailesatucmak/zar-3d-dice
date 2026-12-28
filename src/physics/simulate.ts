import * as CANNON from 'cannon-es';
import { Quaternion, Vector3 } from 'three';
import { getDieModel, getResultFace, type DieKind, type DieModel } from '../dice/models';

export const FPS = 60;
export const MAX_FRAMES = 150;
export const MAX_ATTEMPTS = 2;

const SUBSTEPS = 1;
const GRAVITY = -60;
const REST_SPEED = 0.05;
const REST_FRAMES = 10;
const FLAT_THRESHOLD = 0.9;
const WALL_HEIGHT = 30;
const WALL_THICKNESS = 2;
/** After this frame friction "takes over" so every throw ends inside MAX_FRAMES. */
const BRAKE_FRAME = 80;
const BRAKE_DAMPING = 0.97;
const SPAWN_COLUMNS = 5;

export type ThrowInput = { kind: DieKind }[];
export type TableBounds = { width: number; depth: number };
export type Recording = {
  frameCount: number;
  positions: Float32Array[];
  quaternions: Float32Array[];
  resultFaces: number[];
};

const diceMaterial = new CANNON.Material('dice');
const tableMaterial = new CANNON.Material('table');
const wallMaterial = new CANNON.Material('wall');

const shapeCache = new Map<DieKind, CANNON.ConvexPolyhedron>();
function shapeFor(model: DieModel): CANNON.ConvexPolyhedron {
  let shape = shapeCache.get(model.kind);
  if (!shape) {
    shape = new CANNON.ConvexPolyhedron({
      vertices: model.vertices.map((v) => new CANNON.Vec3(v.x, v.y, v.z)),
      faces: model.faces.map((f) => [...f]),
    });
    shapeCache.set(model.kind, shape);
  }
  return shape;
}

/**
 * Runs the physics invisibly and records every frame. Initial conditions use `rand`
 * (visual only — the roll result is decided elsewhere).
 */
export function simulateThrow(input: ThrowInput, bounds: TableBounds, rand: () => number = Math.random): Recording {
  let last: { rec: Recording; flat: boolean } | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    last = runOnce(input, bounds, rand);
    if (last.flat) return last.rec;
  }
  return snapToFlat(last!.rec, input);
}

function createWorld(bounds: TableBounds): CANNON.World {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, GRAVITY, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = true;
  (world.solver as CANNON.GSSolver).iterations = 8;
  world.addContactMaterial(
    new CANNON.ContactMaterial(diceMaterial, tableMaterial, { friction: 0.4, restitution: 0.25 }),
  );
  world.addContactMaterial(
    new CANNON.ContactMaterial(diceMaterial, diceMaterial, { friction: 0.1, restitution: 0.3 }),
  );
  world.addContactMaterial(
    new CANNON.ContactMaterial(diceMaterial, wallMaterial, { friction: 0, restitution: 0.5 }),
  );

  const ground = new CANNON.Body({ mass: 0, material: tableMaterial, shape: new CANNON.Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(ground);

  const hw = bounds.width / 2;
  const hd = bounds.depth / 2;
  const t = WALL_THICKNESS;
  const walls: [number, number, number, number][] = [
    // x, z, halfX, halfZ
    [-hw - t, 0, t, hd + 2 * t],
    [hw + t, 0, t, hd + 2 * t],
    [0, -hd - t, hw + 2 * t, t],
    [0, hd + t, hw + 2 * t, t],
  ];
  for (const [x, z, sx, sz] of walls) {
    const wall = new CANNON.Body({
      mass: 0,
      material: wallMaterial,
      shape: new CANNON.Box(new CANNON.Vec3(sx, WALL_HEIGHT / 2, sz)),
      position: new CANNON.Vec3(x, WALL_HEIGHT / 2, z),
    });
    world.addBody(wall);
  }
  return world;
}

function spawnDie(model: DieModel, index: number, count: number, bounds: TableBounds, rand: () => number): CANNON.Body {
  const body = new CANNON.Body({
    mass: 1,
    material: diceMaterial,
    shape: shapeFor(model),
    linearDamping: 0.15,
    angularDamping: 0.35,
    allowSleep: true,
    sleepSpeedLimit: 0.15,
    sleepTimeLimit: 0.15,
  });
  // Grid of up to SPAWN_COLUMNS dice per row along the near edge; rows step back and up.
  const columns = Math.min(count, SPAWN_COLUMNS);
  const col = index % columns;
  const row = Math.floor(index / columns);
  const span = bounds.width - 2;
  body.position.set(
    columns === 1 ? (rand() - 0.5) : -span / 2 + (span * col) / (columns - 1) + (rand() - 0.5) * 0.3,
    2 + row * 1.6 + rand() * 0.5,
    bounds.depth / 2 - 1.2 - row * 1.6,
  );
  body.quaternion.setFromEuler(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2);
  body.velocity.set((rand() - 0.5) * 6, -2 - rand() * 3, -(5 + rand() * 6));
  body.angularVelocity.set((rand() - 0.5) * 30, (rand() - 0.5) * 30, (rand() - 0.5) * 30);
  return body;
}

function runOnce(input: ThrowInput, bounds: TableBounds, rand: () => number): { rec: Recording; flat: boolean } {
  const world = createWorld(bounds);
  const models = input.map((d) => getDieModel(d.kind));
  const bodies = models.map((m, i) => {
    const b = spawnDie(m, i, models.length, bounds, rand);
    world.addBody(b);
    return b;
  });

  const pos: number[][] = bodies.map(() => []);
  const quat: number[][] = bodies.map(() => []);
  let restCount = 0;
  let frames = 0;
  while (frames < MAX_FRAMES) {
    if (frames === BRAKE_FRAME) {
      for (const b of bodies) {
        b.linearDamping = BRAKE_DAMPING;
        b.angularDamping = BRAKE_DAMPING;
      }
    }
    for (let s = 0; s < SUBSTEPS; s++) world.step(1 / (FPS * SUBSTEPS));
    bodies.forEach((b, i) => {
      pos[i].push(b.position.x, b.position.y, b.position.z);
      quat[i].push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    });
    frames++;
    const resting = bodies.every(
      (b) =>
        b.sleepState === CANNON.Body.SLEEPING ||
        (b.velocity.length() < REST_SPEED && b.angularVelocity.length() < REST_SPEED),
    );
    restCount = resting ? restCount + 1 : 0;
    if (restCount >= REST_FRAMES) break;
  }

  // Braking guarantees near-rest by MAX_FRAMES; what matters is that every die lies flat.
  const resultFaces: number[] = [];
  let flat = true;
  bodies.forEach((b, i) => {
    const q = new Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    const face = getResultFace(models[i], q);
    resultFaces.push(face);
    const n = models[i].faceInfo[face].normal.clone().applyQuaternion(q);
    if (Math.abs(n.y) < FLAT_THRESHOLD) flat = false;
  });

  const rec: Recording = {
    frameCount: frames,
    positions: pos.map((p) => Float32Array.from(p)),
    quaternions: quat.map((q) => Float32Array.from(q)),
    resultFaces,
  };
  return { rec, flat };
}

/** Last resort: rotate each die's final frame so its result face lies exactly flat. */
function snapToFlat(rec: Recording, input: ThrowInput): Recording {
  const quaternions = rec.quaternions.map((src, i) => {
    const q = Float32Array.from(src);
    const o = (rec.frameCount - 1) * 4;
    const model = getDieModel(input[i].kind);
    const current = new Quaternion(q[o], q[o + 1], q[o + 2], q[o + 3]);
    const n = model.faceInfo[rec.resultFaces[i]].normal.clone().applyQuaternion(current);
    const target = new Vector3(0, model.readFrom === 'top' ? 1 : -1, 0);
    const fixed = new Quaternion().setFromUnitVectors(n, target).multiply(current);
    q.set([fixed.x, fixed.y, fixed.z, fixed.w], o);
    return q;
  });
  return { ...rec, quaternions };
}
