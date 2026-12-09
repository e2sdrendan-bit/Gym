/**
 * Bilans périodiques (hebdo et mensuel), calculés à partir des données du téléphone.
 * Les conseils suivent la hiérarchie de décision : 1 douleur > 2 sommeil/récup > 3 fatigue > 4 progression > 5 optimisation.
 */
import { addDays, daysBetween } from './dates';
import type { CheckIn, SetLog } from './types';
import type { Macros } from './nutrition';
import { SLEEP_BUCKET_HOURS, sleepHours, computeReadiness } from './readiness';

export interface ReviewInput {
  checkIns: CheckIn[];
  workouts: { date: string; sessionNumber: number }[];
  skips: { date: string; reason: string }[];
  sets: SetLog[];
  food: Map<string, Macros>; // total par jour
  weights: { date: string; weightKg: number }[];
  waist: { date: string; cm: number }[];
  supp: { date: string; id: string }[];
  activeSupps: string[];
  pains: { date: string; resolved: boolean }[];
  sessionsPerWeek: number;
  proteinTarget?: number;
  /** Début du programme : rien n'est « manqué » avant. */
  startDate?: string;
  /** Date d'activation des suppléments suivis. */
  suppSince?: string;
}

export interface Advice {
  rank: 1 | 2 | 3 | 4 | 5;
  text: string;
}

