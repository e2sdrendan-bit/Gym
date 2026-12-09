import type { Profile, Workout } from '../db/schema';
import * as repo from '../db/repo';
import { addDays, daysBetween, today } from '../core/dates';
import { dayCounter, projectUpcoming, slotFor, type DateRange } from '../core/scheduler';
import { buildPrescriptions, estimateMinutes } from '../core/session';
import { computeReadiness, type ReadinessResult } from '../core/readiness';
import { fatigueSignal, type PerfPoint } from '../core/fatigue';
import { bestSet } from '../core/progression';
import type { CheckIn } from '../core/types';
import { TEMPLATES } from '../data/program';
import { getExercise } from '../data/exercises';

export interface ForcedDeload {
  from: number;
  to: number;
}

export async function blockedRanges(): Promise<DateRange[]> {
  const ev = await repo.listEvents();
  const skips = await repo.allSkips();
  return [...ev.map((e) => ({ start: e.start, end: e.end })), ...skips.map((s) => ({ start: s.date, end: s.date }))];
}

export async function isDeloadSession(sessionNumber: number, spw: number): Promise<boolean> {
  if (slotFor(sessionNumber, spw).isDeload) return true;
  const f = await repo.getKV<ForcedDeload>('forcedDeload');
  return !!f && sessionNumber >= f.from && sessionNumber <= f.to;
}

export async function perfPoints(): Promise<PerfPoint[]> {
  const done = await repo.doneWorkouts();
  const sets = await repo.allWorkSets();
  return done.map((w) => {
    const ws = sets.filter((s) => s.workoutId === w.id);
    const byEx: Record<string, typeof ws> = {};
    for (const s of ws) (byEx[s.exerciseId] ??= []).push(s);
    const score = Object.values(byEx).reduce((a, list) => a + (bestSet(list)?.e1rm ?? 0), 0);
    return { sessionNumber: w.sessionNumber, score, templateId: w.templateId };
  });
}

export interface TodayPlan {
  date: string;
  counter: ReturnType<typeof dayCounter>;
  nextNumber: number;
  slot: ReturnType<typeof slotFor>;
  templateName: string;
  focus: string;
  minutes: number;
  exerciseCount: number;
  toCalibrate: number;
  deload: boolean;
  checkIn: CheckIn | undefined;
  readiness: ReadinessResult | null;
  water: number;
  inProgress: Workout | undefined;
  skippedToday: boolean;
  trainedToday: boolean;
  nextDate: string | null;
  daysSinceBackup: number | null;
  fatigue: { triggered: boolean; reason: string };
  vacationToday: string | null;
}

export async function todayPlan(p: Profile): Promise<TodayPlan> {
  const date = today();
  const counter = dayCounter(p.startDate, date);
  const nextNumber = await repo.nextSessionNumber();
  const slot = slotFor(nextNumber, p.sessionsPerWeek);
  const items = buildPrescriptions(slot, p.swaps);
  let toCalibrate = 0;
  for (const it of items) {
    const ex = getExercise(it.exerciseId);
    if (ex.kind !== 'bodyweight' && !(await repo.getCalibration(it.exerciseId, p.gymName))) toCalibrate++;
  }
  const checkIn = await repo.getCheckIn(date);
  const skips = await repo.skipsOn(date);
  const done = await repo.doneWorkouts();
  const trainedToday = done.some((w) => w.date === date);
  const blocked = await blockedRanges();
  const events = await repo.listEvents();
  const vac = events.find((e) => e.kind === 'vacances' && date >= e.start && date <= e.end);
  const upcoming = projectUpcoming({
    from: counter.started ? date : p.startDate,
    count: 1,
    nextSessionNumber: nextNumber,
    sessionsPerWeek: p.sessionsPerWeek,
    doneDates: done.map((w) => w.date),
    blocked,
  });
  const lastBackup = await repo.getKV<string>('lastVerifiedBackup');
  const fatigue = fatigueSignal(await repo.recentCheckIns(5), await perfPoints());
  const forced = await repo.getKV<ForcedDeload>('forcedDeload');
  return {
    date,
    counter,
    nextNumber,
    slot,
    templateName: TEMPLATES[slot.templateId].name,
    focus: TEMPLATES[slot.templateId].focus,
    minutes: estimateMinutes(items),
    exerciseCount: items.length,
    toCalibrate,
    deload: await isDeloadSession(nextNumber, p.sessionsPerWeek),
    checkIn,
    readiness: checkIn ? computeReadiness(checkIn) : null,
    water: await repo.getWater(date),
    inProgress: await repo.inProgressWorkout(),
    skippedToday: skips.length > 0,
    trainedToday,
    nextDate: upcoming[0]?.date ?? null,
    daysSinceBackup: lastBackup ? daysBetween(lastBackup.slice(0, 10), date) : null,
    fatigue: forced && nextNumber <= forced.to ? { triggered: false, reason: '' } : fatigue,
    vacationToday: vac ? vac.label : null,
  };
}

export async function forceDeload(nextNumber: number, spw: number) {
  await repo.setKV('forcedDeload', { from: nextNumber, to: nextNumber + spw - 1 } satisfies ForcedDeload);
}

export { addDays };
