import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import type { DieKind, DieModel } from '../dice/models';
import type { DiceTheme } from '../themes/types';
import { ATLAS_SIZE, faceLayouts, type FaceLayout } from './dieMesh';
import { drawStrokes, patternStrokes } from './patterns';

/** Label height relative to the face cell. */
const FONT_SCALE: Record<DieKind, number> = {
  d4: 0.2,
  d6: 0.42,
  d8: 0.3,
  d10: 0.3,
  d10tens: 0.24,
  d12: 0.28,
  d20: 0.24,
};

const AMBIGUOUS = new Set(['6', '9']);

function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillText(text, 0, 0);
  if (AMBIGUOUS.has(text)) {
    const w = ctx.measureText(text).width;
    ctx.fillRect(-w / 2, size * 0.42, w, Math.max(2, size * 0.07));
  }
  ctx.restore();
}

function drawFace(ctx: CanvasRenderingContext2D, model: DieModel, i: number, layout: FaceLayout, style: DiceTheme): void {
  const size = layout.cellSize * FONT_SCALE[model.kind];
  ctx.font = `bold ${size}px ${style.font}`;
  if (model.kind !== 'd4') {
    drawLabel(ctx, model.faceInfo[i].label, layout.cx, layout.cy, size, 0);
    return;
  }
  // d4: every corner carries its vertex number, pointing at the corner.
  model.faces[i].forEach((vi, k) => {
    const [px, py] = layout.points[k];
    const x = layout.cx + (px - layout.cx) * 0.55;
    const y = layout.cy + (py - layout.cy) * 0.55;
    const angle = Math.atan2(py - layout.cy, px - layout.cx) + Math.PI / 2;
    drawLabel(ctx, String(model.vertexValues![vi]), x, y, size, angle);
  });
}

const textureCache = new Map<string, Texture>();

/** Frees atlases of every other theme; call once nothing on screen uses them any more. */
export function releaseDieTexturesExcept(themeId: string): void {
  for (const [key, texture] of textureCache) {
    if (key.endsWith(`|${themeId}`)) continue;
    texture.dispose();
    textureCache.delete(key);
  }
}

/** Stable per-kind seed so each die type gets its own (but repeatable) pattern. */
function patternSeed(theme: DiceTheme, kind: DieKind): number {
  let h = 2166136261;
  for (const ch of `${theme.id}|${kind}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function getDieTexture(model: DieModel, style: DiceTheme): Texture {
  const key = `${model.kind}|${style.id}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D desteklenmiyor');
  ctx.fillStyle = style.body;
  ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  drawStrokes(ctx, patternStrokes(style.pattern, ATLAS_SIZE, patternSeed(style, model.kind)), style.patternColor);
  ctx.fillStyle = style.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  faceLayouts(model).forEach((layout, i) => drawFace(ctx, model, i, layout, style));

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  textureCache.set(key, texture);
  return texture;
}
