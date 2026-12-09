import * as repo from '../db/repo';
import { db } from '../db/repo';
import * as body from '../db/bodyRepo';
import { dailyTotals } from '../db/nutritionRepo';
import type { ReviewInput } from '../core/review';
import { computeTargets } from '../core/nutrition';
import { daysBetween, today } from '../core/dates';
import type { Profile } from '../db/schema';

export async function loadReviewInput(p: Profile): Promise<ReviewInput> {
  const [checkIns, workouts, skips, sets, food, metrics, supp, active, pains] = await Promise.all([
    db.checkIns.toArray(),
    repo.doneWorkouts(),
    repo.allSkips(),
    repo.allWorkSets(),
    dailyTotals('2000-01-01', '2999-12-31'),
    repo.bodyMetrics(),
    body.suppLogAll(),
    body.activeSupplements(),
    db.pains.toArray(),
  ]);
  const age = p.birthDate ? Math.floor(daysBetween(p.birthDate, today()) / 365.25) : null;
  const t = computeTargets({ weightKg: p.weightKg, heightCm: p.heightCm, age });
  return {
    checkIns,
    workouts: workouts.map((w) => ({ date: w.date, sessionNumber: w.sessionNumber })),
    skips: skips.map((s) => ({ date: s.date, reason: s.reason })),
    sets,
    food,
    weights: metrics.filter((m) => m.weightKg).map((m) => ({ date: m.date, weightKg: m.weightKg! })),
    waist: metrics.filter((m) => m.waistCm).map((m) => ({ date: m.date, cm: m.waistCm! })),
    supp,
    activeSupps: active,
    pains: pains.map((x) => ({ date: x.date, resolved: x.resolved })),
    sessionsPerWeek: p.sessionsPerWeek,
    proteinTarget: t?.protein,
    startDate: p.startDate,
    suppSince: (await db.kv.get('supplementsSince'))?.value as string | undefined,
  };
}
