/**
 * Recettes simples, peu coûteuses, riches en protéines. Quantités pour 1 portion.
 * Valeurs nutritives et coûts calculés à partir de foods.ts (estimations).
 */

export type MealSlot = 'dejeuner' | 'diner' | 'collation' | 'souper';

export const SLOT_LABELS: Record<MealSlot, string> = {
  dejeuner: 'Déjeuner',
  diner: 'Dîner',
  collation: 'Collation',
  souper: 'Souper',
};

export type RecipeTag = 'portable' | 'micro_ondes' | 'pre' | 'post' | 'meal_prep' | 'rapide';

export const TAG_LABELS: Record<RecipeTag, string> = {
  portable: 'Pour le travail',
  micro_ondes: 'Micro-ondes',
  pre: 'Avant l’entraînement',
  post: 'Après l’entraînement',
  meal_prep: 'Se prépare d’avance',
  rapide: '≤ 10 min',
};

export interface Recipe {
  id: string;
  name: string;
  slots: MealSlot[];
  tags: RecipeTag[];
  minutes: number;
  ingredients: { foodId: string; g: number }[];
  steps: string[];
  /** Aliment(s) à échanger contre une option moins chère ou différente. */
  tip?: string;
  /** Repas préparé par quelqu'un d'autre : pas d'épicerie à prévoir. */
  external?: boolean;
}

