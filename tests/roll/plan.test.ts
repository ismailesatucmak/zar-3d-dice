import { describe, expect, test } from 'vitest';
import { Quaternion } from 'three';
import { getDieModel } from '../../src/dice/models';
import { evaluate } from '../../src/notation/evaluate';
import { parse } from '../../src/notation/parser';
import { MAX_VISIBLE_DICE, MAX_WAVES, planVisuals, splitD100, type Wave } from '../../src/roll/plan';
import { createSecureRandom, type RandomSource } from '../../src/rng/secureRandom';

const BOUNDS = { width: 7, depth: 10 };

function roll(formula: string, rng: RandomSource) {
  const r = parse(formula);
  if (!r.ok) throw new Error(r.error.message);
  return evaluate(r.expr, rng, formula);
}

function seq(values: number[]): RandomSource {
  let i = 0;
  return () => values[i++];
}

function shownFaceValue(wave: Wave, i: number): number {
  const die = wave.dice[i];
  const model = getDieModel(die.kind);
  const q = wave.recording.quaternions[i];
  const o = (wave.recording.frameCount - 1) * 4;
  const body = new Quaternion(q[o], q[o + 1], q[o + 2], q[o + 3]);
  const mesh = body.multiply(die.meshOffset);
  // Which face points up (or down for d4) once the mesh offset is applied?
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

describe('planVisuals', () => {
  test.each(['3d4', '3d6', '3d8', '3d10', '3d12', '3d20', '2d100'])(
    'shown face equals planned value — %s',
    (formula) => {
      const rng = createSecureRandom();
      for (let r = 0; r < 70; r++) {
        const result = roll(formula, rng);
        const plan = planVisuals(result, BOUNDS);
        for (const wave of plan.waves) {
          wave.dice.forEach((d, i) => expect(shownFaceValue(wave, i)).toBe(d.shownValue));
        }
        // the visual dice reproduce the roll
        const dice = result.groups[0].dice;
        if (formula === '2d100') {
          dice.forEach((d) => {
            const parts = plan.waves[0].dice.filter((v) => v.rollId === d.id);
            const { tens, units } = splitD100(d.rawValue);
            expect(parts.map((p) => [p.kind, p.shownValue])).toEqual([
              ['d10tens', tens],
              ['d10', units],
            ]);
          });
        } else {
          expect(plan.waves[0].dice.map((v) => v.shownValue)).toEqual(dice.map((d) => d.rawValue));
        }
      }
    },
    60_000,
  );

  test('splitD100', () => {
    expect(splitD100(37)).toEqual({ tens: 30, units: 7 });
    expect(splitD100(5)).toEqual({ tens: 100, units: 5 });
    expect(splitD100(40)).toEqual({ tens: 40, units: 10 });
    expect(splitD100(100)).toEqual({ tens: 100, units: 10 });
    expect(splitD100(1)).toEqual({ tens: 100, units: 1 });
    expect(splitD100(99)).toEqual({ tens: 90, units: 9 });
  });

  test('caps visible dice at 20', () => {
    const plan = planVisuals(roll('30d6', createSecureRandom()), BOUNDS);
    expect(MAX_VISIBLE_DICE).toBe(20);
    expect(plan.waves.flatMap((w) => w.dice)).toHaveLength(20);
    expect(plan.hiddenRollIds).toHaveLength(10);
  });

  test('d100 counts as two visible dice', () => {
    const plan = planVisuals(roll('11d100', createSecureRandom()), BOUNDS);
    expect(plan.waves[0].dice).toHaveLength(20);
    expect(plan.hiddenRollIds).toHaveLength(1);
  });

  test('caps waves at 3', () => {
    const plan = planVisuals(roll('1d6!', seq([6, 6, 6, 6, 6, 2])), BOUNDS);
    expect(MAX_WAVES).toBe(3);
    expect(plan.waves).toHaveLength(3);
    expect(plan.hiddenRollIds).toHaveLength(3);
  });

  test('reroll lands in second wave', () => {
    const plan = planVisuals(roll('2d6ro<2', seq([1, 5, 4])), BOUNDS);
    expect(plan.waves.map((w) => w.dice.map((d) => d.shownValue))).toEqual([[1, 5], [4]]);
  });
});
