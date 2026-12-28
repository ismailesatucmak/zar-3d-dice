import type { DiceTheme } from './types';

const SERIF = '"Georgia", "Times New Roman", serif';

export const DEFAULT_DICE_THEME_ID = 'klasik';

export const DICE_THEMES: readonly DiceTheme[] = [
  {
    id: 'klasik',
    name: 'Fildişi',
    body: '#efe6d2',
    ink: '#1b1712',
    font: SERIF,
    pattern: 'none',
    patternColor: '#000000',
    roughness: 0.55,
    metalness: 0.05,
    opacity: 1,
    clearcoat: 0,
  },
  {
    id: 'yakut',
    name: 'Yakut',
    body: '#9b1b22',
    ink: '#f6e7c8',
    font: SERIF,
    pattern: 'none',
    patternColor: '#000000',
    roughness: 0.25,
    metalness: 0.05,
    opacity: 1,
    clearcoat: 0.8,
  },
  {
    id: 'obsidyen',
    name: 'Obsidyen',
    body: '#17141c',
    ink: '#d4a73c',
    font: SERIF,
    pattern: 'none',
    patternColor: '#000000',
    roughness: 0.18,
    metalness: 0.2,
    opacity: 1,
    clearcoat: 1,
  },
  {
    id: 'mermer',
    name: 'Mermer',
    body: '#e9e7e2',
    ink: '#2a2a2e',
    font: SERIF,
    pattern: 'marble',
    patternColor: '#6f6e78',
    roughness: 0.3,
    metalness: 0,
    opacity: 1,
    clearcoat: 0.6,
  },
  {
    id: 'kemik',
    name: 'Kemik',
    body: '#d8c9a3',
    ink: '#3b2a1a',
    font: SERIF,
    pattern: 'speckle',
    patternColor: '#76603c',
    roughness: 0.75,
    metalness: 0,
    opacity: 1,
    clearcoat: 0,
  },
  {
    id: 'kristal',
    name: 'Mor Kristal',
    body: '#6b3fa0',
    ink: '#f6efff',
    font: SERIF,
    pattern: 'none',
    patternColor: '#000000',
    roughness: 0.1,
    metalness: 0,
    opacity: 0.7,
    clearcoat: 1,
  },
];

export function findDiceTheme(id: string): DiceTheme {
  return DICE_THEMES.find((t) => t.id === id) ?? DICE_THEMES[0];
}
