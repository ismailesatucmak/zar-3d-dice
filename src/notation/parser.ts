import {
  SUPPORTED_SIDES,
  matches,
  type Cond,
  type DiceTerm,
  type Modifier,
  type ParseError,
  type ParseResult,
  type Sides,
  type Term,
} from './ast';

export const MAX_DICE_PER_GROUP = 100;
export const MAX_TOTAL_DICE = 200;
export const MAX_CONST = 10_000;

class NotationError extends Error {
  constructor(
    message: string,
    readonly start: number,
    readonly end: number,
  ) {
    super(message);
  }
}

/** Character scanner over the original string; keeps indices aligned with user input. */
class Scanner {
  pos = 0;
  constructor(readonly src: string) {}

  skipSpaces(): void {
    while (this.pos < this.src.length && /\s/.test(this.src[this.pos])) this.pos++;
  }

  atEnd(): boolean {
    return this.pos >= this.src.length;
  }

  peek(offset = 0): string {
    return (this.src[this.pos + offset] ?? '').toLowerCase();
  }

  /** Consumes `word` (case-insensitive) if it is next. */
  accept(word: string): boolean {
    if (this.src.slice(this.pos, this.pos + word.length).toLowerCase() !== word) return false;
    this.pos += word.length;
    return true;
  }

  readNumber(): number | null {
    const start = this.pos;
    while (/[0-9]/.test(this.src[this.pos] ?? '')) this.pos++;
    if (this.pos === start) return null;
    return Number(this.src.slice(start, this.pos));
  }

  /** End of the current unknown "word" — used to underline garbage. */
  wordEnd(from: number): number {
    let end = from;
    while (end < this.src.length && !/[\s+-]/.test(this.src[end])) end++;
    return Math.max(end, from + 1);
  }
}

export function parse(formula: string): ParseResult {
  try {
    const terms = parseExpr(new Scanner(formula));
    return { ok: true, expr: { terms } };
  } catch (e) {
    if (e instanceof NotationError) {
      const error: ParseError = { message: e.message, start: e.start, end: e.end };
      return { ok: false, error };
    }
    throw e;
  }
}

function parseExpr(s: Scanner): Term[] {
  s.skipSpaces();
  if (s.atEnd()) throw new NotationError('Bir formül yaz, örneğin 1d20+5', 0, 0);

  const terms: Term[] = [];
  let sign: 1 | -1 = 1;
  if (s.accept('-')) sign = -1;
  else s.accept('+');

  for (;;) {
    s.skipSpaces();
    terms.push(parseTerm(s, sign));
    s.skipSpaces();
    if (s.atEnd()) break;
    const opPos = s.pos;
    if (s.accept('+')) sign = 1;
    else if (s.accept('-')) sign = -1;
    else throw new NotationError('Burada + veya - bekleniyordu', opPos, s.wordEnd(opPos));
    s.skipSpaces();
    if (s.atEnd()) throw new NotationError('İşaretten sonra bir terim eksik', opPos, opPos + 1);
  }

  const totalDice = terms.reduce((n, t) => n + (t.kind === 'dice' ? t.count : 0), 0);
  if (totalDice > MAX_TOTAL_DICE) {
    throw new NotationError(`Bir atışta en fazla ${MAX_TOTAL_DICE} zar atılabilir`, 0, s.src.length);
  }
  return terms;
}

