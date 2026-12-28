import { BoxGeometry, Mesh, MeshStandardMaterial } from 'three';
import { describe, expect, test } from 'vitest';
import { fadeMesh, fadedOpacity } from '../../src/render/playback';
import { DICE_THEMES } from '../../src/themes/diceThemes';

describe('fadeMesh', () => {
  test('an already-drawn opaque die gets its shader rebuilt so the fade shows', () => {
    const mat = new MeshStandardMaterial();
    const mesh = new Mesh(new BoxGeometry(), mat);
    const before = mat.version;
    fadeMesh(mesh);
    expect(mat.transparent).toBe(true);
    expect(mat.version).toBeGreaterThan(before);
  });

  test('fading every frame does not rebuild the shader every frame', () => {
    const mat = new MeshStandardMaterial();
    const mesh = new Mesh(new BoxGeometry(), mat);
    fadeMesh(mesh);
    const once = mat.version;
    fadeMesh(mesh);
    expect(mat.version).toBe(once);
  });

  test('see-through themes fade well below their own opacity', () => {
    for (const t of DICE_THEMES.filter((x) => x.opacity < 1)) {
      expect(fadedOpacity(t.opacity)).toBeLessThan(t.opacity * 0.5);
    }
  });
});
