import { describe, expect, test } from 'vitest';
import { createSettingsStore } from '../../src/storage/settings';

const KEY = 'zar.settings.v1';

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

describe('settings store', () => {
  test('returns defaults when empty', () => {
    expect(createSettingsStore(fakeStorage()).get()).toEqual({ diceTheme: 'klasik', surface: 'kece', sound: true, vibration: true });
  });

  test('persists set() across store instances', () => {
    const storage = fakeStorage();
    createSettingsStore(storage).set({ diceTheme: 'yakut' });
    createSettingsStore(storage).set({ surface: 'ahsap' });
    expect(createSettingsStore(storage).get()).toEqual({ diceTheme: 'yakut', surface: 'ahsap', sound: true, vibration: true });
  });

  test('unknown saved theme falls back to default, valid surface kept', () => {
    const storage = fakeStorage({ [KEY]: JSON.stringify({ diceTheme: 'yok', surface: 'tas' }) });
    expect(createSettingsStore(storage).get()).toEqual({ diceTheme: 'klasik', surface: 'tas', sound: true, vibration: true });
  });

  test('corrupt JSON gives defaults', () => {
    expect(createSettingsStore(fakeStorage({ [KEY]: '{bozuk' })).get()).toEqual({ diceTheme: 'klasik', surface: 'kece', sound: true, vibration: true });
  });

  test('failing writes do not throw and keep the value in memory', () => {
    const store = createSettingsStore(fakeStorage({}, true));
    expect(() => store.set({ diceTheme: 'kristal' })).not.toThrow();
    expect(store.get().diceTheme).toBe('kristal');
  });

  test('set() ignores unknown ids', () => {
    const store = createSettingsStore(fakeStorage());
    expect(store.set({ diceTheme: 'yok', surface: 'deri' })).toEqual({ diceTheme: 'klasik', surface: 'deri', sound: true, vibration: true });
  });

  test('works in memory without storage', () => {
    const store = createSettingsStore(null);
    store.set({ surface: 'parsomen' });
    expect(store.get().surface).toBe('parsomen');
  });

  test('get() returns a copy', () => {
    const store = createSettingsStore(null);
    store.get().diceTheme = 'yakut';
    expect(store.get().diceTheme).toBe('klasik');
  });

  test('sound and vibration switches persist', () => {
    const storage = fakeStorage();
    createSettingsStore(storage).set({ sound: false });
    createSettingsStore(storage).set({ vibration: false });
    expect(createSettingsStore(storage).get()).toMatchObject({ sound: false, vibration: false });
  });

  test('non-boolean saved switches fall back to on', () => {
    const storage = fakeStorage({ [KEY]: JSON.stringify({ sound: 'evet', vibration: 0 }) });
    expect(createSettingsStore(storage).get()).toMatchObject({ sound: true, vibration: true });
  });

  test('settings saved before switches existed keep their theme and get switches on', () => {
    const storage = fakeStorage({ [KEY]: JSON.stringify({ diceTheme: 'yakut', surface: 'tas' }) });
    expect(createSettingsStore(storage).get()).toEqual({ diceTheme: 'yakut', surface: 'tas', sound: true, vibration: true });
  });
});
