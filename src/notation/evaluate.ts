import { matches, type DiceTerm, type Expr, type Modifier, type Sides, type Term } from './ast';
import type { RandomSource } from '../rng/secureRandom';

export const MAX_REROLLS_PER_GROUP = 100;
export const MAX_EXPLOSIONS_PER_GROUP = 100;

export type DieStatus = 'kept' | 'dropped' | 'rerolled';

export type DieRoll = {
  id: number;
  sides: Sides;
  /** Value after `min` is applied — what counts towards the total. */
  value: number;
  /** Face the die actually landed on. */
  rawValue: number;
  /** 0 = initial throw; rerolls and explosions land in later waves. */
  wave: number;
  status: DieStatus;
  exploded: boolean;
  minApplied: boolean;
};

export type GroupResult = { term: Term; dice: DieRoll[]; subtotal: number };
export type RollResult = { formula: string; total: number; groups: GroupResult[]; consts: number };

type Mod<T extends Modifier['type']> = Extract<Modifier, { type: T }>;

function findMod<T extends Modifier['type']>(term: DiceTerm, type: T): Mod<T> | undefined {
  return term.mods.find((m): m is Mod<T> => m.type === type);
}

/**
 * Evaluates a parsed expression. Order per group (Roll20):
 * reroll / explode → keep / drop → min.
 */
export function evaluate(expr: Expr, rng: RandomSource, formula: string): RollResult {
  let nextId = 0;
  const newDie = (sides: Sides, wave: number): DieRoll => {
    const rawValue = rng(sides);
    return { id: nextId++, sides, value: rawValue, rawValue, wave, status: 'kept', exploded: false, minApplied: false };
  };

  const groups: GroupResult[] = [];
  let consts = 0;
  for (const term of expr.terms) {
    if (term.kind === 'const') {
      consts += term.sign * term.value;
      continue;
    }
    const dice = rollGroup(term, newDie);
    const subtotal = term.sign * dice.filter((d) => d.status === 'kept').reduce((s, d) => s + d.value, 0);
    groups.push({ term, dice, subtotal });
  }

  const total = groups.reduce((s, g) => s + g.subtotal, consts);
  return { formula, total, groups, consts };
}

function rollGroup(term: DiceTerm, newDie: (sides: Sides, wave: number) => DieRoll): DieRoll[] {
  const reroll = findMod(term, 'reroll');
  const explode = findMod(term, 'explode');
  const dice: DieRoll[] = [];
  let rerolls = 0;
  let explosions = 0;

  // Queue of dice still to resolve; explosions append to it.
  const queue: DieRoll[] = Array.from({ length: term.count }, () => newDie(term.sides, 0));
  while (queue.length > 0) {
    let die = queue.shift()!;
    dice.push(die);
    if (reroll && matches(reroll.cond, die.rawValue)) {
      let done = false;
      while (!done && rerolls < MAX_REROLLS_PER_GROUP && matches(reroll.cond, die.rawValue)) {
        die.status = 'rerolled';
        die = newDie(term.sides, die.wave + 1);
        dice.push(die);
        rerolls++;
        done = reroll.once;
      }
    }
    if (explode && explosions < MAX_EXPLOSIONS_PER_GROUP && matches(explode.cond, die.rawValue)) {
      die.exploded = true;
      queue.unshift(newDie(term.sides, die.wave + 1));
      explosions++;
    }
  }

  // Present dice in throw order: wave by wave, then by roll order.
  dice.sort((a, b) => a.wave - b.wave || a.id - b.id);
  applyKeepDrop(term, dice);
  applyMin(term, dice);
  return dice;
}

function applyKeepDrop(term: DiceTerm, dice: DieRoll[]): void {
  const rule = term.mods.find((m) => m.type === 'keep' || m.type === 'drop');
  if (!rule || (rule.type !== 'keep' && rule.type !== 'drop')) return;
  const active = dice.filter((d) => d.status !== 'rerolled');
  // Stable sort: ties keep earlier dice first.
  const sorted = [...active].sort((a, b) => (rule.which === 'high' ? b.rawValue - a.rawValue : a.rawValue - b.rawValue));
  const selected = new Set(sorted.slice(0, Math.min(rule.n, sorted.length)));
  for (const d of active) {
    const isSelected = selected.has(d);
    d.status = (rule.type === 'keep') === isSelected ? 'kept' : 'dropped';
  }
}

function applyMin(term: DiceTerm, dice: DieRoll[]): void {
  const min = findMod(term, 'min');
  if (!min) return;
  for (const d of dice) {
    if (d.status === 'kept' && d.rawValue < min.value) {
      d.value = min.value;
      d.minApplied = true;
    }
  }
}
