export type Dir = "up" | "down" | "left" | "right";

export interface Vec {
  x: number;
  y: number;
}

export type FoodKind = "ember" | "frost" | "gold" | "void";

export interface Food {
  x: number;
  y: number;
  kind: FoodKind;
  /** lifetime in ticks, -1 = infinite */
  ttl: number;
  /** tick when it spawned */
  born: number;
  /** bob phase */
  phase: number;
}

export type Phase = "title" | "playing" | "paused" | "dead";

export interface GridCell {
  x: number;
  y: number;
}

export interface Pop {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  hue: number;
  size: number;
  kind: "food" | "crash" | "shift";
}

export interface Trail {
  x: number;
  y: number;
  life: number;
  hue: number;
}
