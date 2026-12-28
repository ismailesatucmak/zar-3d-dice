import type { ParseError } from '../notation/ast';

export type FormulaBar = {
  value(): string;
  set(formula: string): void;
  showError(formula: string, error: ParseError): void;
  clearError(): void;
  focus(): void;
};

/**
 * Formula input + AT + Temizle, with an inline error that marks the bad part.
 * In the box: ↑/↓ walk `historyFormulas()` (newest first), Escape clears.
 */
export function createFormulaBar(
  root: HTMLElement,
  onRoll: (formula: string) => void,
  historyFormulas: () => string[] = () => [],
): FormulaBar {
  root.classList.add('formula-bar');
  const form = document.createElement('form');
  form.className = 'formula-row';
  form.noValidate = true;

  const input = document.createElement('input');
  input.type = 'text';
  input.inputMode = 'text';
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.placeholder = 'örn. 2d20kh1+5';
  input.setAttribute('aria-label', 'Zar formülü');
  input.dataset.testid = 'formula';

  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'btn-ghost';
  clear.textContent = 'Temizle';
  clear.dataset.testid = 'clear';

  const roll = document.createElement('button');
  roll.type = 'submit';
  roll.className = 'btn-roll';
  roll.textContent = 'AT';
  roll.dataset.testid = 'roll';

  const error = document.createElement('p');
  error.className = 'formula-error';
  error.dataset.testid = 'error';
  error.setAttribute('role', 'alert');
  error.hidden = true;

  form.append(input, clear, roll);
  root.append(form, error);

  const bar: FormulaBar = {
    value: () => input.value,
    set(formula) {
      input.value = formula;
      bar.clearError();
    },
    showError(formula, e) {
      const before = formula.slice(0, e.start);
      const bad = formula.slice(e.start, Math.max(e.end, e.start + 1));
      const after = formula.slice(Math.max(e.end, e.start + 1));
      const msg = document.createElement('span');
      msg.className = 'formula-error-msg';
      msg.textContent = e.message;
      const echo = document.createElement('code');
      const mark = document.createElement('mark');
      mark.textContent = bad || ' ';
      echo.append(before, mark, after);
      error.replaceChildren(msg, echo);
      error.hidden = false;
      input.setAttribute('aria-invalid', 'true');
    },
    focus() {
      input.focus();
    },
    clearError() {
      error.hidden = true;
      error.replaceChildren();
      input.removeAttribute('aria-invalid');
    },
  };

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    onRoll(input.value);
  });
  // -1 = the user's own text; 0.. = position in history (newest first).
  let browsing = -1;
  let draft = '';
  input.addEventListener('input', () => {
    browsing = -1;
    bar.clearError();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      bar.set('');
      browsing = -1;
      return;
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const past = historyFormulas();
    if (browsing === -1) draft = input.value;
    const next = Math.max(-1, Math.min(past.length - 1, browsing + (e.key === 'ArrowUp' ? 1 : -1)));
    if (next === browsing) return;
    e.preventDefault();
    browsing = next;
    bar.set(next === -1 ? draft : past[next]);
  });
  form.addEventListener('submit', () => (browsing = -1));
  clear.addEventListener('click', () => {
    bar.set('');
    input.focus();
  });
  return bar;
}
