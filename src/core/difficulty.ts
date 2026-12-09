import type { Difficulty } from './types';

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  0: 'Très facile',
  1: 'Facile',
  2: 'Encore quelques répétitions possibles',
  3: 'Très difficile',
  4: "Impossible d'en faire une de plus",
};

/**
 * Estimation des répétitions en réserve (RIR) derrière chaque libellé.
 * Volontairement approximative : les débutants estiment mal leur RIR
 * (Zourdos 2016), donc on garde une fourchette et non une valeur exacte.
 */
export const DIFFICULTY_RIR: Record<Difficulty, { min: number; max: number }> = {
  0: { min: 5, max: 8 },
  1: { min: 4, max: 5 },
  2: { min: 2, max: 3 },
  3: { min: 1, max: 1 },
  4: { min: 0, max: 0 },
};

export function rirLabel(d: Difficulty): string {
  const r = DIFFICULTY_RIR[d];
  if (r.min === r.max) return `RIR ≈ ${r.min}`;
  return `RIR ≈ ${r.min}–${r.max}`;
}

export function isDifficulty(n: unknown): n is Difficulty {
  return n === 0 || n === 1 || n === 2 || n === 3 || n === 4;
}