export const RECIPES: Recipe[] = [
  {
    id: 'gruau_proteine', name: 'Gruau protéiné aux petits fruits', slots: ['dejeuner'], tags: ['rapide', 'micro_ondes', 'pre'], minutes: 5,
    ingredients: [{ foodId: 'avoine', g: 60 }, { foodId: 'lait', g: 250 }, { foodId: 'petits_fruits_surg', g: 100 }, { foodId: 'beurre_arachide', g: 16 }],
    steps: ['Mélange l’avoine et le lait dans un bol.', 'Micro-ondes 2 min, brasse, 30 s de plus.', 'Ajoute les petits fruits et le beurre d’arachide.'],
    tip: 'Ajoute 1 mesure de whey après la cuisson pour +23 g de protéines.',
  },
  {
    id: 'oeufs_roties', name: 'Œufs brouillés + rôties', slots: ['dejeuner'], tags: ['rapide'], minutes: 8,
    ingredients: [{ foodId: 'oeuf', g: 150 }, { foodId: 'pain_ble', g: 70 }, { foodId: 'fromage_cheddar', g: 20 }, { foodId: 'orange', g: 140 }],
    steps: ['Bats 3 œufs, cuis à feu moyen en brassant.', 'Ajoute le fromage à la fin.', 'Sers avec 2 rôties et une orange.'],
  },
  {
    id: 'yogourt_bol', name: 'Bol yogourt grec, granola maison, banane', slots: ['dejeuner', 'collation'], tags: ['rapide', 'portable', 'post'], minutes: 3,
    ingredients: [{ foodId: 'yogourt_grec', g: 200 }, { foodId: 'avoine', g: 30 }, { foodId: 'banane', g: 120 }],
    steps: ['Mets le yogourt dans un pot.', 'Ajoute l’avoine et la banane tranchée.'],
  },
  {
    id: 'bagel_oeuf', name: 'Bagel œuf-jambon-fromage', slots: ['dejeuner'], tags: ['rapide', 'portable', 'micro_ondes'], minutes: 6,
    ingredients: [{ foodId: 'bagel', g: 100 }, { foodId: 'oeuf', g: 100 }, { foodId: 'jambon', g: 40 }, { foodId: 'fromage_cheddar', g: 20 }],
    steps: ['Bats 2 œufs dans une tasse, micro-ondes 1 min 15.', 'Monte le bagel grillé avec l’œuf, le jambon et le fromage.'],
  },
  {
    id: 'bol_poulet_riz', name: 'Bol poulet, riz et légumes', slots: ['diner', 'souper'], tags: ['portable', 'micro_ondes', 'meal_prep', 'post'], minutes: 30,
    ingredients: [{ foodId: 'poulet_poitrine', g: 150 }, { foodId: 'riz', g: 220 }, { foodId: 'legumes_surg', g: 150 }, { foodId: 'huile_olive', g: 8 }],
    steps: ['Cuis le riz (ou 4 portions d’un coup pour la semaine).', 'Coupe le poulet en cubes, fais-le dorer 8–10 min dans l’huile, assaisonne.', 'Réchauffe les légumes et sépare en plats.', 'Au travail : micro-ondes 2–3 min.'],
    tip: 'Hauts de cuisse au lieu de poitrine : ≈ 20 % moins cher, plus juteux.',
  },
  {
    id: 'chili', name: 'Chili bœuf et haricots', slots: ['diner', 'souper'], tags: ['portable', 'micro_ondes', 'meal_prep'], minutes: 35,
    ingredients: [{ foodId: 'boeuf_hache', g: 110 }, { foodId: 'haricots_noirs', g: 130 }, { foodId: 'sauce_tomate', g: 150 }, { foodId: 'poivron', g: 60 }, { foodId: 'riz', g: 150 }],
    steps: ['Fais revenir le bœuf, égoutte le gras.', 'Ajoute poivron, haricots, sauce tomate et épices à chili ; mijote 20 min.', 'Sers sur du riz. Se congèle très bien (4 portions).'],
    tip: 'Dinde hachée ou plus de haricots pour varier le coût.',
  },
  {
    id: 'pates_viande', name: 'Pâtes sauce à la viande', slots: ['diner', 'souper'], tags: ['portable', 'micro_ondes', 'meal_prep'], minutes: 25,
    ingredients: [{ foodId: 'pates', g: 220 }, { foodId: 'dinde_hachee', g: 110 }, { foodId: 'sauce_tomate', g: 125 }, { foodId: 'brocoli', g: 80 }],
    steps: ['Cuis les pâtes.', 'Fais cuire la viande hachée, ajoute la sauce, mijote 10 min.', 'Ajoute le brocoli les 3 dernières minutes de cuisson des pâtes.'],
  },
  {
    id: 'wrap_thon', name: 'Wrap au thon croquant', slots: ['diner'], tags: ['portable', 'rapide'], minutes: 7,
    ingredients: [{ foodId: 'tortilla', g: 70 }, { foodId: 'thon_conserve', g: 85 }, { foodId: 'yogourt_grec', g: 40 }, { foodId: 'carotte', g: 40 }, { foodId: 'epinards', g: 30 }, { foodId: 'pomme', g: 180 }],
    steps: ['Mélange le thon avec le yogourt (au lieu de la mayo), sel, poivre.', 'Étale sur la tortilla avec carotte râpée et épinards, roule.', 'Une pomme à côté.'],
  },
  {
    id: 'sandwich_poulet', name: 'Sandwich poulet-fromage + crudités', slots: ['diner'], tags: ['portable', 'rapide'], minutes: 8,
    ingredients: [{ foodId: 'pain_ble', g: 70 }, { foodId: 'poulet_poitrine', g: 100 }, { foodId: 'fromage_cheddar', g: 20 }, { foodId: 'carotte', g: 80 }, { foodId: 'banane', g: 120 }],
    steps: ['Tranche du poulet déjà cuit (reste du meal prep).', 'Monte le sandwich, carottes en bâtonnets à côté.'],
  },
  {
    id: 'porc_patate', name: 'Porc, patate douce et brocoli', slots: ['souper'], tags: ['post'], minutes: 35,
    ingredients: [{ foodId: 'porc_longe', g: 150 }, { foodId: 'patate_douce', g: 220 }, { foodId: 'brocoli', g: 120 }, { foodId: 'huile_olive', g: 8 }],
    steps: ['Patate douce en cubes au four 400 °F, 25 min, avec un filet d’huile.', 'Côtelette à la poêle 4 min par côté.', 'Brocoli à la vapeur ou au micro-ondes 3 min.'],
  },
  {
    id: 'saumon_riz', name: 'Saumon, riz et légumes', slots: ['souper'], tags: ['post'], minutes: 25,
    ingredients: [{ foodId: 'saumon', g: 130 }, { foodId: 'riz', g: 200 }, { foodId: 'legumes_surg', g: 150 }],
    steps: ['Saumon au four 400 °F, 12–14 min.', 'Riz et légumes à côté.'],
  },
  {
    id: 'souper_maison', name: 'Souper cuisiné à la maison', slots: ['souper'], tags: [], minutes: 0, external: true,
    ingredients: [],
    steps: ['Mange ce qui est servi. Priorité : une bonne portion de protéines (viande, poisson, œufs, légumineuses) et des légumes.', 'Note-le dans le journal avec « Photo du repas » ou « Estimer une assiette ».'],
  },
  {
    id: 'shake', name: 'Shake whey, lait et banane', slots: ['collation'], tags: ['rapide', 'post', 'portable'], minutes: 2,
    ingredients: [{ foodId: 'whey', g: 30 }, { foodId: 'lait', g: 250 }, { foodId: 'banane', g: 120 }],
    steps: ['Tout au mélangeur (ou au shaker sans la banane, mangée à côté).'],
    tip: 'Pas de whey ? Lait au chocolat 500 mL : presque aussi efficace après l’entraînement.',
  },
  {
    id: 'cottage_fruits', name: 'Cottage et petits fruits', slots: ['collation'], tags: ['rapide', 'portable'], minutes: 2,
    ingredients: [{ foodId: 'cottage', g: 150 }, { foodId: 'petits_fruits_surg', g: 100 }],
    steps: ['Dans un pot : cottage + petits fruits (ils décongèlent dans la boîte à lunch).'],
  },
  {
    id: 'toast_arachide', name: 'Rôtie beurre d’arachide et banane', slots: ['collation'], tags: ['rapide', 'pre'], minutes: 3,
    ingredients: [{ foodId: 'pain_ble', g: 35 }, { foodId: 'beurre_arachide', g: 16 }, { foodId: 'banane', g: 120 }],
    steps: ['1 rôtie, beurre d’arachide, banane tranchée. Idéal 60–90 min avant la séance.'],
  },
  {
    id: 'oeufs_durs', name: 'Œufs durs, amandes et pomme', slots: ['collation'], tags: ['portable', 'meal_prep'], minutes: 12,
    ingredients: [{ foodId: 'oeuf', g: 100 }, { foodId: 'amandes', g: 20 }, { foodId: 'pomme', g: 180 }],
    steps: ['Cuis 6 œufs 10 min d’un coup pour la semaine, refroidis à l’eau froide.', '2 œufs + une poignée d’amandes + une pomme.'],
  },
  {
    id: 'lait_choco', name: 'Lait au chocolat + barre tendre', slots: ['collation'], tags: ['rapide', 'post', 'portable'], minutes: 1,
    ingredients: [{ foodId: 'lait_choco', g: 500 }, { foodId: 'barre_granola', g: 30 }],
    steps: ['À prendre après la séance si tu ne soupes pas dans l’heure.'],
  },
];

export const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

/** Conseils restaurant et vacances (pas de calcul : des repères). */
export const EATING_OUT_TIPS = [
  'Choisis d’abord la protéine (poulet, poisson, steak, œufs), puis complète.',
  'Fast-food : sandwich ou bol au poulet grillé plutôt que frit ; frites format petit.',
  'Boisson : eau, eau pétillante ou cola zéro. Un cola régulier = ≈ 150 kcal de sucre par canette.',
  'Buffet (vacances) : 1 assiette protéines + légumes d’abord, attends 10 min avant de repasser.',
  'Un repas copieux ne s’« annule » pas : le repas suivant redevient normal, sans compenser.',
];
