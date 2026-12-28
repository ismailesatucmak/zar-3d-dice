import type { Cond, DiceTerm, Expr, Modifier } from './ast';

function condToString(c: Cond): string {
  return c.op === '=' ? String(c.value) : `${c.op}${c.value}`;
}

function modToString(m: Modifier, sides: number): string {
  switch (m.type) {
    case 'keep':
      return `k${m.which[0]}${m.n}`;
    case 'drop':
      return `d${m.which[0]}${m.n}`;
    case 'reroll':
      return `${m.once ? 'ro' : 'r'}${condToString(m.cond)}`;
    case 'explode':
      return m.cond.op === '=' && m.cond.value === sides ? '!' : `!${condToString(m.cond)}`;
    case 'min':
      return `min${m.value}`;
  }
}

/** Canonical notation for a dice group, without its sign (e.g. `2d20kh1`). */
export function diceTermToString(t: DiceTerm): string {
  return `${t.count}d${t.sides}${t.mods.map((m) => modToString(m, t.sides)).join('')}`;
}

/** Canonical notation for a whole expression; parsing it gives back an equivalent expression. */
export function exprToString(expr: Expr): string {
  return expr.terms
    .map((t, i) => {
      const body = t.kind === 'dice' ? diceTermToString(t) : String(t.value);
      if (t.sign === -1) return `-${body}`;
      return i === 0 ? body : `+${body}`;
    })
    .join('');
}
