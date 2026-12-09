/**
 * Réduction graduelle des boissons sucrées : 1 canette de moins par jour chaque semaine.
 * Graduel plutôt que d'un coup : plus facile à maintenir (habitudes ; Lally 2010) et
 * limite les maux de tête si la boisson contient de la caféine (≈ 38 mg par canette de cola).
 */
import { daysBetween } from './dates';

export interface SodaPlan {
  start: string; // date de début
  baseline: number; // canettes par jour au départ
}

export function sodaTarget(plan: SodaPlan, date: string): number {
  const weeks = Math.max(0, Math.floor(daysBetween(plan.start, date) / 7));
  return Math.max(0, plan.baseline - weeks);
}

/** Sucre (g) évité par rapport au départ, sur une liste de jours. */
export function sugarAvoided(plan: SodaPlan, counts: Map<string, number>, sugarPerCan = 39): number {
  let cans = 0;
  for (const [d, n] of counts) if (d >= plan.start) cans += Math.max(0, plan.baseline - n);
  return cans * sugarPerCan;
}
