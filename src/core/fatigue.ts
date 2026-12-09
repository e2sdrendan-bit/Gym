import type { CheckIn } from './types';
import { computeReadiness } from './readiness';

export interface PerfPoint {
  sessionNumber: number;
  /** Somme des meilleures performances estimées de la séance (indice relatif, pas une mesure). */
  score: number;
  templateId: string;
}

/**
 * Signal de fatigue (rang 3) : avance la semaine allégée seulement si
 * PLUSIEURS indicateurs concordent. Une mauvaise séance seule ne suffit jamais.
 *  - au moins 3 check-ins jaunes ou rouges sur les 5 derniers ;
 *  - ET baisse de performance (> 5 %) sur les 2 dernières séances du même type.
 */
export function fatigueSignal(checkIns: CheckIn[], perf: PerfPoint[]): { triggered: boolean; reason: string } {
  const recent = [...checkIns].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  const low = recent.filter((c) => computeReadiness(c).level !== 'green').length;
  const byTemplate: Record<string, PerfPoint[]> = {};
  for (const p of [...perf].sort((a, b) => b.sessionNumber - a.sessionNumber)) {
    (byTemplate[p.templateId] ??= []).push(p);
  }
  let drops = 0;
  for (const list of Object.values(byTemplate)) {
    if (list.length >= 3 && list[0].score < list[2].score * 0.95 && list[1].score < list[2].score * 0.95) drops++;
  }
  if (low >= 3 && drops >= 1) {
    return { triggered: true, reason: 'Récupération moyenne plusieurs jours de suite et performances en baisse : semaine allégée avancée.' };
  }
  return { triggered: false, reason: '' };
}
