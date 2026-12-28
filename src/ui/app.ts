import { createDiceSound } from '../audio/diceSound';
import { createHaptics } from '../audio/haptics';
import { prepareFormula } from '../notation/transform';
import { createScene, type ImpactHandler } from '../render/scene';
import { createWorkerPlanner } from '../roll/planner';
import { RollController } from '../roll/rollController';
import { createHistoryStore, type HistoryStore } from '../storage/history';
import { createSavedRollStore } from '../storage/savedRolls';
import { createSettingsStore, type Settings } from '../storage/settings';
import { findDiceTheme } from '../themes/diceThemes';
import { findSurface } from '../themes/surfaces';
import { createDiceButtons } from './diceButtons';
import { createFormulaBar } from './formulaBar';
import { addDie } from './formulaEdit';
import { createHistoryList } from './historyList';
import { createResultPanel } from './resultPanel';
import { createRollMods } from './rollMods';
import { createSavedRolls } from './savedRolls';
import { createSettingsSheet } from './settingsSheet';
import { installShortcuts } from './shortcuts';
import './styles.css';

/** Height reserved at the top of the table for the result plaque. */
const RESULT_INSET_PX = 128;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function memoryHistory(): HistoryStore {
  let entries: ReturnType<HistoryStore['list']> = [];
  return {
    list: () => [...entries],
    add: (e) => void (entries = [e, ...entries].slice(0, 50)),
    clear: () => void (entries = []),
  };
}

export function mountApp(root: HTMLElement): void {
  const table = el('section', 'table');
  table.setAttribute('aria-label', 'Zar masası');
  const canvas = el('canvas', 'table-canvas');
  const result = el('div', 'result');
  result.dataset.testid = 'result';
  table.append(canvas, result);

  const controls = el('section', 'controls');
  const dice = el('div', '');
  const bar = el('div', '');
  const mods = el('div', '');
  const saved = el('section', '');
  const history = el('section', '');
  const hint = el('p', 'shortcut-hint');
  hint.textContent = 'Enter at · ↑↓ geçmiş · A/D/K avantaj/dezavantaj/kritik · R tekrar · / formül';
  controls.append(dice, bar, mods, saved, hint);

  root.append(table, controls, history);

  const storage = safeLocalStorage();
  const settings = createSettingsStore(storage);
  const initial = settings.get();
  const scene = createScene(canvas, {
    topInset: RESULT_INSET_PX,
    diceTheme: findDiceTheme(initial.diceTheme),
    surface: findSurface(initial.surface),
  });
  const controller = new RollController(scene, undefined, undefined, createWorkerPlanner());
  const showSettings = (s: Settings) => {
    root.dataset.diceTheme = s.diceTheme;
    root.dataset.surface = s.surface;
  };
  showSettings(initial);
  createSettingsSheet(table, {
    settings: initial,
    onChange(patch) {
      const next = settings.set(patch);
      if (patch.diceTheme) scene.setDiceTheme(findDiceTheme(next.diceTheme));
      if (patch.surface) scene.setSurface(findSurface(next.surface));
      showSettings(next);
    },
  });
  const store = storage ? createHistoryStore(storage) : memoryHistory();
  const panel = createResultPanel(result);
  panel.clear();

  const historyList = createHistoryList(history, (formula) => {
    formulaBar.set(formula);
    void roll(formula);
  });
  historyList.render(store.list());

  const formulaBar = createFormulaBar(
    bar,
    (formula) => void roll(formula),
    () => [...new Set(store.list().map((e) => e.formula))],
  );
  createDiceButtons(dice, (sides) => formulaBar.set(addDie(formulaBar.value(), sides)));
  const rollMods = createRollMods(mods);
  createSavedRolls(saved, {
    store: createSavedRollStore(storage),
    currentFormula: () => formulaBar.value(),
    onRoll(formula) {
      formulaBar.set(formula);
      void roll(formula);
    },
  });

  /** The roll most recently started (history only gets it once its animation ends). */
  let lastFormula = store.list()[0]?.formula ?? '';
  installShortcuts((action) => {
    if (action === 'focus') return formulaBar.focus();
    if (action === 'reroll') {
      if (!lastFormula) return;
      formulaBar.set(lastFormula);
      void roll(lastFormula);
      return;
    }
    rollMods.toggle(action);
  });

  const sound = createDiceSound();
  const haptics = createHaptics();
  const onImpact: ImpactHandler = ({ kind, strength }) => {
    const now = settings.get();
    if (now.sound) sound.impact(kind, strength);
    if (now.vibration) haptics.impact(strength);
  };

  async function roll(formula: string): Promise<void> {
    formulaBar.clearError();
    // Audio may only start from a user gesture: unlock it now, before any await.
    if (settings.get().sound) sound.unlock();
    const prepared = prepareFormula(formula, rollMods.get());
    if (!prepared.ok) {
      formulaBar.showError(formula, prepared.error);
      return;
    }
    rollMods.reset();
    haptics.newRoll();
    const toRoll = prepared.formula;
    lastFormula = toRoll;
    const outcome = await controller.roll(toRoll, () => panel.showRolling(toRoll.trim()), onImpact);
    if (outcome.kind === 'error') {
      formulaBar.showError(toRoll, outcome.error);
      return;
    }
    store.add({ formula: outcome.result.formula, total: outcome.result.total, at: Date.now() });
    historyList.render(store.list());
    if (outcome.latest) panel.showResult(outcome.result);
  }
}
