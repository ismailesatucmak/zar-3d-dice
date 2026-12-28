import type { DiceTerm, Expr, ParseError, Term } from './ast';
import { exprToString } from './format';
import { parse } from './parser';

export type RollMods = { advantage: 'adv' | 'dis' | null; crit: boolean };

export type ModsResult = { ok: true; expr: Expr } | { ok: false; message: string };
export type PreparedFormula = { ok: true; formula: string } | { ok: false; error: ParseError };

const ADV_MISSING = { adv: 'Avantaj için formülde 1d20 olmalı', dis: 'Dezavantaj için formülde 1d20 olmalı' };
const CRIT_MISSING = 'Kritik için hasar zarı yok';

/** A single positive d20 without keep/drop: the roll advantage applies to. */
function isAttackDie(t: Term): t is DiceTerm {
  return (
    t.kind === 'dice' &&
    t.sign === 1 &&
    t.count === 1 &&
    t.sides === 20 &&
    !t.mods.some((m) => m.type === 'keep' || m.type === 'drop')
  );
}

const isDamageDie = (t: Term): t is DiceTerm => t.kind === 'dice' && t.sides !== 20;

/** 5e shortcuts on the parsed expression (spec §6). Pure: returns a new expression. */
export function applyMods(expr: Expr, mods: RollMods): ModsResult {
  let terms: Term[] = expr.terms.map((t) => (t.kind === 'dice' ? { ...t, mods: [...t.mods] } : { ...t }));

  if (mods.advantage) {
    const which = mods.advantage === 'adv' ? 'high' : 'low';
    if (!terms.some(isAttackDie)) return { ok: false, message: ADV_MISSING[mods.advantage] };
    terms = terms.map((t) =>
      isAttackDie(t) ? { ...t, count: 2, mods: [...t.mods, { type: 'keep', which, n: 1 }] } : t,
    );
  }

  if (mods.crit) {
    if (!terms.some(isDamageDie)) return { ok: false, message: CRIT_MISSING };
    terms = terms.map((t) => (isDamageDie(t) ? { ...t, count: t.count * 2 } : t));
  }

  return { ok: true, expr: { terms } };
}

/**
 * Formula to actually roll. Without mods the user's text is kept as typed; with mods the
 * transformed expression is written out and parsed again so the usual limits apply.
 */
export function prepareFormula(formula: string, mods: RollMods): PreparedFormula {
  const parsed = parse(formula);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (!mods.advantage && !mods.crit) return { ok: true, formula };

  const applied = applyMods(parsed.expr, mods);
  if (!applied.ok) return { ok: false, error: { message: applied.message, start: 0, end: formula.length } };

  const out = exprToString(applied.expr);
  const check = parse(out);
  if (!check.ok) return { ok: false, error: { message: check.error.message, start: 0, end: formula.length } };
  return { ok: true, formula: out };
}
