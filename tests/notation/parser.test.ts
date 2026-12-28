import { describe, expect, test } from 'vitest';
import { parse } from '../../src/notation/parser';
import type { Expr, ParseResult } from '../../src/notation/ast';

function ok(r: ParseResult): Expr {
  if (!r.ok) throw new Error(`expected ok, got: ${r.error.message}`);
  return r.expr;
}

function err(r: ParseResult) {
  if (r.ok) throw new Error('expected error');
  return r.error;
}

describe('parse', () => {
  test('parses basic', () => {
    expect(ok(parse('3d6+3')).terms).toEqual([
      { kind: 'dice', sign: 1, count: 3, sides: 6, mods: [] },
      { kind: 'const', sign: 1, value: 3 },
    ]);
  });

  test('parses negative modifier', () => {
    expect(ok(parse('1d20-1')).terms[1]).toEqual({ kind: 'const', sign: -1, value: 1 });
  });

  test('parses mixed', () => {
    const terms = ok(parse('2d8+1d6+3')).terms;
    expect(terms).toHaveLength(3);
    expect(terms[0]).toMatchObject({ count: 2, sides: 8 });
    expect(terms[1]).toMatchObject({ count: 1, sides: 6 });
  });

  test('implicit count', () => {
    expect(ok(parse('d20')).terms[0]).toMatchObject({ kind: 'dice', count: 1, sides: 20 });
  });

  test('loose spacing and case', () => {
    expect(ok(parse('  3D6 + 3 '))).toEqual(ok(parse('3d6+3')));
  });

  test('percent', () => {
    expect(ok(parse('d%')).terms[0]).toMatchObject({ sides: 100, count: 1 });
    expect(ok(parse('1d100')).terms[0]).toMatchObject({ sides: 100 });
  });

  test('keep high default n', () => {
    expect(ok(parse('2d20kh')).terms[0]).toMatchObject({ mods: [{ type: 'keep', which: 'high', n: 1 }] });
  });

  test('chained mods in order', () => {
    expect(ok(parse('4d6r1kh3')).terms[0]).toMatchObject({
      mods: [
        { type: 'reroll', once: false, cond: { op: '=', value: 1 } },
        { type: 'keep', which: 'high', n: 3 },
      ],
    });
  });

  test('ro with comparison', () => {
    expect(ok(parse('2d6ro<2')).terms[0]).toMatchObject({
      mods: [{ type: 'reroll', once: true, cond: { op: '<', value: 2 } }],
    });
  });

  test('explode default', () => {
    expect(ok(parse('1d6!')).terms[0]).toMatchObject({
      mods: [{ type: 'explode', cond: { op: '=', value: 6 } }],
    });
  });

  test('min', () => {
    expect(ok(parse('1d8min2')).terms[0]).toMatchObject({ mods: [{ type: 'min', value: 2 }] });
  });

  test('drop low', () => {
    expect(ok(parse('4d6dl1')).terms[0]).toMatchObject({ mods: [{ type: 'drop', which: 'low', n: 1 }] });
  });

  test('leading negative term', () => {
    expect(ok(parse('-1d4+2')).terms[0]).toMatchObject({ kind: 'dice', sign: -1 });
  });

  test('rejects bad sides', () => {
    const e = err(parse('1d7'));
    expect(e.start).toBe(0);
    expect(e.end).toBe(3);
  });

  test('rejects garbage with position', () => {
    const e = err(parse('2d6+abc'));
    expect(e.start).toBe(4);
    expect(e.end).toBe(7);
  });

  test('rejects too many dice', () => {
    expect(err(parse('1000d6')).message).toMatch(/zar/i);
    expect(parse('100d6+100d6').ok).toBe(true);
    expect(parse('100d6+100d6+1d6').ok).toBe(false);
  });

  test('rejects huge constant', () => {
    expect(parse('1d20+99999999').ok).toBe(false);
  });

  test('rejects infinite reroll', () => {
    expect(parse('1d6r<7').ok).toBe(false);
    expect(parse('1d6!>1').ok).toBe(false);
  });

  test('rejects keep more than count', () => {
    expect(parse('2d20kh3').ok).toBe(false);
  });

  test('rejects empty', () => {
    expect(parse('').ok).toBe(false);
    expect(parse('   ').ok).toBe(false);
  });

  test('rejects repeated reroll, explode or min', () => {
    expect(parse('4d6r1r2').ok).toBe(false);
    expect(parse('1d6!!').ok).toBe(false);
    expect(parse('1d8min2min3').ok).toBe(false);
    expect(parse('4d6r1ro2').ok).toBe(false);
  });

  test('rejects dangling operator', () => {
    expect(parse('1d20+').ok).toBe(false);
  });
});
