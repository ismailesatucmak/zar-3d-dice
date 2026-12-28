import { describe, expect, test } from 'vitest';
import { evaluate } from '../../src/notation/evaluate';
import { parse } from '../../src/notation/parser';
import type { RandomSource } from '../../src/rng/secureRandom';

function seq(values: number[], fallback?: number): RandomSource {
  let i = 0;
  return () => {
    if (i < values.length) return values[i++];
    if (fallback !== undefined) return fallback;
    throw new Error('rng exhausted');
  };
}

function roll(formula: string, rng: RandomSource) {
  const r = parse(formula);
  if (!r.ok) throw new Error(r.error.message);
  return evaluate(r.expr, rng, formula);
}

describe('evaluate', () => {
  test('sums with modifier', () => {
    const r = roll('3d6+3', seq([2, 4, 6]));
    expect(r.total).toBe(15);
    expect(r.consts).toBe(3);
    expect(r.formula).toBe('3d6+3');
  });

  test('advantage keeps highest', () => {
    const r = roll('2d20kh1', seq([7, 15]));
    expect(r.total).toBe(15);
    expect(r.groups[0].dice.map((d) => [d.value, d.status])).toEqual([
      [7, 'dropped'],
      [15, 'kept'],
    ]);
  });

  test('reroll once marks old die', () => {
    const r = roll('2d6ro<2', seq([1, 5, 1]));
    expect(r.groups[0].dice.map((d) => [d.value, d.status, d.wave])).toEqual([
      [1, 'rerolled', 0],
      [5, 'kept', 0],
      [1, 'kept', 1],
    ]);
    expect(r.total).toBe(6);
  });

  test('reroll unlimited', () => {
    const r = roll('1d6r1', seq([1, 1, 4]));
    expect(r.total).toBe(4);
    const last = r.groups[0].dice.at(-1)!;
    expect(last.wave).toBe(2);
    expect(last.status).toBe('kept');
  });

  test('explode adds dice', () => {
    const r = roll('1d6!', seq([6, 6, 2]));
    expect(r.total).toBe(14);
    expect(r.groups[0].dice.map((d) => [d.wave, d.exploded])).toEqual([
      [0, true],
      [1, true],
      [2, false],
    ]);
  });

  test('explode chain capped at 100 extra', () => {
    const r = roll('1d6!', seq([], 6));
    expect(r.groups[0].dice).toHaveLength(101);
    expect(r.total).toBe(606);
  });

  test('reroll cap 100', () => {
    const r = roll('1d20r<19', seq([], 1));
    expect(r.groups[0].dice).toHaveLength(101);
    expect(r.total).toBe(1);
  });

  test('order: reroll before keep', () => {
    const r = roll('4d6r1kh3', seq([1, 3, 4, 5, 6]));
    expect(r.total).toBe(15);
    const statuses = r.groups[0].dice.map((d) => [d.value, d.status]);
    expect(statuses).toEqual([
      [1, 'rerolled'],
      [3, 'dropped'],
      [4, 'kept'],
      [5, 'kept'],
      [6, 'kept'],
    ]);
  });

  test('min applies after keep', () => {
    const d = roll('1d8min2', seq([1])).groups[0].dice[0];
    expect(d).toMatchObject({ value: 2, rawValue: 1, minApplied: true });
  });

  test('negative dice term', () => {
    const r = roll('1d20-1d4', seq([10, 3]));
    expect(r.total).toBe(7);
    expect(r.groups[1].subtotal).toBe(-3);
  });

  test('d100', () => {
    expect(roll('1d100', seq([100])).total).toBe(100);
  });

  test('negative constant', () => {
    expect(roll('1d20-1', seq([1])).total).toBe(0);
  });

  test('ids are unique across groups', () => {
    const r = roll('2d6+2d8', seq([1, 2, 3, 4]));
    const ids = r.groups.flatMap((g) => g.dice.map((d) => d.id));
    expect(new Set(ids).size).toBe(4);
  });
});
