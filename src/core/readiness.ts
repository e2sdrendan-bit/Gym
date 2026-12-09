import type { CheckIn, Readiness } from './types';

export interface ReadinessResult {
  level: Readiness;
  title: string;
  advice: string;
}

/**
 * Indicateur de disponibilité. Ce n'est PAS une mesure physiologique :
 * c'est une aide à la décision basée sur tes réponses.
 */
export function computeReadiness(c: CheckIn): ReadinessResult {
  if (c.sick) {
    return {
      level: 'red',
      title: 'Disponibilité : faible',
      advice: "Tu es malade : repos. Reprise allégée après 24 h sans symptômes.",
    };
  }
  const sleepPts = [3, 2, 1, 0, 0][c.sleepBucket];
  const pts = sleepPts + [0, 0, 2][c.energy] + [0, 1, 2][c.soreness] + [0, 1, 2][c.stress];
  let level: Readiness = pts <= 1 ? 'green' : pts <= 3 ? 'yellow' : 'red';
  if (c.sleepBucket === 0) level = 'red'; // nuit très courte : prudence
  if (c.pain && level === 'green') level = 'yellow';
  if (level === 'green') {
    return { level, title: 'Disponibilité : bonne', advice: 'Séance normale.' };
  }
  if (level === 'yellow') {
    return {
      level,
      title: 'Disponibilité : moyenne',
      advice: 'Séance allégée proposée : une série de moins par exercice, plus de marge.',
    };
  }
  return {
    level,
    title: 'Disponibilité : faible',
    advice: 'Repos ou marche de 20 min conseillés. La séance attend, rien ne se perd.',
  };
}

export const SLEEP_BUCKETS = ['< 5 h', '5–6 h', '6–7 h', '7–8 h', '8 h +'] as const;
export const SLEEP_BUCKET_HOURS = [4.5, 5.5, 6.5, 7.5, 8.5];

/** Durée de sommeil en heures à partir des heures de coucher et de lever. */
export function sleepHours(bedtime: string, waketime: string): number {
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = waketime.split(':').map(Number);
  let mins = wh * 60 + wm - (bh * 60 + bm);
  if (mins <= 0) mins += 24 * 60;
  return Math.round((mins / 60) * 10) / 10;
}

export function bucketFromHours(h: number): CheckIn['sleepBucket'] {
  if (h < 5) return 0;
  if (h < 6) return 1;
  if (h < 7) return 2;
  if (h < 8) return 3;
  return 4;
}
