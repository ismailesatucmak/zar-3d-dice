import { describe, expect, test } from 'vitest';
import { addDie } from '../../src/ui/formulaEdit';

describe('addDie', () => {
  test('starts a formula', () => expect(addDie('', 6)).toBe('1d6'));
  test('bumps the last group of the same die', () => expect(addDie('1d6', 6)).toBe('2d6'));
  test('appends a different die', () => expect(addDie('2d6', 20)).toBe('2d6+1d20'));
  test('does not touch a group behind a modifier', () => expect(addDie('1d20+5', 20)).toBe('1d20+5+1d20'));
  test('does not bump groups with dice modifiers', () => expect(addDie('2d20kh1', 20)).toBe('2d20kh1+1d20'));
  test('trims whitespace', () => expect(addDie(' 1d8 ', 8)).toBe('2d8'));
  test('caps the group at 100', () => expect(addDie('100d6', 6)).toBe('100d6+1d6'));
});
