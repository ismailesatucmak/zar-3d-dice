import type { Mesh, MeshStandardMaterial, Quaternion } from 'three';
import { FPS } from '../physics/simulate';
import type { Wave } from '../roll/plan';

export const MAX_TOTAL_MS = 3000;
export const LATER_WAVE_SPEED = 1.5;
export const FADED_OPACITY = 0.35;

export type WaveTiming = { start: number; duration: number; speed: number };

/** Timeline for the waves: later waves are faster, and the whole roll fits in MAX_TOTAL_MS. */
export function computeSchedule(frameCounts: number[], maxMs = MAX_TOTAL_MS): WaveTiming[] {
  const base = frameCounts.map((frames, i) => {
    const speed = i === 0 ? 1 : LATER_WAVE_SPEED;
    return { speed, duration: (frames / FPS) * 1000 / speed };
  });
  const total = base.reduce((s, w) => s + w.duration, 0);
  const scale = total > maxMs ? total / maxMs : 1;
  let start = 0;
  return base.map((w) => {
    const timing = { start, duration: w.duration / scale, speed: w.speed * scale };
    start += timing.duration;
    return timing;
  });
}

/** Recording frame to show `elapsedMs` into a wave. */
export function frameAt(elapsedMs: number, frameCount: number, speed: number): number {
  const frame = Math.floor((elapsedMs / 1000) * FPS * speed);
  return Math.max(0, Math.min(frameCount - 1, frame));
}

export type WaveMeshes = { wave: Wave; meshes: Mesh[]; offsets: Quaternion[] };

/** Places every die of a wave at `frame`. */
export function poseWave(w: WaveMeshes, frame: number, scratch: Quaternion): void {
  const { recording } = w.wave;
  w.meshes.forEach((mesh, i) => {
    const p = recording.positions[i];
    const q = recording.quaternions[i];
    mesh.position.set(p[frame * 3], p[frame * 3 + 1], p[frame * 3 + 2]);
    scratch.set(q[frame * 4], q[frame * 4 + 1], q[frame * 4 + 2], q[frame * 4 + 3]);
    mesh.quaternion.copy(scratch).multiply(w.offsets[i]);
  });
}

/**
 * A rerolled die fades once its replacement is thrown — or, when the replacement is not
 * shown in 3D (wave/dice cap), once the whole animation has ended.
 */
export function isFaded(
  rollId: number,
  waveIndex: number,
  elapsedMs: number,
  schedule: WaveTiming[],
  fadeRollIds: ReadonlySet<number>,
): boolean {
  if (!fadeRollIds.has(rollId)) return false;
  const next = schedule[waveIndex + 1];
  if (next && elapsedMs >= next.start) return true;
  const last = schedule[schedule.length - 1];
  return elapsedMs >= last.start + last.duration;
}

/** Faded look for a rerolled die; see-through themes fade further so the difference stays visible. */
export function fadedOpacity(themeOpacity: number): number {
  return Math.min(FADED_OPACITY, themeOpacity * 0.45);
}

export function fadeMesh(mesh: Mesh): void {
  const mat = mesh.material as MeshStandardMaterial;
  if (!mat.transparent) {
    // A compiled opaque shader ignores opacity; rebuild it once (not every frame).
    mat.transparent = true;
    mat.needsUpdate = true;
  }
  mat.opacity = fadedOpacity((mesh.userData.baseOpacity as number | undefined) ?? 1);
  mesh.castShadow = false;
  mesh.userData.faded = true;
}
