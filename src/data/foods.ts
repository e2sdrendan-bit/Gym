import type { Macros } from '../core/nutrition';

/**
 * Base d'aliments courants au Québec. Valeurs pour 100 g (ou 100 mL), arrondies,
 * d'après le Fichier canadien sur les éléments nutritifs (FCÉN) et USDA FoodData Central.
 * Prix : ESTIMATIONS indicatives en $ CA pour un format courant (épicerie à bas prix, 2026),
 * pas des prix en temps réel. Tous modifiables dans l'app.
 */

export type GroceryCat = 'fruits_legumes' | 'viandes' | 'laitiers' | 'boulangerie' | 'garde_manger' | 'surgeles' | 'boissons';

export const CAT_LABELS: Record<GroceryCat, string> = {
  fruits_legumes: 'Fruits et légumes',
  viandes: 'Viandes, poissons, œufs',
  laitiers: 'Produits laitiers',
  boulangerie: 'Boulangerie',
  garde_manger: 'Garde-manger',
  surgeles: 'Surgelés',
  boissons: 'Boissons',
};

export interface Food {
  id: string;
  name: string;
  cat: GroceryCat;
  per100: Macros;
  /** Portion habituelle. */
  portion: { g: number; label: string };
  /** Format acheté et prix estimé. */
  pack: { g: number; label: string; price: number };
  /** Aliment fait maison / ajouté par l'utilisateur. */
  custom?: boolean;
  barcode?: string;
}

const f = (id: string, name: string, cat: GroceryCat, m: [number, number, number, number, number], portion: [number, string], pack: [number, string, number]): Food => ({
  id, name, cat,
  per100: { kcal: m[0], protein: m[1], carbs: m[2], fat: m[3], fiber: m[4] },
  portion: { g: portion[0], label: portion[1] },
  pack: { g: pack[0], label: pack[1], price: pack[2] },
});

