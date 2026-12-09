import Dexie, { type Table } from 'dexie';
import type { CheckIn, SetLog, SkipReason } from '../core/types';
import type { Unit } from '../core/units';

export interface Profile {
  firstName: string;
  birthDate?: string;
  heightCm?: number;
  weightKg?: number;
  allergies: string;
  unit: Unit;
  sessionsPerWeek: 3 | 4;
  sessionMinutes: number;
  startDate: string;
  gymName: string;
  /** Remplacements permanents (machine absente, inconfort). */
  swaps: Record<string, string>;
  advanced: boolean;
  createdAt: string;
}

export interface Workout {
  id?: number;
  sessionNumber: number;
  templateId: string;
  date: string;
  startedAt: string;
  endedAt?: string;
  status: 'in_progress' | 'done' | 'abandoned';
  variant: 'normal' | 'light' | 'short';
  /** Index de l'exercice en cours (pour reprendre après une pause). */
  cursor: number;
  /** Exercices remplacés pendant la séance : position → exerciseId. */
  replaced: Record<number, string>;
  /** Exercices sautés (douleur, machine prise…). */
  skipped: number[];
  note?: string;
}

export interface Calibration {
  key: string; // exerciseId|equipmentKey
  exerciseId: string;
  equipmentKey: string;
  load: number;
  date: string;
  trials: { load: number; answer: string }[];
}

export interface Skip {
  id?: number;
  date: string;
  sessionNumber: number;
  reason: SkipReason;
}

export interface CalendarEvent {
  id?: number;
  kind: 'vacances' | 'bloque';
  label: string;
  start: string;
  end: string;
}

export interface PainReport {
  id?: number;
  date: string;
  exerciseId?: string;
  zone: string;
  intensity: number; // 0–10
  resolved: boolean;
}

export interface BodyMetric {
  id?: number;
  date: string;
  weightKg?: number;
  waistCm?: number;
}

export interface WaterLog {
  date: string;
  ml: number;
}

export interface KV {
  key: string;
  value: unknown;
}

export const SCHEMA_VERSION = 1;

export class P365DB extends Dexie {
  kv!: Table<KV, string>;
  workouts!: Table<Workout, number>;
  sets!: Table<SetLog, number>;
  calibrations!: Table<Calibration, string>;
  checkIns!: Table<CheckIn, string>;
  skips!: Table<Skip, number>;
  events!: Table<CalendarEvent, number>;
  pains!: Table<PainReport, number>;
  bodyMetrics!: Table<BodyMetric, number>;
  water!: Table<WaterLog, string>;

  constructor(name = 'project365') {
    super(name);
    // Chaque changement de schéma = nouvelle version + migration testée.
    this.version(1).stores({
      kv: 'key',
      workouts: '++id, sessionNumber, status, date',
      sets: '++id, workoutId, exerciseId, [exerciseId+equipmentKey], at',
      calibrations: 'key, exerciseId',
      checkIns: 'date',
      skips: '++id, date, sessionNumber',
      events: '++id, start, end',
      pains: '++id, date, exerciseId, resolved',
      bodyMetrics: '++id, date',
      water: 'date',
    });
  }
}

export const TABLES = ['kv', 'workouts', 'sets', 'calibrations', 'checkIns', 'skips', 'events', 'pains', 'bodyMetrics', 'water'] as const;
export type TableName = (typeof TABLES)[number];
