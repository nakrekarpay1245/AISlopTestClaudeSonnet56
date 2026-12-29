export type Phase = "menu" | "playing" | "paused" | "dying" | "gameover";

export interface Point {
  x: number;
  y: number;
}

export interface Direction extends Point {}

export interface GameSnapshot {
  phase: Phase;
  score: number;
  best: number;
  length: number;
  eaten: number;
  multiplier: number;
  flow: number;
  realm: number;
  realmName: string;
  elapsed: number;
  isNewBest: boolean;
  muted: boolean;
}

export const COLS = 32;
export const ROWS = 18;
export const REALM_NAMES = [
  "The First Mark",
  "Rising Current",
  "Gilded Coil",
  "Crimson Moon",
  "Endless Ink",
] as const;

export const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: "menu",
  score: 0,
  best: 0,
  length: 4,
  eaten: 0,
  multiplier: 1,
  flow: 0,
  realm: 0,
  realmName: REALM_NAMES[0],
  elapsed: 0,
  isNewBest: false,
  muted: false,
};