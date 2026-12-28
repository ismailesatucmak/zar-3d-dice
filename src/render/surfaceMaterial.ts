import { RepeatWrapping, SRGBColorSpace, TextureLoader, type MeshStandardMaterial, type Texture } from 'three';
import type { Surface } from '../themes/types';

/** How many times a texture repeats across a plane of `planeSize` world units. */
export function surfaceRepeat(planeSize: number, tileSize: number): number {
  if (!(tileSize > 0)) throw new Error(`tileSize must be positive, got ${tileSize}`);
  return planeSize / tileSize;
}

/** Loads one texture; injectable so the swap logic can be tested without a browser. */
export type TextureLoad = (url: string, onLoad: (t: Texture) => void, onError: () => void) => void;

function browserLoad(): TextureLoad {
  const loader = new TextureLoader();
  return (url, onLoad, onError) => loader.load(url, onLoad, undefined, onError);
}

export type SurfaceApplier = { apply(surface: Surface): void; dispose(): void };

/**
 * Swaps the table look. The plain colour shows at once; textures (and their tint) follow when loaded.
 * A failed load leaves the plain colour; a newer choice wins over a slower older load.
 */
export function createSurfaceApplier(
  material: MeshStandardMaterial,
  planeSize: number,
  redraw: () => void,
  load: TextureLoad = browserLoad(),
): SurfaceApplier {
  let request = 0;
  let owned: Texture[] = [];

  function release(): void {
    owned.forEach((t) => t.dispose());
    owned = [];
  }

  function fetchMap(path: string, srgb: boolean, repeat: number, token: number, assign: (t: Texture) => void): void {
    load(
      `${import.meta.env.BASE_URL}${path}`,
      (texture) => {
        if (token !== request) {
          texture.dispose();
          return;
        }
        texture.wrapS = texture.wrapT = RepeatWrapping;
        texture.repeat.set(repeat, repeat);
        texture.anisotropy = 4;
        if (srgb) texture.colorSpace = SRGBColorSpace;
        owned.push(texture);
        assign(texture);
        material.needsUpdate = true;
        redraw();
      },
      () => {
        // Missing texture: the plain surface colour stays, rolling is unaffected.
      },
    );
  }

  return {
    apply(surface) {
      const token = ++request;
      release();
      material.color.set(surface.color);
      material.map = null;
      material.normalMap = null;
      material.needsUpdate = true;
      redraw();
      const repeat = surfaceRepeat(planeSize, surface.tileSize);
      if (surface.map) {
        fetchMap(surface.map, true, repeat, token, (t) => {
          material.map = t;
          material.color.set(surface.tint);
        });
      }
      if (surface.normalMap) fetchMap(surface.normalMap, false, repeat, token, (t) => (material.normalMap = t));
    },
    dispose() {
      request++;
      release();
    },
  };
}
