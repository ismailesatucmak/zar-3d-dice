import {
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  WebGLRenderer,
} from 'three';
import { findImpacts, type Impact } from '../audio/impacts';
import { getDieModel, type DieKind } from '../dice/models';
import type { TableBounds } from '../physics/simulate';
import type { VisualPlan } from '../roll/plan';
import { DICE_THEMES } from '../themes/diceThemes';
import { SURFACES } from '../themes/surfaces';
import type { DiceTheme, Surface } from '../themes/types';
import { createDieMaterial, createDieMesh } from './dieMesh';
import { getDieTexture, releaseDieTexturesExcept } from './labelTexture';
import { createSurfaceApplier } from './surfaceMaterial';
import { computeSchedule, fadeMesh, frameAt, isFaded, poseWave, type WaveMeshes, type WaveTiming } from './playback';

export type ImpactHandler = (impact: { kind: DieKind; strength: number }) => void;

export type SceneHandle = {
  /**
   * Plays all waves; resolves when the last one is at rest. `fadeRollIds` dims dice that were rerolled.
   * `onImpact` fires as each die hits something on screen; skipped hits are never reported.
   */
  play(plan: VisualPlan, fadeRollIds?: ReadonlySet<number>, onImpact?: ImpactHandler): Promise<void>;
  skipToEnd(): void;
  getBounds(): TableBounds;
  /** Restyles the dice on the table now and every later roll. */
  setDiceTheme(theme: DiceTheme): void;
  setSurface(surface: Surface): void;
  dispose(): void;
};

const FOV = 36;
const TILT = 0.2; // radians from straight down
const TABLE_AREA = 72;
const TABLE_SIZE = 80;
const EDGE_MARGIN = 0.4;

type Active = {
  waves: WaveMeshes[];
  schedule: WaveTiming[];
  startedAt: number;
  fadeRollIds: ReadonlySet<number>;
  resolve: () => void;
  forceEnd: boolean;
  /** Per wave: its hits in frame order and how many have been reported. */
  impacts: { list: Impact[]; next: number }[];
  onImpact: ImpactHandler | null;
};

export type SceneOptions = {
  /** CSS pixels at the top of the canvas kept free of dice (e.g. under the result plaque). */
  topInset?: number;
  diceTheme?: DiceTheme;
  surface?: Surface;
};

