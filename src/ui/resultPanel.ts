import type { DieRoll, RollResult } from '../notation/evaluate';
import { diceTermToString } from '../notation/format';

export type PartStyle = 'normal' | 'dropped' | 'rerolled' | 'nat20' | 'nat1' | 'exploded' | 'op' | 'label';
export type BreakdownPart = { text: string; style: PartStyle };

const MINUS = '−';

function dieStyle(d: DieRoll): PartStyle {
  if (d.status === 'rerolled') return 'rerolled';
  if (d.status === 'dropped') return 'dropped';
  if (d.sides === 20 && d.rawValue === 20) return 'nat20';
  if (d.sides === 20 && d.rawValue === 1) return 'nat1';
  if (d.exploded) return 'exploded';
  return 'normal';
}

function dieText(d: DieRoll): string {
  return d.minApplied ? `${d.rawValue}→${d.value}` : String(d.rawValue);
}

/** Flat list of styled tokens: `2d20kh1 20 3 + 5`. */
export function formatBreakdown(result: RollResult): BreakdownPart[] {
  const parts: BreakdownPart[] = [];
  const sign = (negative: boolean) => {
    if (parts.length > 0 || negative) parts.push({ text: negative ? MINUS : '+', style: 'op' });
  };
  for (const g of result.groups) {
    if (g.term.kind !== 'dice') continue;
    sign(g.term.sign < 0);
    parts.push({ text: diceTermToString(g.term), style: 'label' });
    for (const d of g.dice) parts.push({ text: dieText(d), style: dieStyle(d) });
  }
  if (result.consts !== 0) {
    sign(result.consts < 0);
    parts.push({ text: String(Math.abs(result.consts)), style: 'normal' });
  }
  return parts;
}

export type ResultPanel = {
  showRolling(formula: string): void;
  showResult(result: RollResult): void;
  clear(): void;
};

/** Renders the big total and the per-die breakdown. Uses textContent only (no HTML injection). */
export function createResultPanel(root: HTMLElement): ResultPanel {
  root.classList.add('result');
  root.setAttribute('aria-live', 'polite');
  const total = document.createElement('output');
  total.className = 'result-total';
  total.dataset.testid = 'total';
  const formula = document.createElement('div');
  formula.className = 'result-formula';
  const breakdown = document.createElement('div');
  breakdown.className = 'result-breakdown';
  breakdown.dataset.testid = 'breakdown';
  root.append(total, formula, breakdown);

  const reset = (state: string) => {
    root.dataset.state = state;
    root.classList.remove('is-crit', 'is-fumble');
  };

  return {
    showRolling(f) {
      reset('rolling');
      total.textContent = '…';
      formula.textContent = f;
      breakdown.replaceChildren();
    },
    showResult(result) {
      reset('done');
      total.textContent = String(result.total);
      formula.textContent = result.formula;
      const parts = formatBreakdown(result);
      breakdown.replaceChildren(
        ...parts.map((p) => {
          const span = document.createElement('span');
          span.className = `part part-${p.style}`;
          span.textContent = p.text;
          return span;
        }),
      );
      const kept = parts.filter((p) => p.style === 'nat20' || p.style === 'nat1');
      if (kept.some((p) => p.style === 'nat20')) root.classList.add('is-crit');
      else if (kept.some((p) => p.style === 'nat1')) root.classList.add('is-fumble');
    },
    clear() {
      reset('idle');
      total.textContent = '—';
      formula.textContent = 'Bir formül yaz ya da zar seç';
      breakdown.replaceChildren();
    },
  };
}
