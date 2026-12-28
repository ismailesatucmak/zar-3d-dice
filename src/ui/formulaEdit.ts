import { MAX_DICE_PER_GROUP } from '../notation/parser';

/**
 * Dice-button behaviour: bump the last group if it is a plain `NdX` of the same die,
 * otherwise append `+1dX`.
 */
export function addDie(formula: string, sides: number): string {
  const f = formula.trim();
  if (f === '') return `1d${sides}`;
  const m = /(^|[+-])\s*(\d*)d(\d+|%)$/i.exec(f);
  if (m) {
    const groupSides = m[3] === '%' ? 100 : Number(m[3]);
    const count = m[2] === '' ? 1 : Number(m[2]);
    if (groupSides === sides && count < MAX_DICE_PER_GROUP) {
      return `${f.slice(0, m.index + m[1].length)}${count + 1}d${sides}`;
    }
  }
  return `${f}+1d${sides}`;
}
