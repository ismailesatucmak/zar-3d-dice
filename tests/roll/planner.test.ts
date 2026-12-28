import { afterEach, describe, expect, test, vi } from 'vitest';
import { evaluate } from '../../src/notation/evaluate';
import { parse } from '../../src/notation/parser';
import { encodePlan } from '../../src/roll/planCodec';
import { planVisuals } from '../../src/roll/plan';
import { createWorkerPlanner, WORKER_TIMEOUT_MS } from '../../src/roll/planner';

const BOUNDS = { width: 7, depth: 10 };

function rollOf(formula: string) {
  const r = parse(formula);
  if (!r.ok) throw new Error(r.error.message);
  return evaluate(r.expr, () => 3, formula);
}

type Msg = { id: number; result: unknown; bounds: unknown };

/** Minimal Worker stand-in: records posted messages; tests reply through `reply`. */
function fakeWorker() {
  const posted: Msg[] = [];
  const worker = {
    onmessage: null as ((e: MessageEvent) => void) | null,
    onerror: null as ((e: ErrorEvent) => void) | null,
    postMessage: (m: Msg) => void posted.push(m),
    terminate: vi.fn(),
  };
  const reply = (data: unknown) => worker.onmessage?.({ data } as MessageEvent);
  return { worker: worker as unknown as Worker, posted, reply, raw: worker };
}

afterEach(() => vi.useRealTimers());

describe('worker planner', () => {
  test('matches replies by id', async () => {
    const f = fakeWorker();
    const planner = createWorkerPlanner(() => f.worker);
    const a = planner(rollOf('1d6'), BOUNDS);
    const b = planner(rollOf('2d6'), BOUNDS);
    const [ma, mb] = f.posted;
    f.reply({ id: mb.id, plan: encodePlan(planVisuals(rollOf('2d6'), BOUNDS)).data });
    f.reply({ id: ma.id, plan: encodePlan(planVisuals(rollOf('1d6'), BOUNDS)).data });
    expect((await a).waves[0].dice).toHaveLength(1);
    expect((await b).waves[0].dice).toHaveLength(2);
  });

  test('falls back to the main thread when the worker reports an error', async () => {
    const f = fakeWorker();
    const planner = createWorkerPlanner(() => f.worker);
    const p = planner(rollOf('3d6'), BOUNDS);
    f.reply({ id: f.posted[0].id, error: 'boom' });
    expect((await p).waves[0].dice).toHaveLength(3);
  });

  test('falls back when the worker crashes, and stops using it', async () => {
    const f = fakeWorker();
    const planner = createWorkerPlanner(() => f.worker);
    const p = planner(rollOf('2d8'), BOUNDS);
    f.raw.onerror?.({} as ErrorEvent);
    expect((await p).waves[0].dice).toHaveLength(2);
    await planner(rollOf('1d4'), BOUNDS);
    expect(f.posted).toHaveLength(1);
  });

  test('falls back when the worker never answers', async () => {
    vi.useFakeTimers();
    const f = fakeWorker();
    const p = createWorkerPlanner(() => f.worker)(rollOf('1d20'), BOUNDS);
    await vi.advanceTimersByTimeAsync(WORKER_TIMEOUT_MS + 1);
    expect((await p).waves[0].dice).toHaveLength(1);
  });

  test('falls back when no worker can be created', async () => {
    const planner = createWorkerPlanner(() => {
      throw new Error('no Worker');
    });
    expect((await planner(rollOf('2d10'), BOUNDS)).waves[0].dice).toHaveLength(2);
  });

  test('rejects (instead of hanging) when the main-thread fallback also fails', async () => {
    const f = fakeWorker();
    const broken = { ...rollOf('1d6') };
    broken.groups = [{ ...broken.groups[0], dice: [{ ...broken.groups[0].dice[0], sides: 7 as never }] }];
    const p = createWorkerPlanner(() => f.worker)(broken, BOUNDS);
    f.reply({ id: f.posted[0].id, error: 'boom' });
    await expect(p).rejects.toThrow();
  });

  test('when the worker dies, only the newest request is built on the main thread', async () => {
    const f = fakeWorker();
    const planner = createWorkerPlanner(() => f.worker);
    const older = planner(rollOf('3d6'), BOUNDS);
    const newer = planner(rollOf('2d8'), BOUNDS);
    f.raw.onerror?.({} as ErrorEvent);
    expect((await older).waves).toEqual([]);
    expect((await newer).waves[0].dice).toHaveLength(2);
  });
});
