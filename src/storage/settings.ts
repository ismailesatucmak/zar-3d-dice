import { DEFAULT_DICE_THEME_ID, DICE_THEMES } from '../themes/diceThemes';
import { DEFAULT_SURFACE_ID, SURFACES } from '../themes/surfaces';

export type Settings = { diceTheme: string; surface: string; sound: boolean; vibration: boolean };
export type SettingsStore = { get(): Settings; set(patch: Partial<Settings>): Settings };

const KEY = 'zar.settings.v1';
const DEFAULTS: Settings = { diceTheme: DEFAULT_DICE_THEME_ID, surface: DEFAULT_SURFACE_ID, sound: true, vibration: true };

const isTheme = (v: unknown): v is string => typeof v === 'string' && DICE_THEMES.some((t) => t.id === v);
const isSurface = (v: unknown): v is string => typeof v === 'string' && SURFACES.some((s) => s.id === v);

/** Keeps only known ids from `patch`, on top of `base`. */
function merge(base: Settings, patch: Partial<Record<keyof Settings, unknown>>): Settings {
  return {
    diceTheme: isTheme(patch.diceTheme) ? patch.diceTheme : base.diceTheme,
    surface: isSurface(patch.surface) ? patch.surface : base.surface,
    sound: typeof patch.sound === 'boolean' ? patch.sound : base.sound,
    vibration: typeof patch.vibration === 'boolean' ? patch.vibration : base.vibration,
  };
}

function load(storage: Storage | null): Settings {
  if (!storage) return DEFAULTS;
  try {
    const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? '{}');
    return typeof parsed === 'object' && parsed !== null ? merge(DEFAULTS, parsed) : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

/** Look-and-feel choices kept on the device. Bad or missing data falls back to defaults. */
export function createSettingsStore(storage: Storage | null): SettingsStore {
  let current = load(storage);
  return {
    get: () => ({ ...current }),
    set(patch) {
      current = merge(current, patch);
      try {
        storage?.setItem(KEY, JSON.stringify(current));
      } catch {
        // Storage full or blocked: the choice still applies for this session.
      }
      return { ...current };
    },
  };
}
