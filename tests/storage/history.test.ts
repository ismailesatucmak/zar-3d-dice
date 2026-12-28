import { describe, expect, test } from 'vitest';
import { createHistoryStore } from '../../src/storage/history';

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}

describe('history store', () => {
  test('history keeps newest first and caps at 50', () => {
    const store = createHistoryStore(memoryStorage());
    for (let i = 0; i < 55; i++) store.add({ formula: `1d${i}`, total: i, at: i });
    const list = store.list();
    expect(list).toHaveLength(50);
    expect(list[0].total).toBe(54);
    expect(list[49].total).toBe(5);
  });

  test('persists across store instances', () => {
    const storage = memoryStorage();
    createHistoryStore(storage).add({ formula: '1d20+5', total: 17, at: 1 });
    expect(createHistoryStore(storage).list()).toEqual([{ formula: '1d20+5', total: 17, at: 1 }]);
  });

  test('history survives corrupt storage', () => {
    const store = createHistoryStore(memoryStorage({ 'zar.history.v1': '{bad' }));
    expect(store.list()).toEqual([]);
    store.add({ formula: '1d6', total: 3, at: 1 });
    expect(store.list()).toHaveLength(1);
  });

  test('ignores entries with the wrong shape', () => {
    const raw = JSON.stringify([{ x: 1 }, { formula: '1d6', total: 2, at: 3 }]);
    const store = createHistoryStore(memoryStorage({ 'zar.history.v1': raw }));
    expect(store.list()).toEqual([{ formula: '1d6', total: 2, at: 3 }]);
  });

  test('clear empties the list', () => {
    const store = createHistoryStore(memoryStorage());
    store.add({ formula: '1d6', total: 3, at: 1 });
    store.clear();
    expect(store.list()).toEqual([]);
  });

  test('works when storage throws', () => {
    const broken = memoryStorage();
    broken.setItem = () => {
      throw new Error('quota');
    };
    const store = createHistoryStore(broken);
    expect(() => store.add({ formula: '1d6', total: 3, at: 1 })).not.toThrow();
    expect(store.list()).toHaveLength(1);
  });
});
