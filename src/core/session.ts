import type { Muscle, Prescription, SetLog } from './types';
import { TEMPLATES, VARIANT_SWAPS } from '../data/program';
import { getExercise } from '../data/exercises';
import type { SessionSlot } from './scheduler';
import { roundToIncrement } from './units';

const PRIORITY: Muscle[] = ['dos', 'deltoides_lateraux'];

/**
 * Construit la liste d'exercices de la séance à partir du bloc :
 * variante d'exercices, remplacements choisis, séries du bloc, fourchettes du bloc de force.
 */
export function buildPrescriptions(slot: SessionSlot, swaps: Record<string, string> = {}): Prescription[] {
  const t = TEMPLATES[slot.templateId];
  return t.items.map((it) => {
    let id = it.exerciseId;
    if (slot.variant === 1 && VARIANT_SWAPS[id]) id = VARIANT_SWAPS[id];
    if (swaps[id]) id = swaps[id];
    const ex = getExercise(id);
    let sets = it.sets + slot.block.setsDelta;
    if (slot.block.priorityBonus && ex.primary.some((m) => PRIORITY.includes(m))) sets += slot.block.priorityBonus;
    sets = Math.min(5, Math.max(2, sets));
    let { repMin, repMax } = it;
    if (slot.block.kind === 'force' && it.compound && ex.kind !== 'bodyweight') {
      repMin = 5;
      repMax = 8;
    }
    return { ...it, exerciseId: id, sets, repMin, repMax, restSec: slot.block.kind === 'force' && it.compound ? Math.max(it.restSec, 180) : it.restSec };
  });
}

export function warmupSets(load: number, increment: number, bodyweight: boolean): { load: number; reps: number }[] {
  if (bodyweight || load < increment * 3) return [];
  return [
    { load: roundToIncrement(load * 0.5, increment), reps: 8 },
    { load: roundToIncrement(load * 0.75, increment), reps: 4 },
  ];
}

/** Durée estimée en minutes : 5 min d'échauffement + séries (≈ 40 s) + repos. */
export function estimateMinutes(items: Prescription[], warmupCount = 2): number {
  let sec = 5 * 60;
  for (const it of items) sec += it.sets * (40 + it.restSec);
  sec += warmupCount * 2 * 60;
  return Math.round(sec / 60 / 5) * 5;
}

/** Séries difficiles par muscle (principal = 1, secondaire = 0,5). */
export function volumeByMuscle(sets: Pick<SetLog, 'exerciseId' | 'kind'>[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sets) {
    if (s.kind === 'warmup') continue;
    let ex;
    try {
      ex = getExercise(s.exerciseId);
    } catch {
      continue;
    }
    for (const m of ex.primary) out[m] = (out[m] ?? 0) + 1;
    for (const m of ex.secondary) out[m] = (out[m] ?? 0) + 0.5;
  }
  return out;
}

/** Cibles hebdomadaires indicatives (phase 1) par type de bloc. */
export const VOLUME_TARGETS: Record<string, Record<string, number>> = {
  apprentissage: { dos: 6, deltoides_lateraux: 5, pectoraux: 6, quadriceps: 6, ischios: 5, abdos: 4, biceps: 3, triceps: 3, mollets: 2, deltoides_arriere: 2 },
  fondation: { dos: 9, deltoides_lateraux: 7, pectoraux: 7, quadriceps: 7, ischios: 6, abdos: 5, biceps: 5, triceps: 5, mollets: 4, deltoides_arriere: 4 },
  hypertrophie: { dos: 14, deltoides_lateraux: 12, pectoraux: 10, quadriceps: 10, ischios: 8, abdos: 8, biceps: 8, triceps: 8, mollets: 7, deltoides_arriere: 7 },
  force: { dos: 12, deltoides_lateraux: 10, pectoraux: 9, quadriceps: 9, ischios: 8, abdos: 6, biceps: 6, triceps: 6, mollets: 6, deltoides_arriere: 6 },
};
