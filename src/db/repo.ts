import { P365DB, type Profile, type Workout, type Calibration, type CalendarEvent, type PainReport } from './schema';
import type { CheckIn, Difficulty, SetLog, SkipReason } from '../core/types';
import type { ExerciseSession } from '../core/progression';
import { daysBetween, today } from '../core/dates';

export const db = new P365DB();

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch {
    /* non disponible */
  }
  return false;
}

// ---------- profil ----------

export async function getProfile(d = db): Promise<Profile | undefined> {
  return (await d.kv.get('profile'))?.value as Profile | undefined;
}

export async function saveProfile(p: Profile, d = db) {
  await d.kv.put({ key: 'profile', value: p });
}

export async function getKV<T>(key: string, d = db): Promise<T | undefined> {
  return (await d.kv.get(key))?.value as T | undefined;
}

export async function setKV(key: string, value: unknown, d = db) {
  await d.kv.put({ key, value });
}

// ---------- séances ----------

export async function doneWorkouts(d = db): Promise<Workout[]> {
  return d.workouts.where('status').equals('done').sortBy('sessionNumber');
}

export async function nextSessionNumber(d = db): Promise<number> {
  const done = await doneWorkouts(d);
  return done.length ? Math.max(...done.map((w) => w.sessionNumber)) + 1 : 1;
}

export async function inProgressWorkout(d = db): Promise<Workout | undefined> {
  return d.workouts.where('status').equals('in_progress').first();
}

export async function startWorkout(sessionNumber: number, templateId: string, variant: Workout['variant'], d = db): Promise<number> {
  const existing = await inProgressWorkout(d);
  if (existing) return existing.id!;
  return d.workouts.add({
    sessionNumber, templateId, variant, date: today(), startedAt: new Date().toISOString(),
    status: 'in_progress', cursor: 0, replaced: {}, skipped: [],
  });
}

export async function updateWorkout(id: number, patch: Partial<Workout>, d = db) {
  await d.workouts.update(id, patch);
}

export async function finishWorkout(id: number, d = db) {
  await d.workouts.update(id, { status: 'done', endedAt: new Date().toISOString() });
}

export async function abandonWorkout(id: number, d = db) {
  await d.workouts.update(id, { status: 'abandoned', endedAt: new Date().toISOString() });
}

// ---------- séries ----------

export async function logSet(s: Omit<SetLog, 'id' | 'at'>, d = db): Promise<number> {
  if (!Number.isFinite(s.load) || s.load < 0 || s.load > 2000) throw new Error('Charge invalide');
  if (!Number.isInteger(s.reps) || s.reps < 0 || s.reps > 200) throw new Error('Répétitions invalides');
  return d.sets.add({ ...s, at: new Date().toISOString() });
}

export async function deleteSet(id: number, d = db) {
  await d.sets.delete(id);
}

export async function setsForWorkout(workoutId: number, d = db): Promise<SetLog[]> {
  return d.sets.where('workoutId').equals(workoutId).sortBy('at');
}

/** Historique des séries de travail d'un exercice sur une machine, regroupé par séance (récent d'abord). */
export async function exerciseHistory(exerciseId: string, equipmentKey: string, limit = 6, d = db): Promise<ExerciseSession[]> {
  const rows = await d.sets.where('[exerciseId+equipmentKey]').equals([exerciseId, equipmentKey]).toArray();
  const doneIds = new Set((await d.workouts.where('status').equals('done').toArray()).map((w) => w.id));
  const groups = new Map<number, ExerciseSession>();
  for (const r of rows) {
    if (r.kind !== 'work' || !doneIds.has(r.workoutId)) continue;
    let g = groups.get(r.workoutId);
    if (!g) {
      g = { sessionNumber: r.sessionNumber, date: r.at.slice(0, 10), sets: [] };
      groups.set(r.workoutId, g);
    }
    g.sets.push({ load: r.load, reps: r.reps, difficulty: r.difficulty as Difficulty, pain: r.pain, badTechnique: r.badTechnique });
  }
  return [...groups.values()].sort((a, b) => b.sessionNumber - a.sessionNumber).slice(0, limit);
}

