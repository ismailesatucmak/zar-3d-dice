import { describe, expect, test } from 'vitest';
import { evaluate } from '../../src/notation/evaluate';
import { parse } from '../../src/notation/parser';
import { formatBreakdown } from '../../src/ui/resultPanel';

function roll(formula: string, values: number[]) {
  const r = parse(formula);
  if (!r.ok) throw new Error(r.error.message);
  let i = 0;
  return evaluate(r.expr, () => values[i++], formula);
}

describe('formatBreakdown', () => {
  test('breakdown marks dropped and nat20', () => {
    const parts = formatBreakdown(roll('2d20kh1', [20, 3]));
    expect(parts).toContainEqual({ text: '20', style: 'nat20' });
    expect(parts).toContainEqual({ text: '3', style: 'dropped' });
    expect(parts[0]).toEqual({ text: '2d20kh1', style: 'label' });
  });

  test('breakdown shows modifier sign', () => {
    const parts = formatBreakdown(roll('1d20-1', [12]));
    expect(parts.map((p) => p.text)).toEqual(['1d20', '12', '−', '1']);
    expect(parts[2].style).toBe('op');
  });

  test('marks nat1, rerolled, exploded and min', () => {
    expect(formatBreakdown(roll('1d20', [1]))).toContainEqual({ text: '1', style: 'nat1' });
    expect(formatBreakdown(roll('1d6ro1', [1, 4]))).toContainEqual({ text: '1', style: 'rerolled' });
    expect(formatBreakdown(roll('1d6!', [6, 2]))).toContainEqual({ text: '6', style: 'exploded' });
    expect(formatBreakdown(roll('1d8min3', [1]))).toContainEqual({ text: '1→3', style: 'normal' });
  });

  test('negative dice group and percent label', () => {
    const parts = formatBreakdown(roll('d%-1d4', [55, 2]));
    expect(parts.map((p) => p.text)).toEqual(['1d100', '55', '−', '1d4', '2']);
  });
});
