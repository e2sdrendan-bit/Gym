import Dexie, { type Table } from 'dexie';
import type { CheckIn, SetLog, SkipReason } from '../core/types';
import type { Unit } from '../core/units';
import type { Macros } from '../core/nutrition';
import type { WeekPlan } from '../core/planner';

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
  shoulderCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
}

export interface SuppLog {
  key: string; // date|id
  date: string;
  id: string;
}

export type PhotoPose = 'face' | 'profil' | 'dos';

/** Photo de progrès : reste sur l'appareil, jamais dans les sauvegardes JSON ni envoyée. */
export interface ProgressPhoto {
  id?: number;
  date: string;
  pose: PhotoPose;
  blob: Blob;
}

export interface WaterLog {
  date: string;
  ml: number;
}

export type FoodSource = 'base' | 'etiquette' | 'code_barres' | 'photo_ia' | 'estimation' | 'manuel' | 'recette';

/** Aliment ajouté par l'utilisateur (étiquette lue, code-barres, saisie). Valeurs pour 100 g. */
export interface CustomFood {
  id: string;
  name: string;
  barcode?: string;
  per100: Macros;
  portion: { g: number; label: string };
  source: FoodSource;
  createdAt: string;
}

export interface FoodLogEntry {
  id?: number;
  date: string;
  time: string; // HH:MM
  name: string;
  grams?: number;
  foodId?: string;
  macros: Macros;
  source: FoodSource;
  /** Petite vignette locale (jamais envoyée ailleurs). */
  thumb?: string;
  note?: string;
}

export interface MealPlanRow {
  weekStart: string;
  plan: WeekPlan;
}

export interface GroceryState {
  key: string; // weekStart|foodId
  checked: boolean;
  have: boolean;
}

export interface PriceOverride {
  foodId: string;
  price: number;
}

export interface KV {
  key: string;
  value: unknown;
}

export const SCHEMA_VERSION = 3;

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
  foods!: Table<CustomFood, string>;
  foodLog!: Table<FoodLogEntry, number>;
  mealPlans!: Table<MealPlanRow, string>;
  grocery!: Table<GroceryState, string>;
  prices!: Table<PriceOverride, string>;
  suppLog!: Table<SuppLog, string>;
  photos!: Table<ProgressPhoto, number>;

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
    // v2 (0.3.0) : nutrition. Tables ajoutées seulement, aucune donnée existante modifiée.
    this.version(2).stores({
      foods: 'id, barcode, name',
      foodLog: '++id, date',
      mealPlans: 'weekStart',
      grocery: 'key',
      prices: 'foodId',
    });
    // v3 (0.4.0) : suppléments et photos de progrès.
    this.version(3).stores({
      suppLog: 'key, date',
      photos: '++id, date, pose',
    });
  }
}

export const TABLES = ['kv', 'workouts', 'sets', 'calibrations', 'checkIns', 'skips', 'events', 'pains', 'bodyMetrics', 'water', 'foods', 'foodLog', 'mealPlans', 'grocery', 'prices', 'suppLog'] as const;
/** Tables hors sauvegarde JSON (trop lourdes) : exportées à part. */
export const LOCAL_ONLY_TABLES = ['photos'] as const;
export type TableName = (typeof TABLES)[number];
