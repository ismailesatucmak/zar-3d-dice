/** Returns an integer in 1..sides. */
export type RandomSource = (sides: number) => number;

type Fill = (buf: Uint32Array<ArrayBuffer>) => void;

const RANGE = 0x1_0000_0000; // 2^32

const defaultFill: Fill = (buf) => {
  crypto.getRandomValues(buf);
};

/**
 * Cryptographically secure, unbiased die roller.
 * Uses rejection sampling so that every face has exactly equal probability.
 */
export function createSecureRandom(fill: Fill = defaultFill): RandomSource {
  const buf = new Uint32Array(1);
  return (sides: number): number => {
    if (!Number.isInteger(sides) || sides < 1) {
      throw new RangeError(`Geçersiz yüz sayısı: ${sides}`);
    }
    const limit = RANGE - (RANGE % sides);
    for (;;) {
      fill(buf);
      const x = buf[0];
      if (x < limit) return (x % sides) + 1;
    }
  };
}
