import type { Prescription, SessionTemplate } from '../core/types';

const P = (exerciseId: string, sets: number, repMin: number, repMax: number, restSec: number, compound = false): Prescription => ({
  exerciseId, sets, repMin, repMax, restSec, compound,
});

// Séances types issues de la phase 1.
export const TEMPLATES: Record<string, SessionTemplate> = {
  FB_A: {
    id: 'FB_A', name: 'Corps complet A', focus: 'Jambes, pecs, dos, épaules, abdos',
    items: [
      P('leg_press', 3, 8, 12, 150, true),
      P('db_bench', 3, 8, 12, 150, true),
      P('lat_pulldown', 3, 8, 12, 120, true),
      P('db_lateral_raise', 3, 12, 20, 90),
      P('seated_leg_curl', 2, 10, 15, 90),
      P('cable_crunch', 2, 10, 15, 90),
    ],
  },
  FB_B: {
    id: 'FB_B', name: 'Corps complet B', focus: 'Dos, épaules, jambes, bras',
    items: [
      P('db_rdl', 3, 8, 12, 150, true),
      P('seated_cable_row', 3, 8, 12, 120, true),
      P('shoulder_press', 3, 8, 12, 120, true),
      P('goblet_squat', 2, 10, 12, 120, true),
      P('db_curl', 2, 10, 15, 75),
      P('cable_pushdown', 2, 10, 15, 75),
      P('face_pull', 2, 12, 20, 75),
      P('standing_calf', 2, 10, 15, 75),
    ],
  },
  UP_A: {
    id: 'UP_A', name: 'Haut A', focus: 'Dos large, épaules, pecs, bras',
    items: [
      P('incline_db_press', 3, 8, 12, 150, true),
      P('lat_pulldown', 3, 8, 12, 120, true),
      P('chest_supported_row', 3, 8, 12, 120, true),
      P('db_lateral_raise', 3, 12, 20, 90),
      P('incline_db_curl', 2, 10, 15, 75),
      P('overhead_cable_extension', 2, 10, 15, 75),
    ],
  },
  LO_A: {
    id: 'LO_A', name: 'Bas A + épaules et abdos', focus: 'Quadriceps, ischios, mollets, épaules (côté), abdos',
    items: [
      P('hack_squat', 3, 6, 10, 180, true),
      P('lying_leg_curl', 3, 10, 15, 90),
      P('leg_extension', 2, 10, 15, 90),
      P('standing_calf', 3, 10, 15, 75),
      P('cable_lateral_raise', 2, 12, 20, 75),
      P('hanging_knee_raise', 3, 8, 15, 75),
    ],
  },
  UP_B: {
    id: 'UP_B', name: 'Haut B', focus: 'Dos, pecs, épaules, bras',
    items: [
      P('assisted_pullup', 3, 6, 10, 150, true),
      P('machine_chest_press', 3, 8, 12, 120, true),
      P('one_arm_db_row', 3, 8, 12, 120, true),
      P('shoulder_press', 2, 8, 12, 120, true),
      P('face_pull', 2, 12, 20, 75),
      P('hammer_curl', 2, 10, 15, 75),
      P('assisted_dip', 2, 8, 12, 90, true),
    ],
  },
  LO_B: {
    id: 'LO_B', name: 'Bas B + épaules et abdos', focus: 'Ischios, fessiers, quadriceps, épaules, abdos',
    items: [
      P('db_rdl', 3, 8, 12, 150, true),
      P('leg_press', 3, 10, 15, 150, true),
      P('bulgarian_split_squat', 2, 8, 12, 120, true),
      P('seated_calf', 3, 10, 15, 75),
      P('cable_external_rotation', 2, 12, 20, 60),
      P('cable_crunch', 3, 10, 15, 75),
    ],
  },
};

export type Structure = 'FB' | 'UL';
export const ROTATION: Record<Structure, string[]> = {
  FB: ['FB_A', 'FB_B'],
  UL: ['UP_A', 'LO_A', 'UP_B', 'LO_B'],
};

export type BlockKind = 'apprentissage' | 'fondation' | 'hypertrophie' | 'force';

export interface BlockDef {
  kind: BlockKind;
  name: string;
  goal: string;
  structure: Structure;
  /** Nombre de séances de travail, en semaines × séances/semaine (sauf apprentissage). */
  workWeeks: number;
  deloadWeeks: number;
  /** Séances fixes (apprentissage). */
  fixedSessions?: number;
  setsDelta: number;
  /** Séries en plus pour les muscles prioritaires (dos, épaules côté). */
  priorityBonus: number;
}

const APPRENTISSAGE: BlockDef = {
  kind: 'apprentissage', name: 'Apprentissage', goal: 'Apprendre les mouvements, trouver tes charges, prendre l’habitude.',
  structure: 'FB', workWeeks: 0, deloadWeeks: 0, fixedSessions: 10, setsDelta: -1, priorityBonus: 0,
};
const FONDATION: BlockDef = {
  kind: 'fondation', name: 'Fondation', goal: 'Volume progressif, gestes solides.',
  structure: 'FB', workWeeks: 5, deloadWeeks: 1, setsDelta: 0, priorityBonus: 0,
};
const HYP: BlockDef = {
  kind: 'hypertrophie', name: 'Hypertrophie', goal: 'Plus de volume pour le dos et les épaules (V-shape).',
  structure: 'UL', workWeeks: 5, deloadWeeks: 1, setsDelta: 0, priorityBonus: 1,
};
const FORCE: BlockDef = {
  kind: 'force', name: 'Force-hypertrophie', goal: 'Gros mouvements plus lourds (5–8 reps), volume maintenu.',
  structure: 'UL', workWeeks: 5, deloadWeeks: 1, setsDelta: 0, priorityBonus: 0,
};

/**
 * Séquence de blocs, sans fin : l'app continue après le jour 365.
 * Bloc 0 et 1 une seule fois, puis cycle Hypertrophie → Hypertrophie → Force, indéfiniment.
 * Chaque nouveau cycle alterne la variante d'exercices pour éviter la monotonie.
 */
export function blockDefAt(index: number): BlockDef {
  if (index === 0) return APPRENTISSAGE;
  if (index === 1) return FONDATION;
  const cyclePos = (index - 2) % 3;
  return cyclePos === 2 ? FORCE : HYP;
}

/** Variante d'exercices (0 ou 1) selon le cycle. */
export function variantAt(index: number): 0 | 1 {
  if (index < 2) return 0;
  return (Math.floor((index - 2) / 3) % 2) as 0 | 1;
}

/** Remplacements appliqués en variante 1. */
export const VARIANT_SWAPS: Record<string, string> = {
  incline_db_press: 'db_bench',
  lat_pulldown: 'one_arm_cable_pulldown',
  chest_supported_row: 'seated_cable_row',
  hack_squat: 'leg_press',
  leg_press: 'hack_squat',
  incline_db_curl: 'db_curl',
  overhead_cable_extension: 'cable_pushdown',
  machine_chest_press: 'incline_db_press',
  one_arm_db_row: 'chest_supported_row',
};
