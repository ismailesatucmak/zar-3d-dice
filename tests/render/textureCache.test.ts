import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { getDieModel } from '../../src/dice/models';
import { getDieTexture, releaseDieTexturesExcept } from '../../src/render/labelTexture';
import { findDiceTheme } from '../../src/themes/diceThemes';

// Node has no canvas: a context whose every method is a no-op is enough to exercise the cache.
function fakeContext(): CanvasRenderingContext2D {
  return new Proxy({} as CanvasRenderingContext2D, {
    get: (target, prop) => (prop in target ? target[prop as keyof typeof target] : () => ({ width: 10 })),
    set: (target, prop, value) => Reflect.set(target, prop, value),
  });
}

const g = globalThis as { document?: unknown };
let saved: unknown;

beforeAll(() => {
  saved = g.document;
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: fakeContext }) };
});

afterAll(() => {
  g.document = saved;
});

describe('die texture cache', () => {
  test('releasing keeps the current theme and disposes the others', () => {
    const model = getDieModel('d6');
    const klasik = getDieTexture(model, findDiceTheme('klasik'));
    const yakut = getDieTexture(model, findDiceTheme('yakut'));
    let disposed = false;
    klasik.addEventListener('dispose', () => (disposed = true));

    releaseDieTexturesExcept('yakut');

    expect(disposed).toBe(true);
    expect(getDieTexture(model, findDiceTheme('yakut'))).toBe(yakut);
    expect(getDieTexture(model, findDiceTheme('klasik'))).not.toBe(klasik);
  });
});
