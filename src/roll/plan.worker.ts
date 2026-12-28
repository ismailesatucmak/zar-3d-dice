/// <reference lib="webworker" />
import type { RollResult } from '../notation/evaluate';
import type { TableBounds } from '../physics/simulate';
import { planVisuals } from './plan';
import { encodePlan } from './planCodec';

// The roll is already decided on the main thread; this worker only animates it.
self.onmessage = (e: MessageEvent<{ id: number; result: RollResult; bounds: TableBounds }>) => {
  const { id, result, bounds } = e.data;
  try {
    const { data, transfer } = encodePlan(planVisuals(result, bounds));
    (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, plan: data }, transfer);
  } catch (err) {
    (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id, error: String(err) });
  }
};
