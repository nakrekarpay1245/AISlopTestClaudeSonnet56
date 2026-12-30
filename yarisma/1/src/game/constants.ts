import { StageConfig } from '../types/game';

export const GRID_COLS = 26;
export const GRID_ROWS = 18;

export const INITIAL_SNAKE_LENGTH = 4;
export const COMBO_MAX = 5;
export const COMBO_WINDOW_MS = 4600;
export const LOTUS_DURATION_MS = 9000;
export const MONOLITH_TELEGRAPH_MS = 2600;
export const SURGE_MULTIPLIER = 0.56; // tickMs * 0.56 when holding surge
export const BEST_SCORE_STORAGE_KEY = 'kintsugi_serpent_best_v1';

export const STAGES: StageConfig[] = [
  {
    index: 0,
    roman: 'I',
    name: 'Raw Porcelain',
    minFruits: 0,
    tickMs: 126,
    monolithPairs: 0,
    boardBase: '#11161b',
    boardAccent: '#182128',
    tileStroke: 'rgba(182, 206, 200, 0.055)',
    veinTint: '#e5bd53',
    porcelainBody: '#e8e2d5',
    porcelainHighlight: '#fffbf2',
  },
  {
    index: 1,
    roman: 'II',
    name: 'Celadon Glaze',
    minFruits: 5,
    tickMs: 114,
    monolithPairs: 1,
    boardBase: '#0f1817',
    boardAccent: '#162724',
    tileStroke: 'rgba(134, 214, 189, 0.065)',
    veinTint: '#edc85e',
    porcelainBody: '#dfeae2',
    porcelainHighlight: '#f5fff8',
  },
  {
    index: 2,
    roman: 'III',
    name: 'Vermilion Kiln',
    minFruits: 11,
    tickMs: 103,
    monolithPairs: 2,
    boardBase: '#181113',
    boardAccent: '#25171a',
    tileStroke: 'rgba(232, 146, 130, 0.065)',
    veinTint: '#f2c14e',
    porcelainBody: '#efe1dc',
    porcelainHighlight: '#fff6f2',
  },
  {
    index: 3,
    roman: 'IV',
    name: 'Obsidian Forge',
    minFruits: 18,
    tickMs: 93,
    monolithPairs: 3,
    boardBase: '#121118',
    boardAccent: '#1c1926',
    tileStroke: 'rgba(196, 181, 253, 0.06)',
    veinTint: '#f7d060',
    porcelainBody: '#dfdce8',
    porcelainHighlight: '#f9f7ff',
  },
  {
    index: 4,
    roman: 'V',
    name: 'Aureate Crown',
    minFruits: 26,
    tickMs: 84,
    monolithPairs: 4,
    boardBase: '#15130d',
    boardAccent: '#221d12',
    tileStroke: 'rgba(245, 208, 97, 0.075)',
    veinTint: '#ffe078',
    porcelainBody: '#f4ead2',
    porcelainHighlight: '#fffbef',
  },
];

export function getStageForFruits(fruitsEaten: number): StageConfig {
  let current = STAGES[0];
  for (const stage of STAGES) {
    if (fruitsEaten >= stage.minFruits) {
      current = stage;
    }
  }
  return current;
}
