import type { Settings } from '../storage/settings';
import { DICE_THEMES } from '../themes/diceThemes';
import { SURFACES } from '../themes/surfaces';
import type { DiceTheme, Surface } from '../themes/types';

export type SettingsSheetOptions = {
  settings: Settings;
  onChange(patch: Partial<Settings>): void;
};

export type SettingsSheet = { open(): void; close(): void };

const GEAR_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8.4 4.6-1.9-.4a6.8 6.8 0 0 1-.6 1.5l1.1 1.6-1.5 1.5-1.6-1.1c-.5.3-1 .5-1.5.6l-.4 1.9h-2.1l-.4-1.9a6.8 6.8 0 0 1-1.5-.6l-1.6 1.1-1.5-1.5 1.1-1.6c-.3-.5-.5-1-.6-1.5l-1.9-.4v-2.1l1.9-.4c.1-.5.3-1 .6-1.5L5.4 6.7l1.5-1.5 1.6 1.1c.5-.3 1-.5 1.5-.6l.4-1.9h2.1l.4 1.9c.5.1 1 .3 1.5.6l1.6-1.1 1.5 1.5-1.1 1.6c.3.5.5 1 .6 1.5l1.9.4Z"/></svg>';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function themeSwatch(theme: DiceTheme): HTMLElement {
  const swatch = el('span', 'swatch swatch-die', '20');
  swatch.style.background = theme.body;
  swatch.style.color = theme.ink;
  swatch.style.fontFamily = theme.font;
  swatch.style.opacity = String(Math.max(theme.opacity, 0.9));
  if (theme.pattern !== 'none') swatch.dataset.pattern = theme.pattern;
  return swatch;
}

function surfaceSwatch(surface: Surface): HTMLElement {
  const swatch = el('span', 'swatch swatch-surface');
  swatch.style.backgroundColor = surface.map ? surface.tint : surface.color;
  if (surface.map) {
    swatch.style.backgroundImage = `url("${import.meta.env.BASE_URL}${surface.map}")`;
    swatch.style.backgroundBlendMode = 'multiply';
  }
  return swatch;
}

type Choice = { id: string; name: string; swatch: HTMLElement };

function choiceRow(
  title: string,
  prefix: string,
  choices: Choice[],
  selected: string,
  onPick: (id: string) => void,
): HTMLElement {
  const section = el('section', 'sheet-section');
  const heading = el('h3', 'sheet-heading', title);
  const row = el('div', 'sheet-row');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', title);
  const buttons = choices.map((c) => {
    const btn = el('button', 'choice');
    btn.type = 'button';
    btn.dataset.testid = `${prefix}-${c.id}`;
    btn.setAttribute('aria-pressed', String(c.id === selected));
    btn.append(c.swatch, el('span', 'choice-name', c.name));
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      onPick(c.id);
    });
    return btn;
  });
  row.append(...buttons);
  section.append(heading, row);
  return section;
}

function switchRow(label: string, testid: string, on: boolean, onToggle: (on: boolean) => void): HTMLElement {
  const btn = el('button', 'switch');
  btn.type = 'button';
  btn.dataset.testid = testid;
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', String(on));
  btn.append(el('span', 'switch-label', label), el('span', 'switch-track'));
  btn.addEventListener('click', () => {
    const next = btn.getAttribute('aria-checked') !== 'true';
    btn.setAttribute('aria-checked', String(next));
    onToggle(next);
  });
  return btn;
}

/** Gear button on the table plus a bottom sheet to pick dice theme, surface, sound and vibration. */
export function createSettingsSheet(table: HTMLElement, opts: SettingsSheetOptions): SettingsSheet {
  const gear = el('button', 'settings-btn');
  gear.type = 'button';
  gear.dataset.testid = 'settings';
  gear.setAttribute('aria-label', 'Görünüm ayarları');
  gear.innerHTML = GEAR_SVG; // static markup, no user data
  table.append(gear);

  const feedbackSection = () => {
    const section = el('section', 'sheet-section sheet-switches');
    section.append(
      el('h3', 'sheet-heading', 'Geri bildirim'),
      switchRow('Ses', 'setting-sound', opts.settings.sound, (on) => opts.onChange({ sound: on })),
      switchRow('Titreşim', 'setting-vibration', opts.settings.vibration, (on) => opts.onChange({ vibration: on })),
    );
    return section;
  };

  const dialog = el('dialog', 'sheet');
  dialog.dataset.testid = 'settings-sheet';
  dialog.setAttribute('aria-label', 'Görünüm');
  const header = el('div', 'sheet-header');
  const close = el('button', 'btn-ghost', 'Kapat');
  close.type = 'button';
  close.dataset.testid = 'settings-close';
  header.append(el('h2', 'sheet-title', 'Görünüm'), close);

  // Content sits in an inner box so only a backdrop tap targets the dialog element itself.
  const body = el('div', 'sheet-body');
  dialog.append(body);
  body.append(
    header,
    choiceRow(
      'Zar',
      'theme',
      DICE_THEMES.map((t) => ({ id: t.id, name: t.name, swatch: themeSwatch(t) })),
      opts.settings.diceTheme,
      (id) => opts.onChange({ diceTheme: id }),
    ),
    choiceRow(
      'Zemin',
      'surface',
      SURFACES.map((s) => ({ id: s.id, name: s.name, swatch: surfaceSwatch(s) })),
      opts.settings.surface,
      (id) => opts.onChange({ surface: id }),
    ),
    feedbackSection(),
  );
  document.body.append(dialog);

  const sheet: SettingsSheet = {
    open: () => {
      if (!dialog.open) dialog.showModal();
    },
    close: () => dialog.close(),
  };
  gear.addEventListener('click', sheet.open);
  close.addEventListener('click', sheet.close);
  // A tap on the dimmed backdrop lands on the dialog element itself.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) sheet.close();
  });
  return sheet;
}