function parseTerm(s: Scanner, sign: 1 | -1): Term {
  const start = s.pos;
  const count = s.readNumber();

  if (s.peek() !== 'd') {
    if (count === null) throw new NotationError('Anlaşılmayan ifade', start, s.wordEnd(start));
    if (count > MAX_CONST) throw new NotationError(`Sabit sayı en fazla ${MAX_CONST} olabilir`, start, s.pos);
    return { kind: 'const', sign, value: count };
  }

  s.pos++; // 'd'
  let sides: number | null;
  if (s.accept('%')) sides = 100;
  else sides = s.readNumber();
  if (sides === null || !SUPPORTED_SIDES.includes(sides as Sides)) {
    throw new NotationError('Desteklenen zarlar: d4, d6, d8, d10, d12, d20, d100', start, s.wordEnd(start));
  }
  const n = count ?? 1;
  if (n < 1 || n > MAX_DICE_PER_GROUP) {
    throw new NotationError(`Bir grupta 1 ile ${MAX_DICE_PER_GROUP} arası zar olabilir`, start, s.pos);
  }

  const term: DiceTerm = { kind: 'dice', sign, count: n, sides: sides as Sides, mods: [] };
  while (!s.atEnd() && !/[\s+-]/.test(s.src[s.pos])) {
    const modStart = s.pos;
    const mod = parseModifier(s, term.sides);
    validateModifier(mod, term, modStart, s.pos);
    term.mods.push(mod);
  }
  return term;
}

function parseModifier(s: Scanner, sides: Sides): Modifier {
  const start = s.pos;
  if (s.accept('min')) {
    const value = s.readNumber();
    if (value === null) throw new NotationError('min sonrası bir sayı gerekli', start, s.pos);
    return { type: 'min', value };
  }
  for (const [word, type, which] of [
    ['kh', 'keep', 'high'],
    ['kl', 'keep', 'low'],
    ['dh', 'drop', 'high'],
    ['dl', 'drop', 'low'],
  ] as const) {
    if (s.accept(word)) return { type, which, n: s.readNumber() ?? 1 };
  }
  if (s.accept('ro')) return { type: 'reroll', once: true, cond: parseCond(s, start, null) };
  if (s.accept('r')) return { type: 'reroll', once: false, cond: parseCond(s, start, null) };
  if (s.accept('!')) return { type: 'explode', cond: parseCond(s, start, { op: '=', value: sides }) };
  throw new NotationError('Anlaşılmayan zar değiştiricisi', start, s.wordEnd(start));
}

function parseCond(s: Scanner, start: number, fallback: Cond | null): Cond {
  let op: Cond['op'] = '=';
  const ch = s.peek();
  if (ch === '<' || ch === '>' || ch === '=') {
    op = ch;
    s.pos++;
  }
  const value = s.readNumber();
  if (value === null) {
    if (fallback && op === '=' && s.src[s.pos - 1] !== '=') return fallback;
    throw new NotationError('Koşul için bir sayı gerekli', start, s.pos);
  }
  return { op, value };
}

function validateModifier(mod: Modifier, term: DiceTerm, start: number, end: number): void {
  const fail = (message: string): never => {
    throw new NotationError(message, start, end);
  };
  switch (mod.type) {
    case 'keep':
    case 'drop':
      if (term.mods.some((m) => m.type === 'keep' || m.type === 'drop')) fail('Bir grupta tek tut/at kuralı olabilir');
      if (mod.n < 1 || mod.n > term.count) fail(`Bu grupta 1 ile ${term.count} arası zar seçilebilir`);
      if (mod.type === 'drop' && mod.n === term.count) fail('Bütün zarlar atılamaz');
      return;
    case 'reroll':
    case 'explode': {
      if (term.mods.some((m) => m.type === mod.type)) {
        fail(mod.type === 'reroll' ? 'Bir grupta tek yeniden atma kuralı olabilir' : 'Bir grupta tek patlama kuralı olabilir');
      }
      const all = Array.from({ length: term.sides }, (_, i) => i + 1).every((v) => matches(mod.cond, v));
      if (all) fail('Bu koşul her yüzü yeniden attırır');
      return;
    }
    case 'min':
      if (term.mods.some((m) => m.type === 'min')) fail('Bir grupta tek min kuralı olabilir');
      if (mod.value < 1 || mod.value > term.sides) fail(`min değeri 1 ile ${term.sides} arası olmalı`);
      return;
  }
}
