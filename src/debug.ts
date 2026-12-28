import { evaluate } from './notation/evaluate';
import { parse } from './notation/parser';
import { createScene } from './render/scene';
import { planVisuals } from './roll/plan';
import { createSecureRandom } from './rng/secureRandom';

/** `?debug=<formula>` — full-screen table that throws one roll and reports what it shows. */
export async function runDebug(formula: string, root: HTMLElement): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100vw;height:100vh';
  root.append(canvas);
  const scene = createScene(canvas);
  const parsed = parse(formula.startsWith('d') ? `1${formula}` : formula);
  if (!parsed.ok) throw new Error(parsed.error.message);
  const result = evaluate(parsed.expr, createSecureRandom(), formula);
  await scene.play(planVisuals(result, scene.getBounds()));
  document.body.dataset.lastShown = String(result.total);
}
