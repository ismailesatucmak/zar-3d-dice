import { describe, expect, test } from 'vitest';
import { evaluate } from '../../src/notation/evaluate';
import { parse } from '../../src/notation/parser';
import { decodePlan, encodePlan } from '../../src/roll/planCodec';
import { planVisuals } from '../../src/roll/plan';
import { createSecureRandom } from '../../src/rng/secureRandom';
import { shownFaceValue } from '../helpers/shownFace';

const BOUNDS = { width: 7, depth: 10 };

function rollOf(formula: string, rng = createSecureRandom()) {
  const r = parse(formula);
  if (!r.ok) throw new Error(r.error.message);
  return evaluate(r.expr, rng, formula);
}

/** Structured clone, as postMessage would do. */
const clone = <T>(x: T): T => structuredClone(x);

describe('plan codec', () => {
  test('round-trips a multi-wave plan', () => {
    // 1s on d6 with r1 force rerolls into later waves.
    let n = 0;
    const result = evaluate((parse('3d6r1') as { ok: true; expr: never }).expr, () => (n++ < 4 ? 1 : 4), '3d6r1');
    const plan = planVisuals(result, BOUNDS);
    expect(plan.waves.length).toBeGreaterThan(1);
    const back = decodePlan(clone(encodePlan(plan).data));
    expect(back.hiddenRollIds).toEqual(plan.hiddenRollIds);
    back.waves.forEach((w, i) => {
      const orig = plan.waves[i];
      expect(w.recording.frameCount).toBe(orig.recording.frameCount);
      expect(w.recording.resultFaces).toEqual(orig.recording.resultFaces);
      w.recording.positions.forEach((p, k) => expect(Array.from(p)).toEqual(Array.from(orig.recording.positions[k])));
      w.dice.forEach((d, k) => {
        const o = orig.dice[k];
        expect([d.rollId, d.kind, d.shownValue]).toEqual([o.rollId, o.kind, o.shownValue]);
        expect(d.meshOffset.toArray()).toEqual(o.meshOffset.toArray());
      });
    });
  });

  test('transfer list holds every recording buffer exactly once', () => {
    const plan = planVisuals(rollOf('4d6'), BOUNDS);
    const { data, transfer } = encodePlan(plan);
    const buffers = data.waves.flatMap((w) => [...w.recording.positions, ...w.recording.quaternions].map((a) => a.buffer));
    expect(new Set(transfer)).toEqual(new Set(buffers));
    expect(transfer).toHaveLength(new Set(transfer).size);
  });

  test.each(['3d4', '3d6', '3d8', '3d10', '3d12', '3d20', '2d100'])('decoded plans still show the decided value — %s', (f) => {
    const rng = createSecureRandom();
    for (let r = 0; r < 20; r++) {
      const plan = decodePlan(clone(encodePlan(planVisuals(rollOf(f, rng), BOUNDS)).data));
      for (const wave of plan.waves) wave.dice.forEach((d, i) => expect(shownFaceValue(wave, i)).toBe(d.shownValue));
    }
  });
});
