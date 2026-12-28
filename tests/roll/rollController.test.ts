import { describe, expect, test, vi } from 'vitest';
import { RollController } from '../../src/roll/rollController';
import type { SceneHandle } from '../../src/render/scene';
import type { VisualPlan } from '../../src/roll/plan';

function fakeScene() {
  let pending: (() => void) | null = null;
  const finish = () => {
    pending?.();
    pending = null;
  };
  const play = vi.fn(() => new Promise<void>((r) => (pending = r)));
  const skipToEnd = vi.fn(finish);
  const scene: SceneHandle = { play, skipToEnd, getBounds: () => ({ width: 7, depth: 10 }),
    setDiceTheme: vi.fn(),
    setSurface: vi.fn(),
    dispose: vi.fn(),
  };
  return { scene, play, skipToEnd, finish };
}

describe('RollController', () => {
  test('returns a parse error without playing', async () => {
    const f = fakeScene();
    const out = await new RollController(f.scene).roll('2d6+abc');
    expect(out.kind).toBe('error');
    expect(f.play).not.toHaveBeenCalled();
  });

  test('resolves with the result once the animation ends', async () => {
    const f = fakeScene();
    const p = new RollController(f.scene).roll('3d6+3');
    await vi.waitFor(() => expect(f.play).toHaveBeenCalled());
    f.finish();
    const out = await p;
    if (out.kind !== 'done') throw new Error('expected done');
    expect(out.latest).toBe(true);
    expect(out.result.total).toBeGreaterThanOrEqual(6);
    expect(out.result.total).toBeLessThanOrEqual(21);
  });

  test('a second roll skips the first animation and marks it stale', async () => {
    const f = fakeScene();
    const ctrl = new RollController(f.scene);
    const first = ctrl.roll('1d20');
    const second = ctrl.roll('1d6');
    expect(f.skipToEnd).toHaveBeenCalled();
    await vi.waitFor(() => expect(f.play).toHaveBeenCalled());
    f.finish();
    const [a, b] = await Promise.all([first, second]);
    expect(f.play).toHaveBeenCalledTimes(1);
    expect(a.kind === 'done' && a.latest).toBe(false);
    expect(b.kind === 'done' && b.latest).toBe(true);
  });

  test('passes rerolled dice to the scene for fading', async () => {
    const f = fakeScene();
    const ctrl = new RollController(f.scene, () => 1);
    const p = ctrl.roll('1d6ro1');
    await vi.waitFor(() => expect(f.play).toHaveBeenCalled());
    f.finish();
    await p;
    const calls = f.play.mock.calls as unknown as [unknown, Set<number>][];
    expect(calls[0][1].size).toBe(1);
  });

  test('still returns the result when the 3D layer fails', async () => {
    const f = fakeScene();
    f.play.mockImplementationOnce(() => Promise.reject(new Error('webgl lost')));
    const out = await new RollController(f.scene).roll('2d6');
    expect(out.kind).toBe('done');
  });

  test('onStart runs before the simulation and gets a frame to paint', async () => {
    const f = fakeScene();
    const order: string[] = [];
    const ctrl = new RollController(f.scene, undefined, () => {
      order.push('yield');
      return Promise.resolve();
    });
    f.play.mockImplementationOnce(() => {
      order.push('play');
      return Promise.resolve();
    });
    await ctrl.roll('1d6', () => order.push('start'));
    expect(order).toEqual(['start', 'yield', 'play']);
  });

  test('forwards the impact callback to the scene', async () => {
    const f = fakeScene();
    const onImpact = vi.fn();
    const p = new RollController(f.scene).roll('2d6', undefined, onImpact);
    await vi.waitFor(() => expect(f.play).toHaveBeenCalled());
    f.finish();
    await p;
    const calls = f.play.mock.calls as unknown as [unknown, unknown, unknown][];
    expect(calls[0][2]).toBe(onImpact);
  });

  test('a roll whose plan arrives after a newer roll started is not played', async () => {
    const f = fakeScene();
    const resolvers: ((p: VisualPlan) => void)[] = [];
    const planner = () => new Promise<VisualPlan>((r) => resolvers.push(r));
    const ctrl = new RollController(f.scene, undefined, () => Promise.resolve(), planner);
    const first = ctrl.roll('1d6');
    await vi.waitFor(() => expect(resolvers).toHaveLength(1));
    const second = ctrl.roll('1d8');
    await vi.waitFor(() => expect(resolvers).toHaveLength(2));
    resolvers[0]({ waves: [], hiddenRollIds: [] });
    const a = await first;
    expect(a.kind === 'done' && a.latest).toBe(false);
    expect(f.play).not.toHaveBeenCalled();
    resolvers[1]({ waves: [], hiddenRollIds: [] });
    await vi.waitFor(() => expect(f.play).toHaveBeenCalledTimes(1));
    f.finish();
    const b = await second;
    expect(b.kind === 'done' && b.latest).toBe(true);
  });
});
