import { describe, expect, test } from 'vitest';
import type { Expr } from '../../src/notation/ast';
import { exprToString } from '../../src/notation/format';
import { parse } from '../../src/notation/parser';
import { applyMods, prepareFormula, type RollMods } from '../../src/notation/transform';

const NONE: RollMods = { advantage: null, crit: false };
const ADV: RollMods = { advantage: 'adv', crit: false };
const DIS: RollMods = { advantage: 'dis', crit: false };
const CRIT: RollMods = { advantage: null, crit: true };

function expr(formula: string): Expr {
  const r = parse(formula);
  if (!r.ok) throw new Error(r.error.message);
  return r.expr;
}

function prepared(formula: string, mods: RollMods): string {
  const r = prepareFormula(formula, mods);
  if (!r.ok) throw new Error(r.error.message);
  return r.formula;
}

function errorOf(formula: string, mods: RollMods): string {
  const r = prepareFormula(formula, mods);
  if (r.ok) throw new Error(`expected an error, got ${r.formula}`);
  return r.error.message;
}

describe('exprToString', () => {
  test.each(['3d6+3', '2d20kh1+5', '4d6r1kh3-1d4', '-1d20+2', '1d6!+1d8ro<2', '1d8min2-3'])('round-trips %s', (f) => {
    expect(exprToString(expr(f))).toBe(f);
  });

  test('normalises d% and implicit counts', () => {
    expect(exprToString(expr('d%+d6'))).toBe('1d100+1d6');
  });
});

describe('advantage and disadvantage', () => {
  test('advantage turns 1d20+5 into 2d20kh1+5', () => {
    expect(prepared('1d20+5', ADV)).toBe('2d20kh1+5');
  });

  test('disadvantage turns it into 2d20kl1', () => {
    expect(prepared('1d20+5', DIS)).toBe('2d20kl1+5');
  });

  test('keeps other modifiers on the d20 group', () => {
    expect(prepared('1d20r1+2', ADV)).toBe('2d20r1kh1+2');
  });

  test('leaves a group that already keeps or drops alone, and then has nothing to apply to', () => {
    expect(errorOf('2d20kh1+5', ADV)).toBe('Avantaj için formülde 1d20 olmalı');
  });

  test('applies to every positive 1d20 group', () => {
    expect(prepared('1d20+1d20+1', ADV)).toBe('2d20kh1+2d20kh1+1');
  });

  test('ignores a subtracted d20 group', () => {
    expect(prepared('1d20-1d20', ADV)).toBe('2d20kh1-1d20');
  });

  test('fails without a single-d20 group', () => {
    expect(errorOf('2d6+3', ADV)).toBe('Avantaj için formülde 1d20 olmalı');
    expect(errorOf('2d6+3', DIS)).toBe('Dezavantaj için formülde 1d20 olmalı');
  });
});

describe('crit', () => {
  test('doubles non-d20 dice groups', () => {
    expect(prepared('1d8+2d6+3', CRIT)).toBe('2d8+4d6+3');
  });

  test('leaves d20 groups and constants', () => {
    expect(prepared('1d20+1d8+5', CRIT)).toBe('1d20+2d8+5');
  });

  test('keeps the keep/drop count', () => {
    expect(prepared('4d6kh3', CRIT)).toBe('8d6kh3');
  });

  test('doubles subtracted groups too', () => {
    expect(prepared('2d6-1d4', CRIT)).toBe('4d6-2d4');
  });

  test('fails without damage dice', () => {
    expect(errorOf('1d20+5', CRIT)).toBe('Kritik için hasar zarı yok');
  });

  test('over the per-group cap returns the parser limit error', () => {
    expect(errorOf('60d6', CRIT)).toMatch(/1 ile 100 arası/);
  });
});

describe('combined and plain', () => {
  test('advantage and crit together', () => {
    expect(prepared('1d20+1d8+3', { advantage: 'adv', crit: true })).toBe('2d20kh1+2d8+3');
  });

  test('no mods returns the formula unchanged, even if not canonical', () => {
    expect(prepared(' d20 + 5 ', NONE)).toBe(' d20 + 5 ');
  });

  test('a parse error is passed through with its position', () => {
    const r = prepareFormula('2d6+abc', ADV);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.start).toBe(4);
  });

  test('applyMods does not mutate its input', () => {
    const e = expr('1d20+1d8');
    const before = JSON.stringify(e);
    applyMods(e, { advantage: 'adv', crit: true });
    expect(JSON.stringify(e)).toBe(before);
  });
});
