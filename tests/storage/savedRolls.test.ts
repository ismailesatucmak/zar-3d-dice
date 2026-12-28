import { describe, expect, test } from 'vitest';
import { createSavedRollStore, type SaveResult } from '../../src/storage/savedRolls';

const KEY = 'zar.saved.v1';

function fakeStorage(initial: Record<string, string> = {}, failWrites = false): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => {
      if (failWrites) throw new Error('QuotaExceeded');
      data.set(k, v);
    },
  };
}

function ids() {
  let n = 0;
  return () => `id${++n}`;
}

const message = (r: SaveResult) => (r.ok ? '' : r.message);

describe('saved roll store', () => {
  test('starts empty', () => {
    expect(createSavedRollStore(fakeStorage()).list()).toEqual([]);
  });

  test('add, update and remove persist across instances', () => {
    const storage = fakeStorage();
    const store = createSavedRollStore(storage, ids());
    store.add('Goblin saldırısı', '1d20+4');
    store.add('Ateş topu', '8d6');
    expect(createSavedRollStore(storage).list()).toEqual([
      { id: 'id1', name: 'Goblin saldırısı', formula: '1d20+4' },
      { id: 'id2', name: 'Ateş topu', formula: '8d6' },
    ]);
    store.update('id1', 'Goblin', '1d20+5');
    store.remove('id2');
    expect(createSavedRollStore(storage).list()).toEqual([{ id: 'id1', name: 'Goblin', formula: '1d20+5' }]);
  });

  test('trims names and formulas', () => {
    const store = createSavedRollStore(null, ids());
    store.add('  Kılıç  ', ' 1d8+3 ');
    expect(store.list()[0]).toEqual({ id: 'id1', name: 'Kılıç', formula: '1d8+3' });
  });

  test('rejects an empty name', () => {
    expect(message(createSavedRollStore(null).add('   ', '1d6'))).toBe('Bir ad yaz');
  });

  test('rejects a name longer than 40 characters', () => {
    expect(message(createSavedRollStore(null).add('x'.repeat(41), '1d6'))).toBe('Ad en fazla 40 karakter');
  });

  test('rejects an invalid formula with the parser message', () => {
    expect(message(createSavedRollStore(null).add('Bozuk', '2d6+abc'))).toBe('Anlaşılmayan ifade');
  });

  test('rejects a 51st entry', () => {
    const store = createSavedRollStore(null, ids());
    for (let i = 0; i < 50; i++) expect(store.add(`a${i}`, '1d6').ok).toBe(true);
    expect(message(store.add('fazla', '1d6'))).toBe('En fazla 50 kayıtlı atış');
  });

  test('update of an unknown id fails, remove of one is a no-op', () => {
    const store = createSavedRollStore(null, ids());
    store.add('a', '1d6');
    expect(store.update('yok', 'b', '1d4').ok).toBe(false);
    expect(store.remove('yok')).toHaveLength(1);
  });

  test('update validates like add', () => {
    const store = createSavedRollStore(null, ids());
    store.add('a', '1d6');
    expect(message(store.update('id1', '', '1d6'))).toBe('Bir ad yaz');
    expect(store.list()[0].name).toBe('a');
  });

  test('corrupt JSON and malformed entries are skipped', () => {
    expect(createSavedRollStore(fakeStorage({ [KEY]: '{bozuk' })).list()).toEqual([]);
    const mixed = JSON.stringify([{ id: 'x', name: 'İyi', formula: '1d6' }, { id: 1, name: 'Kötü' }, 'hmm', null]);
    expect(createSavedRollStore(fakeStorage({ [KEY]: mixed })).list()).toEqual([{ id: 'x', name: 'İyi', formula: '1d6' }]);
  });

  test('failing writes do not throw and keep the entry in memory', () => {
    const store = createSavedRollStore(fakeStorage({}, true), ids());
    expect(store.add('a', '1d6').ok).toBe(true);
    expect(store.list()).toHaveLength(1);
  });

  test('list() returns a copy', () => {
    const store = createSavedRollStore(null, ids());
    store.add('a', '1d6');
    store.list().pop();
    expect(store.list()).toHaveLength(1);
  });
});