export const FOODS: Food[] = [
  // Viandes, poissons, œufs
  f('poulet_poitrine', 'Poitrine de poulet (cuite)', 'viandes', [165, 31, 0, 3.6, 0], [150, '1 poitrine'], [1000, 'paquet 1 kg (cru)', 14]),
  f('poulet_cuisse', 'Hauts de cuisse de poulet (cuits)', 'viandes', [210, 26, 0, 11, 0], [150, '2 hauts de cuisse'], [1000, 'paquet 1 kg', 11]),
  f('boeuf_hache', 'Bœuf haché mi-maigre (cuit)', 'viandes', [250, 26, 0, 16, 0], [120, '1 portion'], [454, '1 lb', 6.5]),
  f('dinde_hachee', 'Dinde hachée (cuite)', 'viandes', [200, 27, 0, 10, 0], [120, '1 portion'], [454, '1 lb', 7]),
  f('porc_longe', 'Longe de porc (cuite)', 'viandes', [190, 29, 0, 7, 0], [150, '1 côtelette'], [1000, 'paquet 1 kg', 11]),
  f('thon_conserve', "Thon pâle en conserve, dans l'eau", 'viandes', [110, 25, 0, 1, 0], [85, '1 boîte égouttée'], [170, '1 boîte', 1.8]),
  f('saumon', 'Saumon (cuit)', 'viandes', [206, 22, 0, 13, 0], [130, '1 filet'], [454, '1 lb surgelé', 11]),
  f('oeuf', 'Œuf entier', 'viandes', [143, 12.6, 0.7, 9.5, 0], [50, '1 gros œuf'], [600, '12 œufs', 4.8]),
  f('jambon', 'Jambon tranché', 'viandes', [110, 17, 2, 3.5, 0], [60, '3 tranches'], [375, 'paquet', 5]),
  // Laitiers
  f('lait', 'Lait 2 %', 'laitiers', [50, 3.4, 4.9, 2, 0], [250, '1 tasse'], [4000, '4 L', 6.8]),
  f('yogourt_grec', 'Yogourt grec nature 0–2 %', 'laitiers', [70, 10, 4, 1.5, 0], [175, '¾ tasse'], [750, 'pot 750 g', 6]),
  f('fromage_cheddar', 'Cheddar', 'laitiers', [400, 24, 1.3, 33, 0], [30, '1 tranche épaisse'], [400, 'bloc 400 g', 7]),
  f('cottage', 'Fromage cottage 2 %', 'laitiers', [85, 11, 4, 2.3, 0], [125, '½ tasse'], [500, 'pot 500 g', 4.5]),
  f('lait_choco', 'Lait au chocolat 1 %', 'laitiers', [70, 3.4, 11, 1, 0.5], [250, '1 tasse'], [2000, '2 L', 5]),
  // Boulangerie
  f('pain_ble', 'Pain de blé entier', 'boulangerie', [250, 12, 43, 3.5, 6], [70, '2 tranches'], [675, '1 pain', 3.5]),
  f('tortilla', 'Tortilla de blé (grande)', 'boulangerie', [300, 8, 50, 7, 3], [70, '1 tortilla'], [700, '10 tortillas', 4.5]),
  f('bagel', 'Bagel nature', 'boulangerie', [260, 10, 51, 1.5, 2.5], [100, '1 bagel'], [600, '6 bagels', 4]),
  // Garde-manger
  f('riz', 'Riz blanc (cuit)', 'garde_manger', [130, 2.7, 28, 0.3, 0.4], [200, '1 tasse cuite'], [2000, 'sac 2 kg (sec ≈ 6 kg cuit)', 6]),
  f('pates', 'Pâtes (cuites)', 'garde_manger', [158, 5.8, 31, 0.9, 1.8], [220, '1 ½ tasse cuite'], [900, 'paquet 900 g (sec ≈ 2 kg cuit)', 2.5]),
  f('avoine', "Flocons d'avoine (secs)", 'garde_manger', [380, 13, 67, 6.5, 10], [40, '½ tasse sèche'], [1000, 'sac 1 kg', 4]),
  f('beurre_arachide', "Beurre d'arachide naturel", 'garde_manger', [600, 25, 20, 50, 6], [32, '2 c. à soupe'], [1000, 'pot 1 kg', 7]),
  f('haricots_noirs', 'Haricots noirs en conserve (égouttés)', 'garde_manger', [130, 8.5, 23, 0.5, 7.5], [130, '½ boîte'], [540, '1 boîte', 1.5]),
  f('lentilles', 'Lentilles en conserve (égouttées)', 'garde_manger', [115, 9, 20, 0.4, 8], [130, '½ boîte'], [540, '1 boîte', 1.5]),
  f('sauce_tomate', 'Sauce tomate (pour pâtes)', 'garde_manger', [50, 1.5, 9, 1, 2], [125, '½ tasse'], [650, 'pot 650 mL', 2.5]),
  f('huile_olive', "Huile d'olive", 'garde_manger', [884, 0, 0, 100, 0], [10, '2 c. à thé'], [1000, '1 L', 11]),
  f('amandes', 'Amandes', 'garde_manger', [580, 21, 22, 50, 12], [30, '1 poignée'], [400, 'sac 400 g', 7]),
  f('patate_douce', 'Patate douce (cuite)', 'fruits_legumes', [90, 2, 21, 0.2, 3.3], [200, '1 moyenne'], [1000, '≈ 3 moyennes', 3]),
  f('pomme_terre', 'Pomme de terre (cuite)', 'fruits_legumes', [87, 1.9, 20, 0.1, 1.8], [200, '1 moyenne'], [4540, 'sac 10 lb', 6]),
  f('whey', 'Protéine de lactosérum (whey)', 'garde_manger', [390, 78, 8, 6, 0], [30, '1 mesure'], [2270, 'pot 5 lb', 75]),
  f('barre_granola', 'Barre tendre', 'garde_manger', [440, 7, 68, 16, 4], [30, '1 barre'], [600, '20 barres', 5]),
  // Fruits et légumes
  f('banane', 'Banane', 'fruits_legumes', [89, 1.1, 23, 0.3, 2.6], [120, '1 moyenne'], [1000, '≈ 7 bananes', 1.8]),
  f('pomme', 'Pomme', 'fruits_legumes', [52, 0.3, 14, 0.2, 2.4], [180, '1 moyenne'], [1360, 'sac 3 lb', 5]),
  f('orange', 'Orange', 'fruits_legumes', [47, 0.9, 12, 0.1, 2.4], [140, '1 moyenne'], [1360, 'sac 3 lb', 5]),
  f('petits_fruits_surg', 'Petits fruits surgelés', 'surgeles', [50, 0.7, 12, 0.3, 3], [125, '1 tasse'], [1500, 'sac 1,5 kg', 9]),
  f('brocoli', 'Brocoli', 'fruits_legumes', [35, 2.4, 7, 0.4, 3.3], [100, '1 tasse'], [500, '1 tête', 3]),
  f('carotte', 'Carottes', 'fruits_legumes', [41, 0.9, 10, 0.2, 2.8], [80, '1 moyenne'], [1360, 'sac 3 lb', 3]),
  f('legumes_surg', 'Légumes surgelés (mélange)', 'surgeles', [60, 2.5, 11, 0.5, 3.5], [150, '1 tasse'], [1750, 'sac 1,75 kg', 6]),
  f('epinards', 'Épinards / laitue', 'fruits_legumes', [23, 2.9, 3.6, 0.4, 2.2], [60, '2 tasses'], [312, 'boîte 312 g', 4.5]),
  f('poivron', 'Poivron', 'fruits_legumes', [31, 1, 6, 0.3, 2.1], [120, '1 poivron'], [480, '3 poivrons', 4.5]),
  f('tomate', 'Tomate', 'fruits_legumes', [18, 0.9, 3.9, 0.2, 1.2], [120, '1 moyenne'], [680, '≈ 5 tomates', 3.5]),
  f('avocat', 'Avocat', 'fruits_legumes', [160, 2, 9, 15, 7], [75, '½ avocat'], [400, '2 avocats', 3]),
  // Boissons
  f('pepsi', 'Boisson gazeuse (cola)', 'boissons', [42, 0, 11, 0, 0], [355, '1 canette'], [4260, '12 canettes', 7.5]),
  f('cola_diete', 'Boisson gazeuse diète / zéro', 'boissons', [0, 0, 0, 0, 0], [355, '1 canette'], [4260, '12 canettes', 7.5]),
  f('jus_orange', "Jus d'orange", 'boissons', [45, 0.7, 10, 0.2, 0.2], [250, '1 tasse'], [1750, '1,75 L', 4.5]),
  f('eau_petillante', 'Eau pétillante', 'boissons', [0, 0, 0, 0, 0], [355, '1 canette'], [4260, '12 canettes', 6]),
];


