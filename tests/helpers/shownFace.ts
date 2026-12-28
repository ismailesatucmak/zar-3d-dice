import { Quaternion } from 'three';
import { getDieModel } from '../../src/dice/models';
import type { Wave } from '../../src/roll/plan';

/** Value on the face a die shows at the end of its wave, after its mesh offset. */
export function shownFaceValue(wave: Wave, i: number): number {
  const die = wave.dice[i];
  const model = getDieModel(die.kind);
  const q = wave.recording.quaternions[i];
  const o = (wave.recording.frameCount - 1) * 4;
  const mesh = new Quaternion(q[o], q[o + 1], q[o + 2], q[o + 3]).multiply(die.meshOffset);
  const sign = model.readFrom === 'top' ? 1 : -1;
  let best = -Infinity;
  let value = NaN;
  for (const f of model.faceInfo) {
    const y = sign * f.normal.clone().applyQuaternion(mesh).y;
    if (y > best) {
      best = y;
      value = f.value;
    }
  }
  return value;
}
