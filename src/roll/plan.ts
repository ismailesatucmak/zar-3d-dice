import type { Quaternion } from 'three';
import { getDieModel, type DieKind } from '../dice/models';
import { findRelabelRotation } from '../dice/symmetry';
import type { DieRoll, RollResult } from '../notation/evaluate';
import { simulateThrow, type Recording, type TableBounds } from '../physics/simulate';

export const MAX_VISIBLE_DICE = 20;
export const MAX_WAVES = 3;

export type VisualDie = { rollId: number; kind: DieKind; shownValue: number; meshOffset: Quaternion };
export type Wave = { dice: VisualDie[]; recording: Recording };
export type VisualPlan = { waves: Wave[]; hiddenRollIds: number[] };

/** d100 → tens die (100 = "00") + units d10 (10 = "0"). */
export function splitD100(value: number): { tens: number; units: number } {
  const tensDigit = Math.floor((value % 100) / 10);
  const unitsDigit = value % 10;
  return { tens: tensDigit === 0 ? 100 : tensDigit * 10, units: unitsDigit === 0 ? 10 : unitsDigit };
}

type Pending = { rollId: number; kind: DieKind; shownValue: number };

function visualParts(die: DieRoll): Pending[] {
  if (die.sides === 100) {
    const { tens, units } = splitD100(die.rawValue);
    return [
      { rollId: die.id, kind: 'd10tens', shownValue: tens },
      { rollId: die.id, kind: 'd10', shownValue: units },
    ];
  }
  return [{ rollId: die.id, kind: `d${die.sides}` as DieKind, shownValue: die.rawValue }];
}

/**
 * Turns a decided roll into what the table shows. The result never depends on physics:
 * each wave is simulated, then every mesh is rotated by one of its die's own symmetries
 * so the landing face shows the predetermined value.
 */
export function planVisuals(result: RollResult, bounds: TableBounds, rand: () => number = Math.random): VisualPlan {
  const all = result.groups.flatMap((g) => g.dice).sort((a, b) => a.wave - b.wave || a.id - b.id);
  const byWave: Pending[][] = [];
  const hiddenRollIds: number[] = [];
  let visible = 0;

  for (const die of all) {
    const parts = visualParts(die);
    if (die.wave >= MAX_WAVES || visible + parts.length > MAX_VISIBLE_DICE) {
      hiddenRollIds.push(die.id);
      continue;
    }
    (byWave[die.wave] ??= []).push(...parts);
    visible += parts.length;
  }

  const waves = byWave
    .filter((w) => w && w.length > 0)
    .map((pending): Wave => {
      const recording = simulateThrow(
        pending.map((p) => ({ kind: p.kind })),
        bounds,
        rand,
      );
      const dice = pending.map((p, i) => ({
        ...p,
        meshOffset: findRelabelRotation(getDieModel(p.kind), recording.resultFaces[i], p.shownValue),
      }));
      return { dice, recording };
    });

  return { waves, hiddenRollIds };
}
