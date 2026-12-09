import type { Exercise } from '../core/types';

// Catalogue d'exercices. Noms français + anglais (pour s'y retrouver au gym).
// Les charges de calibration sont volontairement très légères.
export const EXERCISES: Exercise[] = [
  {
    id: 'leg_press', fr: 'Presse à cuisses', en: 'Leg Press',
    primary: ['quadriceps', 'fessiers'], secondary: ['ischios'], kind: 'machine',
    setup: 'Dossier réglé pour que tes genoux arrivent vers 90° en bas. Pieds à largeur d’épaules, au milieu de la plateforme.',
    cues: ['Descends contrôlé, bas du dos collé au dossier', 'Pousse avec tout le pied', 'Ne verrouille pas les genoux en haut'],
    increment: 10, calibrationStart: 50, alternatives: ['hack_squat', 'goblet_squat'],
  },
  {
    id: 'hack_squat', fr: 'Hack squat ou squat guidé', en: 'Hack Squat / Smith Squat',
    primary: ['quadriceps', 'fessiers'], secondary: [], kind: 'machine',
    setup: 'Épaules sous les appuis, pieds un peu en avant, largeur d’épaules.',
    cues: ['Descends aussi bas que tu restes stable', 'Genoux dans l’axe des pieds', 'Remonte sans à-coup'],
    increment: 10, calibrationStart: 20, alternatives: ['leg_press', 'goblet_squat'],
  },
  {
    id: 'goblet_squat', fr: 'Squat gobelet', en: 'Goblet Squat',
    primary: ['quadriceps', 'fessiers'], secondary: ['abdos'], kind: 'dumbbell',
    setup: 'Tiens un haltère verticalement contre la poitrine. Pieds un peu plus larges que les épaules.',
    cues: ['Poitrine haute', 'Coudes entre les genoux en bas', 'Talons au sol'],
    increment: 5, calibrationStart: 15, alternatives: ['leg_press', 'hack_squat'],
  },
  {
    id: 'db_rdl', fr: 'Soulevé de terre roumain haltères', en: 'Dumbbell Romanian Deadlift',
    primary: ['ischios', 'fessiers'], secondary: ['lombaires', 'avant_bras'], kind: 'dumbbell',
    setup: 'Un haltère dans chaque main, devant les cuisses. Pieds à largeur de hanches, genoux légèrement fléchis.',
    cues: ['Recule les hanches, dos plat', 'Haltères proches des jambes', 'Arrête quand tu sens l’étirement derrière les cuisses'],
    increment: 5, calibrationStart: 15, alternatives: ['lying_leg_curl', 'back_extension'],
  },
  {
    id: 'seated_leg_curl', fr: 'Leg curl assis', en: 'Seated Leg Curl',
    primary: ['ischios'], secondary: [], kind: 'machine',
    setup: 'Genoux alignés avec l’axe de la machine. Coussin juste au-dessus des talons, cuisses bloquées.',
    cues: ['Fléchis jusqu’au bout', 'Retour lent (2–3 s)', 'Ne décolle pas les hanches'],
    increment: 5, calibrationStart: 30, alternatives: ['lying_leg_curl', 'db_rdl'],
  },
  {
    id: 'lying_leg_curl', fr: 'Leg curl allongé', en: 'Lying Leg Curl',
    primary: ['ischios'], secondary: [], kind: 'machine',
    setup: 'Genoux juste au-delà du bord du banc, coussin au-dessus des talons.',
    cues: ['Hanches collées au banc', 'Monte jusqu’au bout', 'Descente contrôlée'],
    increment: 5, calibrationStart: 20, alternatives: ['seated_leg_curl', 'db_rdl'],
  },
  {
    id: 'leg_extension', fr: 'Extension des quadriceps', en: 'Leg Extension',
    primary: ['quadriceps'], secondary: [], kind: 'machine',
    setup: 'Genoux alignés avec l’axe, coussin sur le bas des tibias.',
    cues: ['Tends complètement', 'Une seconde en haut', 'Descente lente'],
    increment: 5, calibrationStart: 30, alternatives: ['goblet_squat', 'leg_press'],
  },
  {
    id: 'bulgarian_split_squat', fr: 'Fente bulgare', en: 'Bulgarian Split Squat',
    primary: ['quadriceps', 'fessiers'], secondary: ['ischios'], kind: 'dumbbell',
    setup: 'Pied arrière posé sur un banc. Pied avant assez loin pour que le genou reste au-dessus du pied.',
    cues: ['Descends droit', 'Poids sur la jambe avant', 'Commence sans charge si l’équilibre est difficile'],
    increment: 5, calibrationStart: 0, alternatives: ['goblet_squat', 'leg_press'],
  },
  {
    id: 'standing_calf', fr: 'Mollets debout', en: 'Standing Calf Raise',
    primary: ['mollets'], secondary: [], kind: 'machine',
    setup: 'Avant des pieds sur le rebord, talons dans le vide, épaules sous les appuis.',
    cues: ['Descends en étirement complet', 'Pause d’une seconde en bas', 'Monte le plus haut possible'],
    increment: 10, calibrationStart: 40, alternatives: ['seated_calf'],
  },
  {
    id: 'seated_calf', fr: 'Mollets assis', en: 'Seated Calf Raise',
    primary: ['mollets'], secondary: [], kind: 'machine',
    setup: 'Coussin juste au-dessus des genoux, avant des pieds sur le rebord.',
    cues: ['Amplitude complète', 'Pause en bas', 'Pas de rebond'],
    increment: 10, calibrationStart: 20, alternatives: ['standing_calf'],
  },
  {
    id: 'db_bench', fr: 'Développé couché haltères', en: 'Dumbbell Bench Press',
    primary: ['pectoraux'], secondary: ['triceps', 'deltoides_avant'], kind: 'dumbbell',
    setup: 'Allongé sur un banc plat, pieds au sol, omoplates serrées.',
    cues: ['Coudes à environ 45° du corps', 'Descends jusqu’à l’étirement des pecs', 'Pousse vers le haut et légèrement vers l’intérieur'],
    increment: 5, calibrationStart: 15, alternatives: ['machine_chest_press', 'incline_db_press'],
  },
  {
    id: 'machine_chest_press', fr: 'Développé couché machine', en: 'Machine Chest Press',
    primary: ['pectoraux'], secondary: ['triceps', 'deltoides_avant'], kind: 'machine',
    setup: 'Siège réglé pour que les poignées soient à hauteur du milieu de la poitrine.',
    cues: ['Omoplates serrées contre le dossier', 'Pousse sans verrouiller les coudes', 'Retour contrôlé'],
    increment: 10, calibrationStart: 30, alternatives: ['db_bench', 'incline_db_press'],
  },
  {
    id: 'incline_db_press', fr: 'Développé incliné haltères', en: 'Incline Dumbbell Press',
    primary: ['pectoraux'], secondary: ['deltoides_avant', 'triceps'], kind: 'dumbbell',
    setup: 'Banc incliné à 30°. Haltères à hauteur du haut de la poitrine.',
    cues: ['Omoplates serrées', 'Coudes un peu sous les poignets', 'Descente lente'],
    increment: 5, calibrationStart: 15, alternatives: ['db_bench', 'machine_chest_press'],
  },
  {
    id: 'lat_pulldown', fr: 'Tirage vertical', en: 'Lat Pulldown',
    primary: ['dos'], secondary: ['biceps'], kind: 'cable',
    setup: 'Cuisses bloquées sous les coussins. Prise un peu plus large que les épaules.',
    cues: ['Poitrine haute', 'Tire les coudes vers les côtes', 'Remonte jusqu’à l’étirement complet'],
    increment: 10, calibrationStart: 40, alternatives: ['assisted_pullup', 'one_arm_cable_pulldown'],
  },
  {
    id: 'assisted_pullup', fr: 'Tractions assistées', en: 'Assisted Pull-up',
    primary: ['dos'], secondary: ['biceps'], kind: 'machine',
    setup: 'Genoux sur la plateforme. Ici, la charge est une AIDE : plus elle est haute, plus c’est facile.',
    cues: ['Descends bras tendus', 'Monte le menton au-dessus de la barre', 'Pas d’élan'],
    increment: 10, calibrationStart: 100, alternatives: ['lat_pulldown'],
  },
  {
    id: 'one_arm_cable_pulldown', fr: 'Tirage à la poulie un bras', en: 'Single-Arm Cable Pulldown',
    primary: ['dos'], secondary: ['biceps'], kind: 'cable',
    setup: 'Poulie haute, poignée simple. À genoux ou assis, de côté.',
    cues: ['Coude vers la hanche', 'Étirement complet en haut', 'Tronc stable'],
    increment: 5, calibrationStart: 15, alternatives: ['lat_pulldown'],
  },
  {
    id: 'seated_cable_row', fr: 'Rowing assis à la poulie', en: 'Seated Cable Row',
    primary: ['dos'], secondary: ['biceps', 'deltoides_arriere'], kind: 'cable',
    setup: 'Poignée en V. Pieds sur les appuis, genoux légèrement fléchis.',
    cues: ['Poitrine haute', 'Coudes vers les hanches', 'Pause d’une seconde, retour lent'],
    increment: 10, calibrationStart: 40, alternatives: ['chest_supported_row', 'one_arm_db_row'],
  },
  {
    id: 'chest_supported_row', fr: 'Rowing poitrine appuyée', en: 'Chest-Supported Row',
    primary: ['dos'], secondary: ['biceps', 'deltoides_arriere'], kind: 'machine',
    setup: 'Poitrine contre l’appui, bras tendus vers les poignées.',
    cues: ['Garde la poitrine sur l’appui', 'Tire les coudes vers l’arrière', 'Retour contrôlé'],
    increment: 10, calibrationStart: 30, alternatives: ['seated_cable_row', 'one_arm_db_row'],
  },
  {
    id: 'one_arm_db_row', fr: 'Rowing un bras haltère', en: 'One-Arm Dumbbell Row',
    primary: ['dos'], secondary: ['biceps', 'deltoides_arriere'], kind: 'dumbbell',
    setup: 'Une main et un genou sur le banc, dos plat.',
    cues: ['Tire le coude vers la hanche', 'Pas de rotation du tronc', 'Étirement complet en bas'],
    increment: 5, calibrationStart: 20, alternatives: ['seated_cable_row', 'chest_supported_row'],
  },
  {
    id: 'shoulder_press', fr: 'Développé militaire (machine ou haltères)', en: 'Shoulder Press',
    primary: ['deltoides_avant'], secondary: ['triceps', 'deltoides_lateraux'], kind: 'machine',
    setup: 'Siège réglé pour que les poignées soient à hauteur des épaules.',
    cues: ['Dos collé au dossier', 'Pousse au-dessus de la tête sans cambrer', 'Descente contrôlée'],
    increment: 10, calibrationStart: 20, alternatives: ['db_shoulder_press'],
  },
  {
    id: 'db_shoulder_press', fr: 'Développé militaire haltères assis', en: 'Seated Dumbbell Shoulder Press',
    primary: ['deltoides_avant'], secondary: ['triceps', 'deltoides_lateraux'], kind: 'dumbbell',
    setup: 'Banc presque vertical, haltères à hauteur des oreilles.',
    cues: ['Abdos serrés', 'Pousse vers le haut', 'Ne cambre pas'],
    increment: 5, calibrationStart: 10, alternatives: ['shoulder_press'],
  },
  {
    id: 'db_lateral_raise', fr: 'Élévations latérales haltères', en: 'Dumbbell Lateral Raise',
    primary: ['deltoides_lateraux'], secondary: [], kind: 'dumbbell',
    setup: 'Debout, un haltère léger dans chaque main, coudes légèrement fléchis.',
    cues: ['Monte sur les côtés jusqu’à hauteur d’épaules', 'Pas d’élan', 'Descente lente'],
    increment: 2.5, calibrationStart: 5, alternatives: ['cable_lateral_raise'],
  },
  {
    id: 'cable_lateral_raise', fr: 'Élévations latérales à la poulie', en: 'Cable Lateral Raise',
    primary: ['deltoides_lateraux'], secondary: [], kind: 'cable',
    setup: 'Poulie basse, poignée dans la main opposée, de côté par rapport à la machine.',
    cues: ['Monte jusqu’à hauteur d’épaule', 'Coude légèrement fléchi', 'Contrôle la descente'],
    increment: 2.5, calibrationStart: 5, alternatives: ['db_lateral_raise'],
  },
  {
    id: 'face_pull', fr: 'Face pull', en: 'Face Pull',
    primary: ['deltoides_arriere'], secondary: ['coiffe'], kind: 'cable',
    setup: 'Poulie à hauteur du visage, corde.',
    cues: ['Tire vers le front en écartant la corde', 'Coudes hauts', 'Pouces vers l’arrière à la fin'],
    increment: 5, calibrationStart: 15, alternatives: ['reverse_cable_fly'],
  },
  {
    id: 'reverse_cable_fly', fr: 'Oiseau à la poulie', en: 'Reverse Cable Fly',
    primary: ['deltoides_arriere'], secondary: [], kind: 'cable',
    setup: 'Deux poulies à hauteur d’épaules, câbles croisés.',
    cues: ['Bras presque tendus', 'Ouvre vers l’arrière', 'Ne serre pas trop les omoplates'],
    increment: 2.5, calibrationStart: 5, alternatives: ['face_pull'],
  },
  {
    id: 'cable_external_rotation', fr: 'Rotation externe à la poulie', en: 'Cable External Rotation',
    primary: ['coiffe'], secondary: [], kind: 'cable',
    setup: 'Poulie à hauteur du coude, coude collé au corps (une serviette roulée aide).',
    cues: ['Coude fixe', 'Tourne l’avant-bras vers l’extérieur', 'Très léger, très contrôlé'],
    increment: 2.5, calibrationStart: 2.5, alternatives: ['face_pull'],
  },
  {
    id: 'db_curl', fr: 'Curl haltères', en: 'Dumbbell Curl',
    primary: ['biceps'], secondary: ['avant_bras'], kind: 'dumbbell',
    setup: 'Debout, haltères le long du corps, paumes vers l’avant.',
    cues: ['Coudes fixes', 'Monte sans balancer', 'Descente lente'],
    increment: 5, calibrationStart: 10, alternatives: ['incline_db_curl', 'hammer_curl'],
  },
  {
    id: 'incline_db_curl', fr: 'Curl incliné', en: 'Incline Dumbbell Curl',
    primary: ['biceps'], secondary: [], kind: 'dumbbell',
    setup: 'Banc incliné à 45–60°, bras pendants.',
    cues: ['Garde les bras en arrière', 'Amplitude complète', 'Pas d’élan'],
    increment: 5, calibrationStart: 10, alternatives: ['db_curl', 'hammer_curl'],
  },
  {
    id: 'hammer_curl', fr: 'Curl marteau', en: 'Hammer Curl',
    primary: ['biceps', 'avant_bras'], secondary: [], kind: 'dumbbell',
    setup: 'Debout, paumes face à face.',
    cues: ['Coudes fixes', 'Monte contrôlé', 'Descente lente'],
    increment: 5, calibrationStart: 10, alternatives: ['db_curl'],
  },
  {
    id: 'cable_pushdown', fr: 'Extension triceps à la poulie', en: 'Cable Triceps Pushdown',
    primary: ['triceps'], secondary: [], kind: 'cable',
    setup: 'Poulie haute, barre ou corde, coudes collés au corps.',
    cues: ['Coudes fixes', 'Tends complètement', 'Remonte lentement'],
    increment: 5, calibrationStart: 20, alternatives: ['overhead_cable_extension'],
  },
  {
    id: 'overhead_cable_extension', fr: 'Extension triceps au-dessus de la tête', en: 'Overhead Cable Extension',
    primary: ['triceps'], secondary: [], kind: 'cable',
    setup: 'Dos à la poulie, corde derrière la tête, un pied devant.',
    cues: ['Coudes vers l’avant, fixes', 'Tends complètement', 'Étirement en bas'],
    increment: 5, calibrationStart: 15, alternatives: ['cable_pushdown'],
  },
  {
    id: 'cable_crunch', fr: 'Crunch à la poulie', en: 'Cable Crunch',
    primary: ['abdos'], secondary: [], kind: 'cable',
    setup: 'À genoux face à la poulie haute, corde tenue près de la tête.',
    cues: ['Enroule le dos, coudes vers les genoux', 'Les hanches ne bougent pas', 'Expire en descendant'],
    increment: 5, calibrationStart: 30, alternatives: ['hanging_knee_raise', 'plank'],
  },
  {
    id: 'hanging_knee_raise', fr: 'Relevés de genoux suspendu', en: 'Hanging Knee Raise',
    primary: ['abdos'], secondary: ['avant_bras'], kind: 'bodyweight',
    setup: 'Suspendu à une barre ou sur la chaise romaine (appui des avant-bras).',
    cues: ['Enroule le bassin', 'Pas de balancement', 'Descente lente'],
    increment: 0, calibrationStart: 0, alternatives: ['cable_crunch', 'plank'],
  },
  {
    id: 'plank', fr: 'Gainage (planche)', en: 'Plank',
    primary: ['abdos'], secondary: [], kind: 'bodyweight',
    setup: 'Sur les avant-bras et les pointes de pieds. Une « répétition » = 5 secondes.',
    cues: ['Corps aligné', 'Serre fessiers et abdos', 'Respire'],
    increment: 0, calibrationStart: 0, alternatives: ['cable_crunch'],
  },
  {
    id: 'back_extension', fr: 'Extension lombaire', en: 'Back Extension',
    primary: ['lombaires', 'fessiers'], secondary: ['ischios'], kind: 'bodyweight',
    setup: 'Sur le banc à 45°, hanches juste au-dessus du coussin.',
    cues: ['Descends dos plat', 'Remonte jusqu’à l’alignement, pas plus', 'Contrôle'],
    increment: 0, calibrationStart: 0, alternatives: ['db_rdl'],
  },
  {
    id: 'assisted_dip', fr: 'Dips assistés', en: 'Assisted Dip',
    primary: ['triceps', 'pectoraux'], secondary: ['deltoides_avant'], kind: 'machine',
    setup: 'Genoux sur la plateforme. La charge est une AIDE : plus elle est haute, plus c’est facile.',
    cues: ['Descends jusqu’à ce que les épaules soient au niveau des coudes', 'Buste légèrement penché', 'Arrête si l’épaule est inconfortable'],
    increment: 10, calibrationStart: 100, alternatives: ['cable_pushdown'],
  },
];

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function getExercise(id: string): Exercise {
  const e = EXERCISE_BY_ID[id];
  if (!e) throw new Error(`Exercice inconnu : ${id}`);
  return e;
}

/** Pour les machines d'assistance, une charge plus haute = plus facile. */
export const ASSISTED = new Set(['assisted_pullup', 'assisted_dip']);

export const MUSCLE_LABELS: Record<string, string> = {
  dos: 'Dos', deltoides_lateraux: 'Épaules (côté)', deltoides_arriere: 'Épaules (arrière)', deltoides_avant: 'Épaules (avant)',
  pectoraux: 'Pectoraux', biceps: 'Biceps', triceps: 'Triceps', abdos: 'Abdos', quadriceps: 'Quadriceps',
  ischios: 'Ischio-jambiers', fessiers: 'Fessiers', mollets: 'Mollets', lombaires: 'Lombaires', coiffe: 'Coiffe des rotateurs', avant_bras: 'Avant-bras',
};
