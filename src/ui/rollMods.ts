import type { RollMods } from '../notation/transform';

export type RollModsControl = { get(): RollMods; reset(): void; toggle(key: 'adv' | 'dis' | 'crit'): void };

type Key = 'adv' | 'dis' | 'crit';

const LABELS: Record<Key, string> = { adv: 'Avantaj', dis: 'Dezavantaj', crit: 'Kritik' };

/** Avantaj / Dezavantaj / Kritik toggles for the next roll. Avantaj and Dezavantaj exclude each other. */
export function createRollMods(root: HTMLElement): RollModsControl {
  root.classList.add('roll-mods');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Sonraki atış için');

  const state: Record<Key, boolean> = { adv: false, dis: false, crit: false };
  const buttons = {} as Record<Key, HTMLButtonElement>;

  const toggle = (key: Key) => {
    state[key] = !state[key];
    if (key === 'adv' && state.adv) state.dis = false;
    if (key === 'dis' && state.dis) state.adv = false;
    sync();
  };

  const sync = () => {
    (Object.keys(buttons) as Key[]).forEach((k) => buttons[k].setAttribute('aria-pressed', String(state[k])));
  };

  (['adv', 'dis', 'crit'] as const).forEach((key) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mod-btn mod-${key}`;
    btn.textContent = LABELS[key];
    btn.dataset.testid = `mod-${key}`;
    btn.addEventListener('click', () => toggle(key));
    buttons[key] = btn;
    root.append(btn);
  });
  sync();

  return {
    toggle,
    get: () => ({ advantage: state.adv ? 'adv' : state.dis ? 'dis' : null, crit: state.crit }),
    reset() {
      state.adv = state.dis = state.crit = false;
      sync();
    },
  };
}