export async function allWorkSets(d = db): Promise<SetLog[]> {
  return d.sets.filter((s) => s.kind === 'work').toArray();
}

// ---------- calibration ----------

export const calKey = (exerciseId: string, equipmentKey: string) => `${exerciseId}|${equipmentKey}`;

export async function getCalibration(exerciseId: string, equipmentKey: string, d = db): Promise<Calibration | undefined> {
  return d.calibrations.get(calKey(exerciseId, equipmentKey));
}

export async function saveCalibration(c: Omit<Calibration, 'key'>, d = db) {
  await d.calibrations.put({ ...c, key: calKey(c.exerciseId, c.equipmentKey) });
}

export async function deleteCalibration(exerciseId: string, equipmentKey: string, d = db) {
  await d.calibrations.delete(calKey(exerciseId, equipmentKey));
}

// ---------- check-in, eau, sauts, événements, douleurs ----------

export async function getCheckIn(date: string, d = db) {
  return d.checkIns.get(date);
}
export async function saveCheckIn(c: CheckIn, d = db) {
  await d.checkIns.put(c);
}
export async function recentCheckIns(n = 14, d = db): Promise<CheckIn[]> {
  return (await d.checkIns.orderBy('date').reverse().limit(n).toArray());
}

export async function getWater(date: string, d = db): Promise<number> {
  return (await d.water.get(date))?.ml ?? 0;
}
export async function addWater(date: string, ml: number, d = db): Promise<number> {
  const cur = await getWater(date, d);
  const next = Math.max(0, Math.min(10000, cur + ml));
  await d.water.put({ date, ml: next });
  return next;
}

export async function addSkip(sessionNumber: number, reason: SkipReason, date = today(), d = db) {
  await d.skips.add({ date, sessionNumber, reason });
}
export async function skipsOn(date: string, d = db) {
  return d.skips.where('date').equals(date).toArray();
}
export async function undoSkip(id: number, d = db) {
  await d.skips.delete(id);
}
export async function allSkips(d = db) {
  return d.skips.toArray();
}

export async function listEvents(d = db): Promise<CalendarEvent[]> {
  return d.events.orderBy('start').toArray();
}
export async function addEvent(e: Omit<CalendarEvent, 'id'>, d = db) {
  if (e.end < e.start) throw new Error('La date de fin doit suivre la date de début');
  return d.events.add(e);
}
export async function deleteEvent(id: number, d = db) {
  await d.events.delete(id);
}

export async function addPain(p: Omit<PainReport, 'id' | 'resolved'>, d = db) {
  return d.pains.add({ ...p, resolved: false });
}
export async function activePains(d = db): Promise<PainReport[]> {
  return d.pains.filter((p) => !p.resolved).toArray();
}
export async function resolvePain(id: number, d = db) {
  await d.pains.update(id, { resolved: true });
}

/** Douleur encore active sur cet exercice (signalée il y a moins de 14 jours et non levée). */
export async function painActiveFor(exerciseId: string, d = db): Promise<boolean> {
  const t = today();
  return (await activePains(d)).some((p) => p.exerciseId === exerciseId && daysBetween(p.date, t) <= 14);
}

export async function addBodyMetric(date: string, weightKg: number, d = db) {
  if (!(weightKg > 25 && weightKg < 300)) throw new Error('Poids invalide');
  const existing = await d.bodyMetrics.where('date').equals(date).first();
  if (existing) await d.bodyMetrics.update(existing.id!, { weightKg });
  else await d.bodyMetrics.add({ date, weightKg });
}
export async function bodyMetrics(d = db) {
  return d.bodyMetrics.orderBy('date').toArray();
}

export async function wipeAll(d = db) {
  await d.transaction('rw', d.tables, async () => {
    for (const t of d.tables) await t.clear();
  });
}
