export type RGB = [number, number, number];

export interface Theme {
  name: string;
  subtitle: string;
  skyTop: RGB;
  skyMid: RGB;
  skyBottom: RGB;
  nebulaA: RGB;
  nebulaB: RGB;
  aurora: RGB;
  auroraAmount: number;
  starColor: RGB;
  starAlpha: number;
  frame: RGB;
  sun: RGB;
  sunAmount: number;
  moonAlpha: number;
  food: RGB;
}

/** The sky tells the story: every chapter of stars carries the night closer to dawn. */
export const THEMES: Theme[] = [
  {
    name: "ALACAKARANLIK",
    subtitle: "Yıldızlar düşmeye başladı",
    skyTop: [18, 13, 46],
    skyMid: [52, 28, 78],
    skyBottom: [128, 56, 84],
    nebulaA: [148, 70, 190],
    nebulaB: [255, 146, 116],
    aurora: [255, 170, 190],
    auroraAmount: 0,
    starColor: [255, 235, 210],
    starAlpha: 0.82,
    frame: [255, 216, 160],
    sun: [255, 150, 104],
    sunAmount: 0.4,
    moonAlpha: 0.85,
    food: [255, 238, 182],
  },
  {
    name: "GECE YARISI",
    subtitle: "Gökyüzü en derin yerinde",
    skyTop: [5, 9, 28],
    skyMid: [11, 23, 62],
    skyBottom: [24, 42, 92],
    nebulaA: [58, 104, 246],
    nebulaB: [36, 208, 200],
    aurora: [120, 200, 255],
    auroraAmount: 0.14,
    starColor: [226, 238, 255],
    starAlpha: 1,
    frame: [196, 220, 255],
    sun: [90, 130, 255],
    sunAmount: 0,
    moonAlpha: 1,
    food: [255, 240, 190],
  },
  {
    name: "KUZEY IŞIKLARI",
    subtitle: "Gök yeşile boyandı",
    skyTop: [3, 14, 28],
    skyMid: [6, 42, 50],
    skyBottom: [14, 66, 62],
    nebulaA: [64, 255, 186],
    nebulaB: [86, 168, 255],
    aurora: [104, 255, 202],
    auroraAmount: 1,
    starColor: [222, 255, 244],
    starAlpha: 1,
    frame: [186, 255, 226],
    sun: [40, 180, 170],
    sunAmount: 0,
    moonAlpha: 0.95,
    food: [255, 242, 196],
  },
  {
    name: "ŞAFAK ÖNCESİ",
    subtitle: "Ufukta bir çizgi kızardı",
    skyTop: [5, 12, 40],
    skyMid: [26, 30, 86],
    skyBottom: [104, 60, 104],
    nebulaA: [140, 112, 255],
    nebulaB: [255, 118, 138],
    aurora: [200, 150, 255],
    auroraAmount: 0.38,
    starColor: [238, 232, 255],
    starAlpha: 0.86,
    frame: [255, 206, 216],
    sun: [255, 140, 110],
    sunAmount: 0.5,
    moonAlpha: 0.8,
    food: [255, 228, 194],
  },
  {
    name: "ŞAFAK",
    subtitle: "Işık geri döndü",
    skyTop: [28, 17, 62],
    skyMid: [96, 46, 92],
    skyBottom: [220, 116, 86],
    nebulaA: [255, 182, 122],
    nebulaB: [255, 110, 112],
    aurora: [255, 214, 150],
    auroraAmount: 0.1,
    starColor: [255, 240, 220],
    starAlpha: 0.34,
    frame: [255, 232, 184],
    sun: [255, 208, 140],
    sunAmount: 1,
    moonAlpha: 0.35,
    food: [196, 246, 255],
  },
];

/** Stars needed (cumulative) to reach chapter 1, 2, 3 and 4. */
export const STAGE_STARS = [5, 10, 15, 20];

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function mixTheme(a: Theme, b: Theme, t: number): Theme {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const n = (x: number, y: number) => x + (y - x) * t;
  return {
    name: t < 0.5 ? a.name : b.name,
    subtitle: t < 0.5 ? a.subtitle : b.subtitle,
    skyTop: mixRgb(a.skyTop, b.skyTop, t),
    skyMid: mixRgb(a.skyMid, b.skyMid, t),
    skyBottom: mixRgb(a.skyBottom, b.skyBottom, t),
    nebulaA: mixRgb(a.nebulaA, b.nebulaA, t),
    nebulaB: mixRgb(a.nebulaB, b.nebulaB, t),
    aurora: mixRgb(a.aurora, b.aurora, t),
    auroraAmount: n(a.auroraAmount, b.auroraAmount),
    starColor: mixRgb(a.starColor, b.starColor, t),
    starAlpha: n(a.starAlpha, b.starAlpha),
    frame: mixRgb(a.frame, b.frame, t),
    sun: mixRgb(a.sun, b.sun, t),
    sunAmount: n(a.sunAmount, b.sunAmount),
    moonAlpha: n(a.moonAlpha, b.moonAlpha),
    food: mixRgb(a.food, b.food, t),
  };
}

export function rgba(c: RGB, a = 1): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeOutBack = (t: number) => {
  const c = clamp(t, 0, 1);
  const c3 = c - 1;
  return 1 + 2.2 * c3 * c3 * c3 + 1.2 * c3 * c3;
};
