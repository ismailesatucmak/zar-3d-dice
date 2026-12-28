export type Sides = 4 | 6 | 8 | 10 | 12 | 20 | 100;
export const SUPPORTED_SIDES: readonly Sides[] = [4, 6, 8, 10, 12, 20, 100];

export type Cond = { op: '=' | '<' | '>'; value: number };

export type Modifier =
  | { type: 'keep' | 'drop'; which: 'high' | 'low'; n: number }
  | { type: 'reroll'; once: boolean; cond: Cond }
  | { type: 'explode'; cond: Cond }
  | { type: 'min'; value: number };

export type DiceTerm = { kind: 'dice'; sign: 1 | -1; count: number; sides: Sides; mods: Modifier[] };
export type ConstTerm = { kind: 'const'; sign: 1 | -1; value: number };
export type Term = DiceTerm | ConstTerm;

export type Expr = { terms: Term[] };

export type ParseError = { message: string; start: number; end: number };
export type ParseResult = { ok: true; expr: Expr } | { ok: false; error: ParseError };

export function matches(cond: Cond, value: number): boolean {
  switch (cond.op) {
    case '=':
      return value === cond.value;
    case '<':
      return value <= cond.value;
    case '>':
      return value >= cond.value;
  }
}
