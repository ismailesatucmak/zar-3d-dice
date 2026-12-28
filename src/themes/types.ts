export type DicePattern = 'none' | 'marble' | 'speckle';

/** Look of a dice set. Pure data: adding a theme needs no code change. */
export type DiceTheme = {
  id: string;
  name: string;
  body: string;
  ink: string;
  font: string;
  pattern: DicePattern;
  patternColor: string;
  roughness: number;
  metalness: number;
  /** 1 = opaque; below 1 the die is see-through. */
  opacity: number;
  clearcoat: number;
};

/** Table surface. Texture paths are relative to the site root. */
export type Surface = {
  id: string;
  name: string;
  /** Plain colour shown at once, and kept if the texture never loads. */
  color: string;
  /** Multiplier for the colour map once it has loaded. */
  tint: string;
  map: string | null;
  normalMap: string | null;
  /** World units covered by one texture repeat. */
  tileSize: number;
};

function channel(hex: string, i: number): number {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
}

/** WCAG contrast ratio between two `#rrggbb` colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
