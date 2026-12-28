export type ShortcutAction = 'adv' | 'dis' | 'crit' | 'reroll' | 'focus' | null;

type KeyLike = { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean };
type Context = { typing: boolean; dialogOpen: boolean };

const KEYS: Record<string, Exclude<ShortcutAction, null>> = {
  a: 'adv',
  d: 'dis',
  k: 'crit',
  r: 'reroll',
  '/': 'focus',
};

/** Table shortcuts; silent while typing, while a dialog is open and for browser chords. */
export function shortcutFor(e: KeyLike, ctx: Context): ShortcutAction {
  if (ctx.typing || ctx.dialogOpen || e.ctrlKey || e.metaKey || e.altKey) return null;
  // Plain ASCII lower-casing: Turkish 'İ'/'ı' must not turn into shortcut letters.
  const k = e.key.length === 1 && e.key >= 'A' && e.key <= 'Z' ? e.key.toLowerCase() : e.key;
  return KEYS[k] ?? null;
}

function isTyping(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && el.type !== 'button');
}

export function installShortcuts(run: (action: Exclude<ShortcutAction, null>) => void): void {
  document.addEventListener('keydown', (e) => {
    const action = shortcutFor(e, {
      typing: isTyping(document.activeElement),
      dialogOpen: document.querySelector('dialog[open]') !== null,
    });
    if (!action || e.repeat) return;
    e.preventDefault();
    run(action);
  });
}
