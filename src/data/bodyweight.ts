/**
 * Séances sans matériel (vacances, hôtel, gym fermé). Facultatives.
 * Principe : des charges légères amenées près de l'échec (1–3 reps en réserve) stimulent aussi
 * l'hypertrophie (Schoenfeld 2017 ; Lasevicius 2018). Objectif en vacances : maintenir, pas progresser.
 */

export interface BwExercise {
  id: string;
  fr: string;
  en: string;
  cue: string;
  easier: string;
  harder: string;
  /** Exercice tenu en secondes plutôt qu'en répétitions. */
  timed?: boolean;
}

export const BW_EXERCISES: Record<string, BwExercise> = {
  pushup: { id: 'pushup', fr: 'Pompes', en: 'Push-up', cue: 'Corps droit, coudes à 45°, poitrine près du sol.', easier: 'Mains sur un lit ou un comptoir', harder: 'Pieds surélevés sur une chaise' },
  pike_pushup: { id: 'pike_pushup', fr: 'Pompes en V (épaules)', en: 'Pike Push-up', cue: 'Fesses en l’air, tête qui descend entre les mains.', easier: 'Mains sur un lit', harder: 'Pieds sur une chaise' },
  chair_dip: { id: 'chair_dip', fr: 'Dips sur chaise', en: 'Bench / Chair Dip', cue: 'Chaise stable contre un mur, coudes vers l’arrière, épaules basses.', easier: 'Genoux pliés', harder: 'Jambes tendues, pieds surélevés' },
  table_row: { id: 'table_row', fr: 'Tirage sous une table', en: 'Inverted Table Row', cue: 'Table très solide seulement. Tire la poitrine vers le bord, corps droit.', easier: 'Genoux pliés', harder: 'Jambes tendues, pause en haut' },
  prone_ytw: { id: 'prone_ytw', fr: 'Y-T-W au sol', en: 'Prone Y-T-W Raise', cue: 'À plat ventre, lève les bras en Y, puis T, puis W, 2 s en haut.', easier: 'Seulement Y et T', harder: 'Bouteilles d’eau dans les mains' },
  bulgarian_bw: { id: 'bulgarian_bw', fr: 'Fente bulgare (pied sur le lit)', en: 'Bodyweight Bulgarian Split Squat', cue: 'Pied arrière sur le lit, descends lentement en 3 s.', easier: 'Fente normale', harder: 'Sac à dos chargé' },
  squat_tempo: { id: 'squat_tempo', fr: 'Squat lent', en: 'Tempo Squat', cue: '3 s pour descendre, 1 s en bas, remonte.', easier: 'Squat sur une chaise', harder: 'Squat sauté' },
  single_leg_bridge: { id: 'single_leg_bridge', fr: 'Pont fessier une jambe', en: 'Single-Leg Glute Bridge', cue: 'Pousse dans le talon, serre les fessiers 1 s en haut.', easier: 'Deux jambes', harder: 'Épaules sur le lit' },
  calf_single: { id: 'calf_single', fr: 'Mollets une jambe (sur une marche)', en: 'Single-Leg Calf Raise', cue: 'Talon bien bas, monte haut, pause 1 s.', easier: 'Deux jambes', harder: 'Sac à dos' },
  plank_bw: { id: 'plank_bw', fr: 'Planche', en: 'Plank', cue: 'Corps droit, serre abdos et fessiers.', easier: 'Sur les genoux', harder: 'Lève un pied', timed: true },
  reverse_crunch: { id: 'reverse_crunch', fr: 'Crunch inversé', en: 'Reverse Crunch', cue: 'Ramène les genoux vers la poitrine en décollant le bassin.', easier: 'Amplitude réduite', harder: 'Jambes plus tendues' },
};

export interface BwItem {
  ex: string;
  sets: number;
  target: [number, number]; // reps (ou secondes)
}

export interface BwTemplate {
  id: string;
  name: string;
  minutes: number;
  items: BwItem[];
}

export const BW_TEMPLATES: BwTemplate[] = [
  {
    id: 'BW_HAUT', name: 'Haut du corps + abdos', minutes: 25,
    items: [
      { ex: 'pushup', sets: 3, target: [8, 25] },
      { ex: 'table_row', sets: 3, target: [6, 15] },
      { ex: 'pike_pushup', sets: 3, target: [6, 15] },
      { ex: 'chair_dip', sets: 2, target: [8, 20] },
      { ex: 'prone_ytw', sets: 2, target: [8, 12] },
      { ex: 'reverse_crunch', sets: 2, target: [10, 20] },
    ],
  },
  {
    id: 'BW_BAS', name: 'Jambes + abdos', minutes: 25,
    items: [
      { ex: 'bulgarian_bw', sets: 3, target: [8, 15] },
      { ex: 'squat_tempo', sets: 2, target: [12, 25] },
      { ex: 'single_leg_bridge', sets: 3, target: [10, 20] },
      { ex: 'calf_single', sets: 2, target: [12, 25] },
      { ex: 'plank_bw', sets: 2, target: [30, 60] },
    ],
  },
  {
    id: 'BW_EXPRESS', name: 'Express 15 min (tout le corps)', minutes: 15,
    items: [
      { ex: 'pushup', sets: 2, target: [8, 25] },
      { ex: 'bulgarian_bw', sets: 2, target: [8, 15] },
      { ex: 'pike_pushup', sets: 2, target: [6, 15] },
      { ex: 'plank_bw', sets: 2, target: [30, 60] },
    ],
  },
];

export interface BwSessionLog {
  date: string;
  templateId: string;
  sets: { ex: string; reps: number }[];
}

/** Objectif suggéré : la meilleure série de la dernière fois +1 (dans la plage), sinon le bas de la plage. */
export function suggestReps(item: BwItem, history: BwSessionLog[]): number {
  const last = [...history].reverse().find((h) => h.sets.some((s) => s.ex === item.ex));
  if (!last) return item.target[0];
  const best = Math.max(...last.sets.filter((s) => s.ex === item.ex).map((s) => s.reps));
  const ex = BW_EXERCISES[item.ex];
  const step = ex.timed ? 5 : 1;
  return Math.min(item.target[1], Math.max(item.target[0], best + step));
}
