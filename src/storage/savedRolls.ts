import { parse } from '../notation/parser';

export type SavedRoll = { id: string; name: string; formula: string };
export type SaveResult = { ok: true; list: SavedRoll[] } | { ok: false; message: string };
export type SavedRollStore = {
  list(): SavedRoll[];
  add(name: string, formula: string): SaveResult;
  update(id: string, name: string, formula: string): SaveResult;
  remove(id: string): SavedRoll[];
};

const KEY = 'zar.saved.v1';
export const MAX_SAVED = 50;
export const MAX_NAME = 40;

function isSaved(x: unknown): x is SavedRoll {
  if (typeof x !== 'object' || x === null) return false;
  const e = x as Record<string, unknown>;
  return typeof e.id === 'string' && typeof e.name === 'string' && typeof e.formula === 'string';
}

function load(storage: Storage | null): SavedRoll[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isSaved).slice(0, MAX_SAVED) : [];
  } catch {
    return [];
  }
}

/** Returns an error message, or null when the pair can be saved. */
function validate(name: string, formula: string): string | null {
  if (name === '') return 'Bir ad yaz';
  if (name.length > MAX_NAME) return `Ad en fazla ${MAX_NAME} karakter`;
  const parsed = parse(formula);
  return parsed.ok ? null : parsed.error.message;
}

function defaultId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

/** Named rolls kept on the device, in the order they were added. */
export function createSavedRollStore(storage: Storage | null, newId: () => string = defaultId): SavedRollStore {
  let entries = load(storage);

  function commit(next: SavedRoll[]): SavedRoll[] {
    entries = next;
    try {
      storage?.setItem(KEY, JSON.stringify(entries));
    } catch {
      // Storage full or blocked: the list still works for this session.
    }
    return [...entries];
  }

  return {
    list: () => [...entries],
    add(rawName, rawFormula) {
      const name = rawName.trim();
      const formula = rawFormula.trim();
      const error = validate(name, formula);
      if (error) return { ok: false, message: error };
      if (entries.length >= MAX_SAVED) return { ok: false, message: `En fazla ${MAX_SAVED} kayıtlı atış` };
      return { ok: true, list: commit([...entries, { id: newId(), name, formula }]) };
    },
    update(id, rawName, rawFormula) {
      const name = rawName.trim();
      const formula = rawFormula.trim();
      if (!entries.some((e) => e.id === id)) return { ok: false, message: 'Kayıt bulunamadı' };
      const error = validate(name, formula);
      if (error) return { ok: false, message: error };
      return { ok: true, list: commit(entries.map((e) => (e.id === id ? { id, name, formula } : e))) };
    },
    remove(id) {
      return entries.some((e) => e.id === id) ? commit(entries.filter((e) => e.id !== id)) : [...entries];
    },
  };
}
