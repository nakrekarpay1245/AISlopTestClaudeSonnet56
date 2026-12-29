import type { GameMode } from './engine';

export interface RunRecord {
  id: string;
  score: number;
  eaten: number;
  mode: GameMode;
  seconds: number;
  date: number;
}

export interface SaveData {
  best: number;
  runs: RunRecord[];
  sound: boolean;
}

const KEY = 'yanki.garden.v1';

export function loadSave(): SaveData {
  const fallback: SaveData = { best: 0, runs: [], sound: true };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const validNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
    const runs: RunRecord[] = Array.isArray(parsed.runs) ? parsed.runs.filter((run: RunRecord) =>
      run && validNumber(run.score) && validNumber(run.eaten) && validNumber(run.seconds) &&
      typeof run.date === 'number' && Number.isFinite(new Date(run.date).getTime()) &&
      (run.mode === 'classic' || run.mode === 'endless') && typeof run.id === 'string'
    ).map((run: RunRecord) => ({ ...run, score: Math.floor(run.score), eaten: Math.floor(run.eaten), seconds: Math.floor(run.seconds) }))
      .sort((a: RunRecord, b: RunRecord) => b.score - a.score || a.seconds - b.seconds).slice(0, 5) : [];
    const best = Math.max(validNumber(parsed.best) ? Math.floor(parsed.best) : 0, ...runs.map((run) => run.score));
    return { best, runs, sound: typeof parsed.sound === 'boolean' ? parsed.sound : true };
  } catch {
    return fallback;
  }
}

export function writeSave(save: SaveData) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* Private browsing can disallow storage. */ }
}

export function addRun(save: SaveData, run: RunRecord): SaveData {
  if (run.score <= 0) return { ...save, best: Math.max(save.best, run.score) };
  const runs = [run, ...save.runs.filter((existing) => existing.id !== run.id)]
    .sort((a, b) => b.score - a.score || a.seconds - b.seconds).slice(0, 5);
  return { ...save, runs, best: Math.max(save.best, run.score) };
}

export const formatScore = (score: number) => (Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0).toString().padStart(3, '0');
export const formatTime = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