export function createScene(canvas: HTMLCanvasElement, options: SceneOptions = {}): SceneHandle {
  const topInset = options.topInset ?? 0;
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);

  const tableMaterial = new MeshStandardMaterial({ roughness: 0.95 });
  const table = new Mesh(new PlaneGeometry(TABLE_SIZE, TABLE_SIZE), tableMaterial);
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  scene.add(new HemisphereLight(0xfff4e0, 0x1d2a1c, 1.1));
  const sun = new DirectionalLight(0xffffff, 2.4);
  sun.position.set(4, 14, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  let diceTheme = options.diceTheme ?? DICE_THEMES[0];
  let bounds: TableBounds = { width: 7, depth: 10 };
  let active: Active | null = null;
  let shownMeshes: Mesh[] = [];
  const scratch = new Quaternion();

  function resize(): void {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fixed table area; its shape follows the free part of the screen (below the inset).
    const freeH = Math.max(h - topInset, h * 0.5);
    const freeAspect = w / freeH;
    const depth = Math.sqrt(TABLE_AREA / freeAspect);
    bounds = { width: depth * freeAspect, depth };
    const visibleDepth = (depth + 2 * EDGE_MARGIN) * (h / freeH);
    // Look further "up" the table so the dice area sits below the inset.
    const shift = (visibleDepth - depth - 2 * EDGE_MARGIN) / 2;
    const halfFov = ((FOV / 2) * Math.PI) / 180;
    const height = visibleDepth / 2 / Math.tan(halfFov);
    camera.position.set(0, height * Math.cos(TILT), height * Math.sin(TILT) - shift);
    camera.lookAt(0, 0, -shift);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  /** Draws one frame unless the animation loop is already drawing. */
  function redraw(): void {
    if (!active) renderer.render(scene, camera);
  }

  const surfaceApplier = createSurfaceApplier(tableMaterial, TABLE_SIZE, redraw);
  surfaceApplier.apply(options.surface ?? SURFACES[0]);

  function clearDice(): void {
    for (const m of shownMeshes) {
      scene.remove(m);
      (m.material as MeshStandardMaterial).dispose();
    }
    shownMeshes = [];
  }

  /** Reports this wave's hits up to `frame`, each once. */
  function reportImpacts(a: Active, waveIndex: number, frame: number): void {
    const state = a.impacts[waveIndex];
    if (!state || !a.onImpact) return;
    const dice = a.waves[waveIndex].wave.dice;
    while (state.next < state.list.length && state.list[state.next].frame <= frame) {
      const hit = state.list[state.next++];
      try {
        a.onImpact({ kind: dice[hit.die].kind, strength: hit.strength });
      } catch {
        // Sound or vibration trouble must never stop the animation.
      }
    }
  }

  function tick(now: number): void {
    if (!active) return;
    const a = active;
    const elapsed = a.forceEnd ? Infinity : now - a.startedAt;
    a.waves.forEach((w, i) => {
      const t = a.schedule[i];
      const started = elapsed >= t.start;
      w.meshes.forEach((m) => (m.visible = started));
      if (!started) return;
      const frame = frameAt(elapsed - t.start, w.wave.recording.frameCount, t.speed);
      poseWave(w, frame, scratch);
      if (!a.forceEnd) reportImpacts(a, i, frame);
      w.wave.dice.forEach((d, k) => {
        if (isFaded(d.rollId, i, elapsed, a.schedule, a.fadeRollIds)) fadeMesh(w.meshes[k]);
      });
    });
    renderer.render(scene, camera);
    const last = a.schedule[a.schedule.length - 1];
    if (elapsed >= last.start + last.duration) {
      renderer.setAnimationLoop(null);
      active = null;
      a.resolve();
    }
  }

  return {
    play(plan, fadeRollIds = new Set(), onImpact) {
      if (active) this.skipToEnd();
      clearDice();
      const waves: WaveMeshes[] = plan.waves.map((wave) => {
        const meshes = wave.dice.map((d) => {
          const model = getDieModel(d.kind);
          const mesh = createDieMesh(model, getDieTexture(model, diceTheme), diceTheme);
          mesh.visible = false;
          scene.add(mesh);
          shownMeshes.push(mesh);
          return mesh;
        });
        return { wave, meshes, offsets: wave.dice.map((d) => d.meshOffset) };
      });
      if (waves.length === 0) {
        renderer.render(scene, camera);
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        active = {
          waves,
          schedule: computeSchedule(plan.waves.map((w) => w.recording.frameCount)),
          startedAt: performance.now(),
          fadeRollIds,
          resolve,
          forceEnd: false,
          impacts: onImpact ? plan.waves.map((w) => ({ list: findImpacts(w.recording), next: 0 })) : [],
          onImpact: onImpact ?? null,
        };
        renderer.setAnimationLoop(tick);
      });
    },
    skipToEnd() {
      if (!active) return;
      active.forceEnd = true;
      tick(performance.now());
    },
    getBounds() {
      return { ...bounds };
    },
    setDiceTheme(theme) {
      diceTheme = theme;
      for (const mesh of shownMeshes) {
        const old = mesh.material as MeshStandardMaterial;
        mesh.material = createDieMaterial(theme, getDieTexture(getDieModel(mesh.userData.kind), theme));
        old.dispose();
        mesh.userData.baseOpacity = theme.opacity;
        if (mesh.userData.faded) fadeMesh(mesh);
      }
      // Every shown die now uses the new theme, and later rolls read `diceTheme`.
      releaseDieTexturesExcept(theme.id);
      redraw();
    },
    setSurface(surface) {
      surfaceApplier.apply(surface);
    },
    dispose() {
      observer.disconnect();
      surfaceApplier.dispose();
      renderer.setAnimationLoop(null);
      clearDice();
      renderer.dispose();
    },
  };
}
