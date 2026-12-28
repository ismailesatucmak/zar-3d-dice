import type { RollResult } from '../notation/evaluate';
import type { TableBounds } from '../physics/simulate';
import { planVisuals, type VisualPlan } from './plan';
import { decodePlan, type PlanData } from './planCodec';

/** Builds the 3D animation for an already decided roll. */
export type Planner = (result: RollResult, bounds: TableBounds) => Promise<VisualPlan>;

export const syncPlanner: Planner = (result, bounds) => Promise.resolve(planVisuals(result, bounds));

/** A worker that has not answered by then is presumed stuck. */
export const WORKER_TIMEOUT_MS = 10_000;

type Reply = { id: number; plan?: PlanData; error?: string };
type Pending = {
  resolve: (p: VisualPlan) => void;
  reject: (e: unknown) => void;
  result: RollResult;
  bounds: TableBounds;
  timer: ReturnType<typeof setTimeout>;
};

/** What a superseded request gets: the controller drops it anyway, so nothing is built. */
const EMPTY_PLAN: VisualPlan = { waves: [], hiddenRollIds: [] };

/**
 * Runs physics off the main thread so big rolls never freeze the screen.
 * Any worker trouble (cannot start, crashes, errors, silence) falls back to the main thread;
 * after a crash or timeout the worker is dropped for good.
 */
export function createWorkerPlanner(makeWorker: () => Worker = defaultWorker): Planner {
  let worker: Worker | null = null;
  let dead = false;
  let nextId = 0;
  const pending = new Map<number, Pending>();

  /** Builds the plan here instead; a failure rejects, so the roll still ends (as "visual failed"). */
  function settleOnMainThread(id: number): void {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    clearTimeout(p.timer);
    try {
      p.resolve(planVisuals(p.result, p.bounds));
    } catch (e) {
      p.reject(e);
    }
  }

  /** Drops the worker for good. Only the newest request is still worth building; older ones are stale. */
  function giveUp(): void {
    dead = true;
    worker?.terminate();
    worker = null;
    const ids = [...pending.keys()];
    const newest = Math.max(...ids);
    for (const id of ids) {
      if (id === newest) continue;
      const p = pending.get(id)!;
      pending.delete(id);
      clearTimeout(p.timer);
      p.resolve(EMPTY_PLAN);
    }
    if (ids.length > 0) settleOnMainThread(newest);
  }

  function ensureWorker(): Worker | null {
    if (dead) return null;
    if (worker) return worker;
    try {
      worker = makeWorker();
    } catch {
      dead = true;
      return null;
    }
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const { id, plan } = e.data;
      const p = pending.get(id);
      if (!p) return;
      if (!plan) {
        settleOnMainThread(id);
        return;
      }
      pending.delete(id);
      clearTimeout(p.timer);
      p.resolve(decodePlan(plan));
    };
    worker.onerror = () => giveUp();
    return worker;
  }

  return (result, bounds) => {
    const w = ensureWorker();
    if (!w) return syncPlanner(result, bounds);
    const id = ++nextId;
    return new Promise<VisualPlan>((resolve, reject) => {
      const timer = setTimeout(giveUp, WORKER_TIMEOUT_MS);
      pending.set(id, { resolve, reject, result, bounds, timer });
      try {
        w.postMessage({ id, result, bounds });
      } catch {
        giveUp();
      }
    });
  };
}

function defaultWorker(): Worker {
  return new Worker(new URL('./plan.worker.ts', import.meta.url), { type: 'module' });
}
