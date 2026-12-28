import { MAX_NAME, type SavedRoll, type SavedRollStore } from '../storage/savedRolls';

export type SavedRollsOptions = {
  store: SavedRollStore;
  currentFormula(): string;
  onRoll(formula: string): void;
};

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE_PX = 10;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Calls `onLongPress` after a held press (or right-click); the click that follows it is swallowed. */
function onLongPress(target: HTMLElement, onLongPress: () => void): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let start: [number, number] = [0, 0];
  let fired = false;
  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  target.addEventListener('pointerdown', (e) => {
    fired = false;
    start = [e.clientX, e.clientY];
    cancel();
    timer = setTimeout(() => {
      fired = true;
      onLongPress();
    }, LONG_PRESS_MS);
  });
  target.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) > MOVE_TOLERANCE_PX) cancel();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => target.addEventListener(type, cancel));
  target.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    cancel();
    if (!fired) onLongPress();
    fired = true;
  });
  target.addEventListener(
    'click',
    (e) => {
      if (!fired) return;
      fired = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    true,
  );
}

type Editor = { open(entry: SavedRoll | null): void };

function field(label: string, testid: string, input: HTMLInputElement): HTMLLabelElement {
  const wrap = el('label', 'editor-field');
  input.dataset.testid = testid;
  input.autocomplete = 'off';
  input.spellcheck = false;
  wrap.append(el('span', 'editor-label', label), input);
  return wrap;
}

function createEditor(store: SavedRollStore, currentFormula: () => string, onSaved: () => void): Editor {
  const dialog = el('dialog', 'sheet');
  dialog.dataset.testid = 'saved-editor';
  const body = el('form', 'sheet-body editor');
  body.method = 'dialog';
  body.noValidate = true;
  const title = el('h2', 'sheet-title');
  title.id = 'saved-editor-title';
  dialog.setAttribute('aria-labelledby', title.id);

  const name = el('input', '');
  name.maxLength = MAX_NAME;
  name.placeholder = 'örn. Goblin saldırısı';
  const formula = el('input', 'mono');
  formula.placeholder = 'örn. 1d20+4';
  formula.autocapitalize = 'off';
  const error = el('p', 'formula-error');
  error.dataset.testid = 'saved-error';
  error.setAttribute('role', 'alert');
  error.hidden = true;

  const actions = el('div', 'editor-actions');
  const remove = el('button', 'btn-danger', 'Sil');
  remove.type = 'button';
  remove.dataset.testid = 'saved-delete';
  const cancel = el('button', 'btn-ghost', 'Vazgeç');
  cancel.type = 'button';
  cancel.dataset.testid = 'saved-cancel';
  const save = el('button', 'btn-roll', 'Kaydet');
  save.type = 'submit';
  save.dataset.testid = 'saved-save';
  actions.append(remove, el('span', 'spacer'), cancel, save);

  body.append(title, field('Ad', 'saved-name', name), field('Formül', 'saved-formula', formula), error, actions);
  dialog.append(body);
  document.body.append(dialog);

  let editing: SavedRoll | null = null;
  const showError = (message: string) => {
    error.textContent = message;
    error.hidden = false;
  };

  body.addEventListener('submit', (e) => {
    e.preventDefault();
    const result = editing
      ? store.update(editing.id, name.value, formula.value)
      : store.add(name.value, formula.value);
    if (!result.ok) {
      showError(result.message);
      return;
    }
    dialog.close();
    onSaved();
  });
  cancel.addEventListener('click', () => dialog.close());
  remove.addEventListener('click', () => {
    if (editing) store.remove(editing.id);
    dialog.close();
    onSaved();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  return {
    open(entry) {
      editing = entry;
      title.textContent = entry ? 'Kaydı düzenle' : 'Yeni kayıtlı atış';
      name.value = entry?.name ?? '';
      formula.value = entry?.formula ?? currentFormula().trim();
      remove.hidden = !entry;
      error.hidden = true;
      dialog.showModal();
      (entry ? formula : name).focus();
    },
  };
}

/** Row of saved-roll chips: tap rolls, long-press or right-click edits, `+` adds. */
export function createSavedRolls(root: HTMLElement, opts: SavedRollsOptions): { render(): void } {
  root.classList.add('saved-rolls');
  root.setAttribute('aria-label', 'Kayıtlı atışlar');
  const row = el('div', 'saved-row');
  const add = el('button', 'saved-add', '+');
  add.type = 'button';
  add.dataset.testid = 'saved-add';
  add.setAttribute('aria-label', 'Formülü kaydet');
  root.append(row);

  const render = () => {
    const chips = opts.store.list().map((entry) => {
      const chip = el('button', 'saved-chip');
      chip.type = 'button';
      chip.dataset.testid = `saved-${entry.id}`;
      chip.title = `${entry.formula} — uzun bas: düzenle`;
      chip.setAttribute('aria-label', `${entry.name}: ${entry.formula} at`);
      chip.append(el('span', 'saved-name', entry.name), el('span', 'saved-formula', entry.formula));
      chip.addEventListener('click', () => opts.onRoll(entry.formula));
      onLongPress(chip, () => editor.open(entry));
      return chip;
    });
    row.replaceChildren(add, ...chips); // `+` first so it never scrolls out of reach
  };

  const editor = createEditor(opts.store, opts.currentFormula, render);
  add.addEventListener('click', () => editor.open(null));
  render();
  return { render };
}
