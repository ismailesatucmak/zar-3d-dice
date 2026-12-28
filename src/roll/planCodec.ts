import { Quaternion } from 'three';
import type { DieKind } from '../dice/models';
import type { Recording } from '../physics/simulate';
import type { VisualPlan } from './plan';

/** Structured-clone-friendly plan: three.js quaternions become plain arrays. */
export type PlanData = {
  waves: {
    dice: { rollId: number; kind: DieKind; shownValue: number; meshOffset: [number, number, number, number] }[];
    recording: Recording;
  }[];
  hiddenRollIds: number[];
};

export function encodePlan(plan: VisualPlan): { data: PlanData; transfer: ArrayBuffer[] } {
  const transfer: ArrayBuffer[] = [];
  const data: PlanData = {
    hiddenRollIds: [...plan.hiddenRollIds],
    waves: plan.waves.map((w) => {
      for (const a of [...w.recording.positions, ...w.recording.quaternions]) {
        if (!transfer.includes(a.buffer as ArrayBuffer)) transfer.push(a.buffer as ArrayBuffer);
      }
      return {
        recording: w.recording,
        dice: w.dice.map((d) => ({
          rollId: d.rollId,
          kind: d.kind,
          shownValue: d.shownValue,
          meshOffset: [d.meshOffset.x, d.meshOffset.y, d.meshOffset.z, d.meshOffset.w],
        })),
      };
    }),
  };
  return { data, transfer };
}

export function decodePlan(data: PlanData): VisualPlan {
  return {
    hiddenRollIds: [...data.hiddenRollIds],
    waves: data.waves.map((w) => ({
      recording: w.recording,
      dice: w.dice.map((d) => ({ ...d, meshOffset: new Quaternion(...d.meshOffset) })),
    })),
  };
}
