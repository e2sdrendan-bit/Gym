import { roundToIncrement } from './units';

/** Réponses possibles après une série d'essai de 8 répétitions. */
export type CalibrationAnswer = 'tres_facile' | 'facile' | 'parfait' | 'trop_dur' | 'technique' | 'douleur';

export interface CalibrationTrial {
  load: number;
  answer: CalibrationAnswer;
}

export interface CalibrationState {
  exerciseId: string;
  increment: number;
  /** Machine d'assistance : moins de charge = plus difficile. */
  inverted: boolean;
  currentLoad: number;
  trials: CalibrationTrial[];
  status: 'searching' | 'found' | 'stopped';
  /** Charge de travail retenue (si trouvée). */
  workingLoad: number | null;
  /** Message affiché à l'utilisateur. */
  message: string;
}

export const MAX_TRIALS = 5;
export const TRIAL_REPS = 8;

export function startCalibration(exerciseId: string, startLoad: number, increment: number, inverted = false): CalibrationState {
  return {
    exerciseId,
    increment,
    inverted,
    currentLoad: Math.max(0, startLoad),
    trials: [],
    status: 'searching',
    workingLoad: null,
    message: `Fais ${TRIAL_REPS} répétitions contrôlées, puis dis-moi comment c'était.`,
  };
}

/**
 * Avance d'une étape. Principes :
 *  - sauts proportionnels à la facilité ressentie ;
 *  - au plus 5 essais pour limiter la fatigue ;
 *  - arrêt immédiat si la technique se dégrade ou si une douleur apparaît ;
 *  - aucune charge imposée selon l'âge, le poids ou le sexe.
 */
export function answerCalibration(s: CalibrationState, answer: CalibrationAnswer): CalibrationState {
  if (s.status !== 'searching') return s;
  const trials = [...s.trials, { load: s.currentLoad, answer }];
  const inc = s.increment;
  const lastGood = [...trials].reverse().find((t) => t.answer === 'facile' || t.answer === 'tres_facile');

  if (answer === 'douleur') {
    return {
      ...s,
      trials,
      status: 'stopped',
      workingLoad: lastGood ? lastGood.load : null,
      message: "Calibration arrêtée à cause de la douleur. On remplace l'exercice ou on le saute aujourd'hui.",
    };
  }
  if (answer === 'technique') {
    const load = lastGood ? lastGood.load : roundToIncrement(s.currentLoad * (s.inverted ? 1.15 : 0.85), inc);
    return {
      ...s,
      trials,
      status: 'found',
      workingLoad: s.currentLoad <= inc ? s.currentLoad : load,
      message: 'La technique passe en premier : on garde une charge où le mouvement reste propre.',
    };
  }
  if (answer === 'parfait') {
    return { ...s, trials, status: 'found', workingLoad: s.currentLoad, message: 'Charge de travail trouvée.' };
  }
  if (answer === 'trop_dur') {
    const easier = s.inverted ? 1.15 : 0.85;
    const load = lastGood ? lastGood.load : Math.max(0, roundToIncrement(s.currentLoad * easier, inc));
    // Si l'essai précédent était facile, la bonne charge est entre les deux.
    const between = lastGood ? roundToIncrement((lastGood.load + s.currentLoad) / 2, inc) : load;
    const pick = between !== s.currentLoad ? between : load;
    return { ...s, trials, status: 'found', workingLoad: pick, message: 'On redescend un peu : charge de travail trouvée.' };
  }

  const step = answer === 'tres_facile' ? 0.3 : 0.15;
  const factor = s.inverted ? 1 - step : 1 + step;
  let next = roundToIncrement(s.currentLoad * factor, inc);
  if (!s.inverted && next <= s.currentLoad) next = s.currentLoad + (answer === 'tres_facile' ? 2 * inc : inc);
  if (s.inverted && next >= s.currentLoad) next = Math.max(0, s.currentLoad - inc);

  if (trials.length >= MAX_TRIALS) {
    // Encore facile au 5e essai : on prend la prochaine charge comme départ, la progression fera le reste.
    return {
      ...s,
      trials,
      status: 'found',
      workingLoad: next,
      message: 'On arrête les essais pour ne pas te fatiguer. Départ à cette charge, la progression ajustera.',
    };
  }
  return {
    ...s,
    trials,
    currentLoad: next,
    message: s.inverted
      ? 'On réduit l’aide pour rendre l’exercice plus difficile.'
      : answer === 'tres_facile' ? 'Gros saut : on monte d’environ 30 %.' : 'On monte d’environ 15 %.',
  };
}

/** Une calibration est proposée de nouveau après 21 jours sans faire l'exercice. */
export const RECALIBRATE_AFTER_DAYS = 21;
