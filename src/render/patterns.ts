import type { DicePattern } from '../themes/types';

/** One pen stroke on the texture atlas; a single point is drawn as a dot of diameter `width`. */
export type Stroke = { points: [number, number][]; width: number; alpha: number };

/** Small seeded PRNG (mulberry32) — patterns must look the same on every load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, size: number) => Math.max(0, Math.min(size, v));

function marbleVeins(size: number, rand: () => number): Stroke[] {
  const count = 6 + Math.floor(rand() * 5);
  return Array.from({ length: count }, () => {
    let x = rand() * size;
    let y = rand() * size;
    let angle = rand() * Math.PI * 2;
    const steps = 60 + Math.floor(rand() * 60);
    const step = size / 60;
    const points: [number, number][] = [[x, y]];
    for (let i = 0; i < steps; i++) {
      angle += (rand() - 0.5) * 0.7;
      x = clamp(x + Math.cos(angle) * step, size);
      y = clamp(y + Math.sin(angle) * step, size);
      points.push([x, y]);
    }
    return { points, width: size * (0.006 + rand() * 0.012), alpha: 0.4 + rand() * 0.45 };
  });
}

function speckles(size: number, rand: () => number): Stroke[] {
  const count = 300 + Math.floor(rand() * 201);
  return Array.from({ length: count }, () => ({
    points: [[rand() * size, rand() * size]],
    width: size * (0.005 + rand() * 0.009),
    alpha: 0.45 + rand() * 0.5,
  }));
}

export function patternStrokes(pattern: DicePattern, size: number, seed: number): Stroke[] {
  const rand = mulberry32(seed);
  if (pattern === 'marble') return marbleVeins(size, rand);
  if (pattern === 'speckle') return speckles(size, rand);
  return [];
}

export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    ctx.globalAlpha = s.alpha;
    if (s.points.length === 1) {
      const [x, y] = s.points[0];
      ctx.beginPath();
      ctx.arc(x, y, s.width / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.moveTo(...s.points[0]);
    for (const p of s.points.slice(1)) ctx.lineTo(...p);
    ctx.stroke();
  }
  ctx.restore();
}
