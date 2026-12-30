import {Easing} from 'remotion';

export const COLORS = {
  ink: '#07101f',
  inkDeep: '#040914',
  panel: '#0d1a2d',
  panelLight: '#142840',
  text: '#f4f8ff',
  muted: '#a9b7cc',
  cyan: '#7de2ff',
  blue: '#55b8ff',
  gold: '#ffd76e',
  violet: '#a78bfa',
} as const;

export const FONT_FAMILY = 'Inter';

export const EASE = {
  outExpo: Easing.bezier(0.16, 1, 0.3, 1),
  inCubic: Easing.bezier(0.32, 0, 0.67, 1),
  inOutCubic: Easing.bezier(0.65, 0, 0.35, 1),
  inOutQuint: Easing.bezier(0.83, 0, 0.17, 1),
  outBack: Easing.bezier(0.34, 1.56, 0.64, 1),
  outQuart: Easing.bezier(0.25, 1, 0.5, 1),
  inOutSine: Easing.bezier(0.37, 0, 0.63, 1),
};

export const easeOutElastic = (t: number): number => {
  if (t === 0 || t === 1) return t;
  const c4 = (2 * Math.PI) / 3;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
};

export const easeOutBounce = (t: number): number => {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) {
    t -= 1.5 / d1;
    return n1 * t * t + 0.75;
  }
  if (t < 2.5 / d1) {
    t -= 2.25 / d1;
    return n1 * t * t + 0.9375;
  }
  t -= 2.625 / d1;
  return n1 * t * t + 0.984375;
};

export const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
