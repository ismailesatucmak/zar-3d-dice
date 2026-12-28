export type HistoryEntry = { formula: string; total: number; at: number };
export type HistoryStore = { list(): HistoryEntry[]; add(e: HistoryEntry): void; clear(): void };

const KEY = 'zar.history.v1';

function isEntry(x: unknown): x is HistoryEntry {
  if (typeof x !== 'object' || x === null) return false;
  const e = x as Record<string, unknown>;
  return typeof e.formula === 'string' && typeof e.total === 'number' && typeof e.at === 'number';
}

function load(storage: Storage): HistoryEntry[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    return [];
  }
}

/** Newest-first roll history kept on the device. Storage failures never break rolling. */
export function createHistoryStore(storage: Storage, max = 50): HistoryStore {
  let entries = load(storage);
  const save = () => {
    try {
      storage.setItem(KEY, JSON.stringify(entries));
    } catch {
      // Storage full or blocked (private mode): keep the in-memory list.
    }
  };
  return {
    list: () => [...entries],
    add(e) {
      entries = [e, ...entries].slice(0, max);
      save();
    },
    clear() {
      entries = [];
      save();
    },
  };
}
