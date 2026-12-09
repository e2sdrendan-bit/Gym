// Types partagés par le moteur. Aucune dépendance à l'interface ni à la base.

export type Muscle =
  | 'dos'
  | 'deltoides_lateraux'
  | 'deltoides_arriere'
  | 'deltoides_avant'
  | 'pectoraux'
  | 'biceps'
  | 'triceps'
  | 'abdos'
  | 'quadriceps'
  | 'ischios'
  | 'fessiers'
  | 'mollets'
  | 'lombaires'
  | 'coiffe'
  | 'avant_bras';

export type EquipmentKind = 'machine' | 'cable' | 'dumbbell' | 'barbell' | 'bodyweight';

export interface Exercise {
  id: string;
  fr: string;
  en: string;
  /** Muscles qui comptent une série complète. */
  primary: Muscle[];
  /** Muscles qui comptent une demi-série. */
  secondary: Muscle[];
  kind: EquipmentKind;
  setup: string;
  cues: string[];
  /** Plus petit saut de charge habituel, en lb. */
  increment: number;
  /** Charge de départ très légère pour la calibration, en lb. */
  calibrationStart: number;
  alternatives: string[];
}

export interface Prescription {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  /** Mouvement polyarticulaire (influence les blocs de force). */
  compound?: boolean;
}

export interface SessionTemplate {
  id: string;
  name: string;
  focus: string;
  items: Prescription[];
}

/** 0 = Très facile … 4 = Impossible d'en faire une de plus. */
export type Difficulty = 0 | 1 | 2 | 3 | 4;

export type SetKind = 'warmup' | 'calibration' | 'work';

export interface SetLog {
  id?: number;
  workoutId: number;
  sessionNumber: number;
  exerciseId: string;
  equipmentKey: string;
  kind: SetKind;
  load: number;
  reps: number;
  difficulty: Difficulty;
  pain?: boolean;
  badTechnique?: boolean;
  at: string; // ISO
}

export type Readiness = 'green' | 'yellow' | 'red';

export interface CheckIn {
  date: string; // AAAA-MM-JJ
  sleepBucket: 0 | 1 | 2 | 3 | 4; // <5, 5–6, 6–7, 7–8, 8+
  bedtime?: string; // HH:MM
  waketime?: string;
  energy: 0 | 1 | 2; // en forme, normal, épuisé
  soreness: 0 | 1 | 2;
  stress: 0 | 1 | 2;
  pain: boolean;
  painNote?: string;
  sick?: boolean;
}

export type SkipReason = 'travail' | 'fatigue' | 'malade' | 'douleur' | 'imprevu' | 'motivation';

export interface Proposal {
  /** 1 sécurité/douleur, 2 sommeil/récupération, 3 fatigue, 4 progression, 5 optimisation. */
  rank: 1 | 2 | 3 | 4 | 5;
  code: string;
  message: string;
}