/** Nutriments détaillés pour 100 g : sucres, sat., trans (g) ; cholestérol, sodium, K, Ca, Fe, Mg, vit. C (mg) ; vit. D (µg). FCÉN / USDA, arrondis. */
const MICROS: Record<string, [number, number, number, number, number, number, number, number, number, number, number]> = {
  poulet_poitrine: [0, 1.0, 0, 85, 74, 256, 15, 1.0, 29, 0, 0.1],
  poulet_cuisse: [0, 3.0, 0.1, 130, 95, 240, 12, 1.2, 23, 0, 0.2],
  boeuf_hache: [0, 6.2, 0.9, 90, 75, 320, 20, 2.6, 21, 0, 0.1],
  dinde_hachee: [0, 2.7, 0.1, 100, 85, 290, 25, 1.4, 27, 0, 0.3],
  porc_longe: [0, 2.5, 0, 80, 55, 390, 20, 0.9, 28, 0, 0.6],
  thon_conserve: [0, 0.2, 0, 35, 250, 240, 12, 1.3, 27, 0, 1.2],
  saumon: [0, 2.5, 0, 60, 60, 380, 12, 0.5, 30, 0, 11],
  oeuf: [0.4, 3.1, 0, 370, 140, 140, 56, 1.8, 12, 0, 2.0],
  jambon: [1.5, 1.2, 0, 50, 1100, 290, 8, 0.8, 20, 0, 0.5],
  lait: [5.0, 1.2, 0.1, 8, 45, 150, 120, 0.03, 11, 0, 1.0],
  yogourt_grec: [3.6, 1.0, 0, 5, 36, 140, 110, 0.1, 11, 0, 0],
  fromage_cheddar: [0.5, 19, 1.0, 100, 650, 75, 710, 0.2, 27, 0, 0.6],
  cottage: [3.5, 1.4, 0, 12, 360, 100, 80, 0.1, 8, 0, 0],
  lait_choco: [10, 0.6, 0, 5, 60, 170, 120, 0.3, 14, 0, 1.0],
  pain_ble: [5, 0.6, 0, 0, 450, 250, 150, 2.5, 75, 0, 0],
  tortilla: [3, 3, 0, 0, 600, 120, 120, 3.0, 20, 0, 0],
  bagel: [6, 0.3, 0, 0, 450, 100, 20, 3.5, 25, 0, 0],
  riz: [0, 0.1, 0, 0, 1, 35, 10, 0.2, 12, 0, 0],
  pates: [0.6, 0.2, 0, 0, 1, 45, 7, 0.5, 18, 0, 0],
  avoine: [1, 1.2, 0, 0, 5, 360, 50, 4.5, 140, 0, 0],
  beurre_arachide: [6, 8, 0, 0, 10, 650, 45, 1.8, 170, 0, 0],
  haricots_noirs: [0.3, 0.1, 0, 0, 240, 360, 35, 2.0, 50, 0, 0],
  lentilles: [1.5, 0.1, 0, 0, 230, 300, 20, 2.8, 30, 1, 0],
  sauce_tomate: [6, 0.2, 0, 0, 420, 330, 20, 0.8, 18, 5, 0],
  huile_olive: [0, 14, 0, 0, 2, 1, 1, 0.6, 0, 0, 0],
  amandes: [4.4, 3.8, 0, 0, 1, 730, 270, 3.7, 270, 0, 0],
  patate_douce: [6.5, 0, 0, 0, 36, 475, 38, 0.7, 27, 20, 0],
  pomme_terre: [0.9, 0, 0, 0, 5, 380, 5, 0.3, 22, 13, 0],
  whey: [5, 3, 0, 150, 200, 500, 400, 1.0, 100, 0, 0],
  barre_granola: [25, 3, 0, 0, 280, 250, 50, 2.5, 70, 0, 0],
  banane: [12, 0.1, 0, 0, 1, 360, 5, 0.3, 27, 9, 0],
  pomme: [10, 0, 0, 0, 1, 107, 6, 0.1, 5, 5, 0],
  orange: [9, 0, 0, 0, 0, 180, 40, 0.1, 10, 53, 0],
  petits_fruits_surg: [7, 0, 0, 0, 1, 80, 10, 0.3, 8, 10, 0],
  brocoli: [1.7, 0, 0, 0, 33, 316, 47, 0.7, 21, 89, 0],
  carotte: [4.7, 0, 0, 0, 69, 320, 33, 0.3, 12, 6, 0],
  legumes_surg: [3.5, 0.1, 0, 0, 50, 200, 30, 0.8, 20, 10, 0],
  epinards: [0.4, 0.1, 0, 0, 79, 558, 99, 2.7, 79, 28, 0],
  poivron: [4, 0, 0, 0, 3, 210, 10, 0.4, 12, 128, 0],
  tomate: [2.6, 0, 0, 0, 5, 237, 10, 0.3, 11, 14, 0],
  avocat: [0.7, 2.1, 0, 0, 7, 485, 12, 0.6, 29, 10, 0],
  pepsi: [11, 0, 0, 0, 4, 2, 2, 0.1, 0, 0, 0],
  cola_diete: [0, 0, 0, 0, 12, 10, 1, 0, 0, 0, 0],
  jus_orange: [8.5, 0, 0, 0, 1, 200, 11, 0.2, 11, 50, 0],
  eau_petillante: [0, 0, 0, 0, 5, 0, 5, 0, 1, 0, 0],
};

