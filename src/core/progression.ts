import type { Difficulty, Prescription, Proposal, Readiness, SetLog } from './types';
import { resolve } from './decision';
import { roundToIncrement } from './units';

/** Séries de travail d'un exercice lors d'une séance passée (la plus récente en premier). */
export interface ExerciseSession {
  sessionNumber: number;
  date: string;
  sets: Pick<SetLog, 'load' | 'reps' | 'difficulty' | 'pain' | 'badTechnique'>[];
}

export interface ProgressionContext {
  prescription: Prescription;
  increment: number;
  /** Charge trouvée par la calibration (si aucune séance précédente). */
  calibratedLoad: number | null;
  /** Historique récent, le plus récent d'abord. */
  history: ExerciseSession[];
  readiness: Readiness | null;
  /** Une douleur liée à cet exercice est encore active. */
  painActive: boolean;
  /** Semaine allégée planifiée ou déclenchée. */
  deload: boolean;
  /** Jours depuis la dernière fois que l'exercice a été fait. */
  daysSinceLast: number | null;
  /** Machine d'assistance : moins de charge = plus difficile. */
  inverted?: boolean;
}

export interface Recommendation {
  load: number;
  sets: number;
  repTarget: number;
  repMin: number;
  repMax: number;
  /** Difficulté visée pour la dernière série. */
  targetDifficulty: Difficulty;
  applied: Proposal | null;
  deferred: Proposal[];
  /** Explication en une phrase pour l'écran. */
  why: string;
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

function belowRange(s: ExerciseSession, min: number) {
  return s.sets.length > 0 && s.sets[0].reps < min;
}

/**
 * Double progression avec hiérarchie de décision.
 * Une seule mauvaise séance ne change jamais la charge.
 */
export function recommend(ctx: ProgressionContext): Recommendation {
  const p = ctx.prescription;
  const proposals: Proposal[] = [];
  const last = ctx.history[0];
  const baseLoad = last && last.sets.length ? last.sets[0].load : ctx.calibratedLoad ?? 0;

  let load = baseLoad;
  let sets = p.sets;
  let repTarget = p.repMin;
  let targetDifficulty: Difficulty = 2;

  // --- Rang 1 : sécurité et douleur
  const technique = last?.sets.some((s) => s.badTechnique);
  if (ctx.painActive) {
    proposals.push({ rank: 1, code: 'douleur', message: 'Douleur signalée récemment : pas de hausse de charge, remplace l’exercice si elle revient.' });
  } else if (technique) {
    proposals.push({ rank: 1, code: 'technique', message: 'Technique signalée comme pas propre la dernière fois : même charge, on soigne le mouvement.' });
  }

  // --- Rang 2 : sommeil et récupération
  if (ctx.readiness === 'red') {
    proposals.push({ rank: 2, code: 'recup_rouge', message: 'Récupération faible : séance très allégée, aucune hausse.' });
  } else if (ctx.readiness === 'yellow') {
    proposals.push({ rank: 2, code: 'recup_jaune', message: 'Récupération moyenne : une série de moins, plus de marge, pas de hausse aujourd’hui.' });
  }

  // --- Rang 3 : fatigue (semaine allégée ou longue interruption)
  if (ctx.deload) {
    proposals.push({ rank: 3, code: 'deload', message: 'Semaine allégée : moins de séries, même charge, plus de marge.' });
  } else if (ctx.daysSinceLast !== null && ctx.daysSinceLast >= 7) {
    proposals.push({ rank: 3, code: 'reprise', message: `Reprise après ${ctx.daysSinceLast} jours : charge réduite d’environ 10 % pour cette séance.` });
  }

  // --- Rang 4 : progression
  if (last && last.sets.length) {
    const allTop = last.sets.length >= p.sets && last.sets.every((s) => s.reps >= p.repMax);
    const notTooHard = avg(last.sets.map((s) => s.difficulty)) <= 2.5;
    const prev = ctx.history[1];
    if (allTop && notTooHard) {
      proposals.push({ rank: 4, code: 'hausse', message: `Haut de la fourchette (${p.repMax}) atteint sur toutes les séries : on augmente la charge.` });
    } else if (belowRange(last, p.repMin) && prev && belowRange(prev, p.repMin) && prev.sets[0].load === last.sets[0].load) {
      proposals.push({ rank: 4, code: 'baisse', message: `Sous ${p.repMin} répétitions deux séances de suite : charge réduite d’environ 8 %.` });
    } else {
      const best = Math.max(...last.sets.map((s) => s.reps));
      proposals.push({ rank: 4, code: 'reps', message: 'Même charge : vise une répétition de plus que la dernière fois.' });
      repTarget = Math.min(p.repMax, Math.max(p.repMin, best + 1));
    }
  } else if (ctx.calibratedLoad !== null) {
    proposals.push({ rank: 4, code: 'depart', message: 'Première séance à la charge trouvée par la calibration.' });
  }

  const { applied, deferred } = resolve(proposals);

  // Application des effets selon la règle gagnante.
  // Les règles de rang 1–3 gèlent toute hausse ; on applique ensuite leurs effets propres.
  switch (applied?.code) {
    case 'douleur':
    case 'technique':
      targetDifficulty = 1;
      repTarget = p.repMin;
      break;
    case 'recup_rouge':
      sets = Math.max(1, p.sets - 2);
      targetDifficulty = 1;
      repTarget = p.repMin;
      break;
    case 'recup_jaune':
      sets = Math.max(1, p.sets - 1);
      targetDifficulty = 1;
      break;
    case 'deload':
      sets = Math.max(1, Math.ceil(p.sets / 2));
      targetDifficulty = 1;
      break;
    case 'reprise':
      load = roundToIncrement(baseLoad * (ctx.inverted ? 1.1 : 0.9), ctx.increment);
      targetDifficulty = 1;
      repTarget = p.repMin;
      break;
    case 'hausse':
      load = ctx.inverted ? Math.max(0, baseLoad - ctx.increment) : baseLoad + ctx.increment;
      repTarget = p.repMin;
      break;
    case 'baisse':
      load = roundToIncrement(baseLoad * (ctx.inverted ? 1.08 : 0.92), ctx.increment);
      repTarget = p.repMin;
      break;
    default:
      break;
  }
  if (baseLoad === 0 && !ctx.inverted) load = 0;

  return {
    load,
    sets,
    repTarget,
    repMin: p.repMin,
    repMax: p.repMax,
    targetDifficulty,
    applied,
    deferred,
    why: applied?.message ?? 'Première fois : on commence par trouver ta charge.',
  };
}

/** Meilleure performance (charge × reps) pour les records, avec estimation e1RM d'Epley à titre indicatif. */
export function bestSet(sets: Pick<SetLog, 'load' | 'reps'>[]) {
  let best: { load: number; reps: number; e1rm: number } | null = null;
  for (const s of sets) {
    if (s.reps <= 0) continue;
    const e1rm = s.load * (1 + s.reps / 30);
    if (!best || e1rm > best.e1rm) best = { load: s.load, reps: s.reps, e1rm };
  }
  return best;
}
