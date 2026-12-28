import { MeshStandardMaterial, Texture } from 'three';
import { describe, expect, test } from 'vitest';
import { createSurfaceApplier, type TextureLoad } from '../../src/render/surfaceMaterial';
import { findSurface, SURFACES } from '../../src/themes/surfaces';

type Pending = { url: string; ok: (t: Texture) => void; fail: () => void };

function fakeLoader() {
  const pending: Pending[] = [];
  const load: TextureLoad = (url, ok, fail) => void pending.push({ url, ok, fail });
  const settle = (match: string, success = true) => {
    const p = pending.find((x) => x.url.includes(match));
    if (!p) throw new Error(`no pending load for ${match}`);
    if (success) p.ok(new Texture());
    else p.fail();
  };
  return { load, settle };
}

const hex = (m: MeshStandardMaterial) => `#${m.color.getHexString()}`;

describe('surface applier', () => {
  test('textured surfaces never show a white table while loading', () => {
    for (const s of SURFACES.filter((x) => x.map)) {
      expect(s.color.toLowerCase()).not.toBe('#ffffff');
    }
  });

  test('shows the fallback colour at once and the tint once the colour map arrives', () => {
    const mat = new MeshStandardMaterial();
    const loader = fakeLoader();
    const ahsap = findSurface('ahsap');
    createSurfaceApplier(mat, 80, () => {}, loader.load).apply(ahsap);
    expect(hex(mat)).toBe(ahsap.color);
    loader.settle('ahsap-color');
    expect(hex(mat)).toBe(ahsap.tint);
    expect(mat.map).not.toBeNull();
  });

  test('a failed colour map keeps the fallback colour', () => {
    const mat = new MeshStandardMaterial();
    const loader = fakeLoader();
    const tas = findSurface('tas');
    createSurfaceApplier(mat, 80, () => {}, loader.load).apply(tas);
    loader.settle('tas-color', false);
    expect(hex(mat)).toBe(tas.color);
    expect(mat.map).toBeNull();
  });

  test('a slow load for an older choice is ignored', () => {
    const mat = new MeshStandardMaterial();
    const loader = fakeLoader();
    const applier = createSurfaceApplier(mat, 80, () => {}, loader.load);
    applier.apply(findSurface('ahsap'));
    applier.apply(findSurface('kece'));
    loader.settle('ahsap-color');
    expect(hex(mat)).toBe(findSurface('kece').color);
    expect(mat.map).toBeNull();
  });
});