for (const food of FOODS) {
  const m = MICROS[food.id];
  if (!m) continue;
  const [sugar, satFat, transFat, cholesterol, sodium, potassium, calcium, iron, magnesium, vitC, vitD] = m;
  Object.assign(food.per100, { sugar, satFat, transFat, cholesterol, sodium, potassium, calcium, iron, magnesium, vitC, vitD });
}

export const FOOD_BY_ID: Record<string, Food> = Object.fromEntries(FOODS.map((x) => [x.id, x]));

/** Exclut tout aliment dont le nom contient une allergie déclarée (texte libre, séparé par des virgules). */
export function allergyTerms(allergies: string): string[] {
  return allergies
    .split(/[,;/]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 3);
}

export function isAllowed(name: string, terms: string[]): boolean {
  const n = name.toLowerCase();
  return !terms.some((t) => n.includes(t));
}

export function macrosFor(food: Food, grams: number): Macros {
  const k = grams / 100;
  const m = food.per100;
  return { kcal: m.kcal * k, protein: m.protein * k, carbs: m.carbs * k, fat: m.fat * k, fiber: m.fiber * k };
}

export function costFor(food: Food, grams: number, priceOverride?: number): number {
  const price = priceOverride ?? food.pack.price;
  return (price * grams) / food.pack.g;
}