export interface Review {
  from: string;
  to: string;
  days: number;
  sessionsDone: number;
  sessionsPlanned: number;
  skipReasons: Record<string, number>;
  sleepAvg: number | null;
  sleepNights: number;
  readiness: { green: number; yellow: number; red: number };
  foodDays: number;
  kcalAvg: number | null;
  proteinAvg: number | null;
  proteinDaysOk: number;
  weightAvg: number | null; // kg, moyenne de la période
  weightPrevAvg: number | null;
  weightChangePctPerWeek: number | null;
  waistChange: number | null;
  progressed: string[]; // exercices en progression
  stalled: string[];
  suppAdherence: number | null; // 0–1
  activePains: number;
  advice: Advice[];
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const inRange = (d: string, from: string, to: string) => d >= from && d <= to;

function nightHours(c: CheckIn): number {
  return c.bedtime && c.waketime ? sleepHours(c.bedtime, c.waketime) : SLEEP_BUCKET_HOURS[c.sleepBucket];
}

/** Meilleure performance d'un exercice dans une liste (charge × (1 + reps/30), Epley). */
function best(sets: SetLog[]): number {
  return Math.max(0, ...sets.map((s) => s.load * (1 + s.reps / 30)));
}

export function buildReview(inp: ReviewInput, from: string, to: string): Review {
  const days = daysBetween(from, to) + 1;
  const prevFrom = addDays(from, -days);
  const prevTo = addDays(from, -1);

  const ci = inp.checkIns.filter((c) => inRange(c.date, from, to));
  const sleep = ci.map(nightHours);
  const readiness = { green: 0, yellow: 0, red: 0 };
  for (const c of ci) readiness[computeReadiness(c).level]++;

  const done = inp.workouts.filter((w) => inRange(w.date, from, to));
  const skips = inp.skips.filter((s) => inRange(s.date, from, to));
  const skipReasons: Record<string, number> = {};
  for (const s of skips) skipReasons[s.reason] = (skipReasons[s.reason] ?? 0) + 1;
  const effFrom = inp.startDate && inp.startDate > from ? inp.startDate : from;
  const effDays = Math.max(0, daysBetween(effFrom, to) + 1);
  const sessionsPlanned = Math.round((inp.sessionsPerWeek * effDays) / 7);

  const foodDays = [...inp.food.entries()].filter(([d, m]) => inRange(d, from, to) && m.kcal > 0);
  const kcalAvg = avg(foodDays.map(([, m]) => m.kcal));
  const proteinAvg = avg(foodDays.map(([, m]) => m.protein));
  const proteinDaysOk = inp.proteinTarget ? foodDays.filter(([, m]) => m.protein >= inp.proteinTarget! * 0.9).length : 0;

  const wNow = avg(inp.weights.filter((w) => inRange(w.date, from, to)).map((w) => w.weightKg));
  const wPrev = avg(inp.weights.filter((w) => inRange(w.date, prevFrom, prevTo)).map((w) => w.weightKg));
  const weightChangePctPerWeek = wNow && wPrev ? (((wNow - wPrev) / wPrev) * 100 * 7) / days : null;

  const waistNow = inp.waist.filter((w) => inRange(w.date, from, to)).at(-1);
  const waistBefore = inp.waist.filter((w) => w.date < from).at(-1);
  const waistChange = waistNow && waistBefore ? Math.round((waistNow.cm - waistBefore.cm) * 10) / 10 : null;

  // Progression : meilleure série de la période vs avant la période.
  const work = inp.sets.filter((s) => s.kind === 'work');
  const ids = [...new Set(work.filter((s) => inRange(s.at.slice(0, 10), from, to)).map((s) => s.exerciseId))];
  const progressed: string[] = [];
  const stalled: string[] = [];
  for (const id of ids) {
    const now = best(work.filter((s) => s.exerciseId === id && inRange(s.at.slice(0, 10), from, to)));
    const before = best(work.filter((s) => s.exerciseId === id && s.at.slice(0, 10) < from));
    if (!before) continue;
    if (now > before * 1.005) progressed.push(id);
    else stalled.push(id);
  }

  let suppAdherence: number | null = null;
  if (inp.activeSupps.length) {
    const sFrom = inp.suppSince && inp.suppSince > from ? inp.suppSince : from;
    const sDays = Math.max(1, daysBetween(sFrom, to) + 1);
    const taken = inp.supp.filter((s) => inRange(s.date, sFrom, to) && inp.activeSupps.includes(s.id)).length;
    suppAdherence = Math.min(1, taken / (inp.activeSupps.length * sDays));
  }

  const activePains = inp.pains.filter((p) => !p.resolved).length;
  const sleepAvg = avg(sleep);

  // ---------- conseils, dans l'ordre de la hiérarchie ----------
  const advice: Advice[] = [];
  if (activePains) advice.push({ rank: 1, text: `${activePains} douleur(s) non résolue(s). Si ça dure plus de 1–2 semaines, consulte un physio.` });
  if (sleepAvg !== null && sleepAvg < 7) advice.push({ rank: 2, text: `Sommeil moyen ${sleepAvg.toFixed(1).replace('.', ',')} h. C’est le levier n° 1 : vise 8 h, même heure de coucher ±30 min.` });
  if (readiness.red >= 2) advice.push({ rank: 3, text: 'Plusieurs jours en rouge : garde des séances légères tant que ça ne remonte pas.' });
  if (sessionsPlanned > 0 && done.length < sessionsPlanned) {
    const main = Object.entries(skipReasons).sort((a, b) => b[1] - a[1])[0];
    advice.push({ rank: 4, text: main ? `${done.length}/${sessionsPlanned} séances. Raison principale : ${main[0]}. Une séance courte de 30 min vaut mieux qu’aucune.` : `${done.length}/${sessionsPlanned} séances. Fixe tes soirs d’entraînement à l’avance.` });
  }
  if (weightChangePctPerWeek !== null) {
    if (weightChangePctPerWeek < 0.1) advice.push({ rank: 4, text: 'Poids stable ou en baisse : ajoute ≈ 200 kcal par jour (ex. un shake ou une collation de plus).' });
    else if (weightChangePctPerWeek > 0.75) advice.push({ rank: 5, text: 'Poids qui monte vite : retire ≈ 200 kcal par jour pour limiter le gras.' });
  }
  if (proteinAvg !== null && inp.proteinTarget && proteinAvg < inp.proteinTarget * 0.85) advice.push({ rank: 4, text: `Protéines ≈ ${Math.round(proteinAvg)} g/jour (repère ${inp.proteinTarget} g). Ajoute une source à un repas.` });
  if (stalled.length >= 3 && !progressed.length) advice.push({ rank: 4, text: 'Plusieurs exercices stagnent. Normal par moments ; si ça dure 3 semaines, l’app proposera un allègement.' });
  if (suppAdherence !== null && suppAdherence < 0.7) advice.push({ rank: 5, text: 'Suppléments pris irrégulièrement : la créatine marche seulement si elle est prise chaque jour.' });
  if (!advice.length) advice.push({ rank: 5, text: 'Rien à corriger. Continue exactement comme ça.' });
  advice.sort((a, b) => a.rank - b.rank);

  return {
    from, to, days,
    sessionsDone: done.length, sessionsPlanned, skipReasons,
    sleepAvg, sleepNights: sleep.length, readiness,
    foodDays: foodDays.length,
    kcalAvg: kcalAvg !== null ? Math.round(kcalAvg) : null,
    proteinAvg: proteinAvg !== null ? Math.round(proteinAvg) : null,
    proteinDaysOk,
    weightAvg: wNow, weightPrevAvg: wPrev,
    weightChangePctPerWeek: weightChangePctPerWeek !== null ? Math.round(weightChangePctPerWeek * 100) / 100 : null,
    waistChange, progressed, stalled, suppAdherence, activePains,
    advice: advice.slice(0, 4),
  };
}
