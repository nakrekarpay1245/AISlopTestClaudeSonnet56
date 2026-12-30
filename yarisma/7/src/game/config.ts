/**
 * YILDIZ YILANI — shared constants, palettes and tiny helpers.
 * Everything visual is generated from code; no external assets are used.
 */

export const GRID_W = 34;
export const GRID_H = 19;

export type Vec = { x: number; y: number };
export type RGB = [number, number, number];

export interface Palette {
  id: number;
  label: string;
  sky: [string, string, string];
  accent: string;
  accent2: string;
  accentRgb: RGB;
  accent2Rgb: RGB;
  nebula: [RGB, RGB, RGB];
  starTint: RGB;
}

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export function rgba(c: RGB, a: number): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function makePalette(
  id: number,
  label: string,
  sky: [string, string, string],
  accent: string,
  accent2: string,
  nebula: [RGB, RGB, RGB],
  starTint: RGB,
): Palette {
  return {
    id,
    label,
    sky,
    accent,
    accent2,
    accentRgb: hexToRgb(accent),
    accent2Rgb: hexToRgb(accent2),
    nebula,
    starTint,
  };
}

/** Six skies; every completed constellation rotates to the next one. */
export const PALETTES: Palette[] = [
  makePalette(
    0,
    'Lacivert',
    ['#03061c', '#070e2c', '#0d1338'],
    '#ffd27a',
    '#8fb4ff',
    [
      [48, 38, 112],
      [18, 58, 102],
      [70, 34, 88],
    ],
    [214, 226, 255],
  ),
  makePalette(
    1,
    'Zümrüt',
    ['#02100f', '#04201f', '#062a26'],
    '#93f5cd',
    '#ffe3a0',
    [
      [10, 66, 60],
      [16, 74, 48],
      [8, 52, 86],
    ],
    [210, 245, 235],
  ),
  makePalette(
    2,
    'Şarap',
    ['#120616', '#230a20', '#320d2a'],
    '#ffadc4',
    '#ffd694',
    [
      [82, 26, 64],
      [48, 26, 90],
      [96, 36, 44],
    ],
    [255, 224, 236],
  ),
  makePalette(
    3,
    'Kehribar',
    ['#0d0704', '#1c0e06', '#2a140a'],
    '#ffc46b',
    '#ff9f86',
    [
      [84, 40, 16],
      [56, 24, 40],
      [96, 54, 18],
    ],
    [255, 236, 214],
  ),
  makePalette(
    4,
    'Buz',
    ['#030b14', '#061a30', '#0a2640'],
    '#a5e6ff',
    '#c7b8ff',
    [
      [14, 64, 92],
      [24, 42, 102],
      [8, 62, 72],
    ],
    [214, 238, 255],
  ),
  makePalette(
    5,
    'Leylâk',
    ['#080517', '#150c30', '#20114a'],
    '#d6b0ff',
    '#ffcdea',
    [
      [62, 34, 120],
      [34, 34, 104],
      [88, 32, 104],
    ],
    [230, 220, 255],
  ),
];

export function paletteFor(level: number): Palette {
  const i = (Math.max(1, Math.floor(level)) - 1) % PALETTES.length;
  return PALETTES[i];
}

/** Constellation names, in order, for the "burç" (level) the serpent is weaving. */
const CONSTELLATIONS = [
  'ZÜHAL',
  'SÜREYYA',
  'KERVAN',
  'KANAT',
  'EJDERHA',
  'KUZEY TACI',
  'AVCI',
  'KILIÇ',
  'ÇALGI',
  'ANKA',
  'YILAN',
  'YELKEN',
];

export function toRoman(n: number): string {
  const num = Math.max(1, Math.floor(n));
  const map: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rest = num;
  let out = '';
  for (const [v, s] of map) {
    while (rest >= v) {
      out += s;
      rest -= v;
    }
  }
  return out;
}

export function levelName(level: number): string {
  const lv = Math.max(1, Math.floor(level));
  const idx = (lv - 1) % CONSTELLATIONS.length;
  const cycle = Math.floor((lv - 1) / CONSTELLATIONS.length);
  return cycle === 0 ? CONSTELLATIONS[idx] : `${CONSTELLATIONS[idx]} ${toRoman(cycle + 1)}`;
}

/* ── Tuning ─────────────────────────────────────────────────────────────── */

export const BASE_TICK = 0.135; // seconds per cell at level 1
export const MIN_TICK = 0.068;
export const LEVEL_SPEED = 0.0055; // shaved off every tick per level
export const ATTRACT_TICK = 0.148;
export const STARS_PER_LEVEL = 6;
export const MAX_VOIDS = 13;
export const COMBO_WINDOW = 4.4;
export const COMET_EVERY = 3; // stars between comets
export const COMET_TTL = 8;
export const DEATH_DUR = 1.15;
export const START_DELAY = 0.28;
export const MAX_COMBO = 9;
export const STAR_RGB: RGB = [255, 208, 130];
export const COMET_RGB: RGB = [186, 228, 255];
export const VOID_RGB: RGB = [181, 150, 255];

export function tickForLevel(level: number): number {
  return Math.max(MIN_TICK, BASE_TICK - (Math.max(1, level) - 1) * LEVEL_SPEED);
}
