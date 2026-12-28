import { evaluate, type RollResult } from '../notation/evaluate';
import { parse } from '../notation/parser';
import type { ParseError } from '../notation/ast';
import type { ImpactHandler, SceneHandle } from '../render/scene';
import { createSecureRandom, type RandomSource } from '../rng/secureRandom';
import { syncPlanner, type Planner } from './planner';

export type RollOutcome =
  | { kind: 'error'; error: ParseError }
  /**
   * `latest` is false when a newer roll started before this one finished.
   * `visualFailed` means the 3D layer threw; the result itself is still valid.
   */
  | { kind: 'done'; result: RollResult; latest: boolean; visualFailed: boolean };

/** Lets the browser paint (e.g. the "rolling" state) before the synchronous simulation. */
function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(resolve, 0));
    else setTimeout(resolve, 0);
  });
}

/** parse → decide (secure RNG) → plan visuals → play. */
export class RollController {
  private seq = 0;

  constructor(
    private readonly scene: SceneHandle,
    private readonly rng: RandomSource = createSecureRandom(),
    private readonly yieldToPaint: () => Promise<void> = nextPaint,
    private readonly planner: Planner = syncPlanner,
  ) {}

  /**
   * `onStart` runs once the formula is valid, before the throw is simulated.
   * `onImpact` fires as each die visibly hits something during playback.
   */
  async roll(formula: string, onStart?: () => void, onImpact?: ImpactHandler): Promise<RollOutcome> {
    const parsed = parse(formula);
    if (!parsed.ok) return { kind: 'error', error: parsed.error };

    const id = ++this.seq;
    // The result is decided here, before and independently of any physics.
    const result = evaluate(parsed.expr, this.rng, formula.trim());
    this.scene.skipToEnd();
    onStart?.();
    await this.yieldToPaint();
    if (id !== this.seq) return { kind: 'done', result, latest: false, visualFailed: false };

    let visualFailed = false;
    try {
      this.scene.skipToEnd();
      const plan = await this.planner(result, this.scene.getBounds());
      // A newer roll may have started while the plan was being built: never play a stale throw.
      if (id !== this.seq) return { kind: 'done', result, latest: false, visualFailed: false };
      const rerolled = new Set(
        result.groups.flatMap((g) => g.dice.filter((d) => d.status === 'rerolled').map((d) => d.id)),
      );
      await this.scene.play(plan, rerolled, onImpact);
    } catch {
      // 3D is decoration: never let it hide a valid result.
      visualFailed = true;
    }
    return { kind: 'done', result, latest: id === this.seq, visualFailed };
  }
}
