/**
 * Nutrition : repères estimés, lecture d'étiquette, estimation d'assiette.
 * Tout est une ESTIMATION : la vraie référence reste la tendance du poids.
 */

/** Nutriments détaillés (facultatifs : pas toujours connus). */
export interface Micros {
  sugar?: number; // g (sucres totaux)
  satFat?: number; // g
  transFat?: number; // g
  cholesterol?: number; // mg
  sodium?: number; // mg
  potassium?: number; // mg
  calcium?: number; // mg
  iron?: number; // mg
  magnesium?: number; // mg
  vitC?: number; // mg
  vitD?: number; // µg
}

export interface Macros extends Micros {
  kcal: number;
  protein: number; // g
  carbs: number; // g
  fat: number; // g
  fiber: number; // g
}

export type MicroKey = keyof Micros;
export const MICRO_KEYS: MicroKey[] = ['sugar', 'satFat', 'transFat', 'cholesterol', 'sodium', 'potassium', 'calcium', 'iron', 'magnesium', 'vitC', 'vitD'];
const CORE = ['kcal', 'protein', 'carbs', 'fat', 'fiber'] as const;

export const MICRO_INFO: Record<MicroKey, { label: string; unit: string; dec: number }> = {
  sugar: { label: 'Sucres', unit: 'g', dec: 0 },
  satFat: { label: 'Gras saturés', unit: 'g', dec: 1 },
  transFat: { label: 'Gras trans', unit: 'g', dec: 1 },
  cholesterol: { label: 'Cholestérol', unit: 'mg', dec: 0 },
  sodium: { label: 'Sodium', unit: 'mg', dec: 0 },
  potassium: { label: 'Potassium', unit: 'mg', dec: 0 },
  calcium: { label: 'Calcium', unit: 'mg', dec: 0 },
  iron: { label: 'Fer', unit: 'mg', dec: 1 },
  magnesium: { label: 'Magnésium', unit: 'mg', dec: 0 },
  vitC: { label: 'Vitamine C', unit: 'mg', dec: 0 },
  vitD: { label: 'Vitamine D', unit: 'µg', dec: 1 },
};

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

/** Additionne ; un nutriment détaillé est gardé dès qu'un des deux le connaît. */
export function addMacros(a: Macros, b: Macros): Macros {
  const out: Macros = { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat, fiber: a.fiber + b.fiber };
  for (const k of MICRO_KEYS) if (a[k] !== undefined || b[k] !== undefined) out[k] = (a[k] ?? 0) + (b[k] ?? 0);
  return out;
}

export function scaleMacros(m: Macros, factor: number): Macros {
  const out = { ...m };
  for (const k of CORE) out[k] = m[k] * factor;
  for (const k of MICRO_KEYS) if (m[k] !== undefined) out[k] = m[k]! * factor;
  return out;
}

export function roundMacros(m: Macros): Macros {
  const out: Macros = { kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat), fiber: Math.round(m.fiber) };
  for (const k of MICRO_KEYS) if (m[k] !== undefined) out[k] = Math.round(m[k]! * 10 ** MICRO_INFO[k].dec) / 10 ** MICRO_INFO[k].dec;
  return out;
}

/** Repères quotidiens (Apports nutritionnels de référence, Santé Canada / NASEM 2019). */
export interface MicroRef {
  kind: 'besoin' | 'limite' | 'info';
  value: number;
  note: string;
}

export function microRefs(age: number | null, kcal: number): Record<MicroKey, MicroRef> {
  const teen = age !== null && age < 19; // groupe 14–18 ans
  const k = kcal || 2600;
  return {
    sugar: { kind: 'limite', value: 100, note: '100 g = valeur quotidienne des étiquettes. L’OMS conseille surtout de limiter les sucres ajoutés (boissons sucrées en premier).' },
    satFat: { kind: 'limite', value: Math.round((k * 0.1) / 9), note: 'Moins de 10 % des calories (Guide alimentaire canadien).' },
    transFat: { kind: 'limite', value: 2, note: 'Le moins possible ; interdits dans les huiles partiellement hydrogénées au Canada depuis 2018.' },
    cholesterol: { kind: 'info', value: 300, note: 'Pas de limite officielle ; l’effet du cholestérol alimentaire est faible chez la plupart des gens.' },
    sodium: { kind: 'limite', value: 2300, note: 'Apport à ne pas dépasser pour réduire le risque chronique (NASEM 2019).' },
    potassium: { kind: 'besoin', value: teen ? 3000 : 3400, note: 'Fruits, légumes, pommes de terre, légumineuses, lait.' },
    calcium: { kind: 'besoin', value: teen ? 1300 : 1000, note: 'Lait, yogourt, fromage, boissons enrichies.' },
    iron: { kind: 'besoin', value: teen ? 11 : 8, note: 'Viande rouge, légumineuses, céréales enrichies (+ vitamine C pour l’absorber).' },
    magnesium: { kind: 'besoin', value: teen ? 410 : 400, note: 'Noix, grains entiers, légumineuses, légumes verts.' },
    vitC: { kind: 'besoin', value: teen ? 75 : 90, note: 'Agrumes, poivrons, brocoli, petits fruits.' },
    vitD: { kind: 'besoin', value: 15, note: '600 UI. Difficile à atteindre par l’alimentation l’hiver au Québec (voir Suppléments).' },
  };
}

export interface Targets {
  kcalLow: number;
  kcalHigh: number;
  protein: number; // g, cible
  proteinMax: number; // g, au-delà bénéfice incertain
  fiber: number; // g
  waterMl: number;
}

/**
 * Mifflin-St Jeor (1990) × facteur d'activité 1,6–1,8 (travail debout + muscu),
 * + léger surplus (≈ +5 à +10 %) pour l'hypertrophie chez un débutant (Iraki 2019).
 * Protéines 1,6 g/kg (Morton 2018), plafond utile ≈ 2,2 g/kg. Fibres 14 g / 1000 kcal (IOM).
 */
export function computeTargets(p: { weightKg?: number; heightCm?: number; age?: number | null; sex?: 'h' | 'f' }): Targets | null {
  if (!p.weightKg || !p.heightCm || p.age == null) return null;
  const s = p.sex === 'f' ? -161 : 5;
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + s;
  const r50 = (x: number) => Math.round(x / 50) * 50;
  const kcalLow = r50(bmr * 1.6 * 1.05);
  const kcalHigh = r50(bmr * 1.8 * 1.1);
  return {
    kcalLow,
    kcalHigh,
    protein: Math.round(p.weightKg * 1.6),
    proteinMax: Math.round(p.weightKg * 2.2),
    fiber: Math.round((((kcalLow + kcalHigh) / 2) * 14) / 1000),
    waterMl: Math.round((p.weightKg * 35) / 250) * 250,
  };
}

// ---------- lecture d'étiquette (Valeur nutritive / Nutrition Facts) ----------

export interface LabelValues extends Macros {
  servingG?: number; // portion en g ou mL
  servingText?: string;
  sugar?: number;
  sodiumMg?: number;
  /** Nombre de valeurs trouvées (0–6) : indice de fiabilité de la lecture. */
  found: number;
}

/** Corrige les confusions OCR classiques dans les nombres (O→0, l/I→1, virgule décimale). */
function num(s: string): number {
  const cleaned = s.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(',', '.');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

const NUM = '([0-9OolI|]+(?:[.,][0-9]+)?)';

function findValue(text: string, labels: string[], unit: 'g' | 'mg' | '' = 'g'): number | undefined {
  for (const label of labels) {
    // Le libellé, puis du texte court (ex. « / Lipides »), puis le nombre et l'unité.
    const re = new RegExp(`${label}[^0-9OolI|\\n]{0,40}?${NUM}\\s*${unit === 'mg' ? 'm\\s*g' : unit === 'g' ? 'g' : ''}`, 'i');
    const m = text.match(re);
    if (m) {
      const v = num(m[1]);
      if (Number.isFinite(v)) return v;
    }
  }
  return undefined;
}

export function parseLabel(raw: string): LabelValues {
  const text = raw.replace(/\r/g, '').replace(/[ \t]+/g, ' ');
  const kcal = findValue(text, ['calories', 'calorie', 'énergie', 'energie', 'energy'], '');
  // Lipides : éviter « lipides saturés » et « trans » qui suivent.
  const fat = findValue(text, ['(?:total\\s+)?fat\\s*/\\s*lipides', 'lipides\\s*/\\s*fat', '(?<!saturated |sat\\. )fat(?! *saturated)', 'lipides(?! *saturés)']);
  const carbs = findValue(text, ['carbohydrates?\\s*/\\s*glucides', 'glucides\\s*/\\s*carbohydrates?', 'carbohydrates?', 'glucides']);
  const fiber = findValue(text, ['fib(?:re|er)s?\\s*/\\s*fibres', 'fibres?\\s*/\\s*fib(?:re|er)', 'fib(?:re|er)s?', 'fibres']);
  const sugar = findValue(text, ['sugars?\\s*/\\s*sucres', 'sucres\\s*/\\s*sugars?', 'sugars?', 'sucres']);
  const protein = findValue(text, ['proteins?\\s*/\\s*prot[ée]ines', 'prot[ée]ines\\s*/\\s*proteins?', 'proteins?', 'prot[ée]ines']);
  const sodiumMg = findValue(text, ['sodium'], 'mg');
  const satFat = findValue(text, ['saturated\\s*/\\s*satur[ée]s', 'satur[ée]s\\s*/\\s*saturated', 'saturated', 'satur[ée]s']);
  const transFat = findValue(text, ['trans\\s*/\\s*trans', '\\btrans']);
  const cholesterol = findValue(text, ['cholest[ée]rol'], 'mg');
  const potassium = findValue(text, ['potassium'], 'mg');
  const calcium = findValue(text, ['calcium'], 'mg');
  const iron = findValue(text, ['iron\\s*/\\s*fer', 'fer\\s*/\\s*iron', 'iron', '\\bfer\\b'], 'mg');

  let servingG: number | undefined;
  let servingText: string | undefined;
  const serv = text.match(new RegExp(`(?:per|pour)\\s+([^\\n]{0,40}?)\\(?\\s*${NUM}\\s*(g|ml)\\b\\s*\\)?`, 'i'));
  if (serv) {
    servingG = num(serv[2]);
    servingText = serv[0].trim();
  }

  const vals = [kcal, fat, carbs, fiber, protein, sodiumMg];
  const found = vals.filter((v) => v !== undefined).length;
  let k = kcal ?? 0;
  // Sanity : calories manquantes mais macros présentes → 4/4/9.
  if (kcal === undefined && (protein || carbs || fat)) k = 4 * (protein ?? 0) + 4 * (carbs ?? 0) + 9 * (fat ?? 0);
  return {
    kcal: k,
    protein: protein ?? 0,
    carbs: carbs ?? 0,
    fat: fat ?? 0,
    fiber: fiber ?? 0,
    sugar,
    sodiumMg,
    sodium: sodiumMg,
    satFat,
    transFat,
    cholesterol,
    potassium,
    calcium,
    iron,
    servingG,
    servingText,
    found,
  };
}

/** Vérifie la cohérence calories ↔ macros (Atwater). Retourne l'écart relatif. */
export function atwaterGap(m: Macros): number {
  const est = 4 * m.protein + 4 * m.carbs + 9 * m.fat;
  if (!m.kcal || !est) return 0;
  return Math.abs(est - m.kcal) / m.kcal;
}

// ---------- estimation d'assiette (sans IA) ----------

export type PlateKind = 'equilibre' | 'pates' | 'riz_sauté' | 'burger_frites' | 'pizza' | 'sandwich' | 'salade_repas' | 'poutine' | 'dejeuner' | 'collation';
export type PlateSize = 'petite' | 'moyenne' | 'grosse';

/** Valeurs moyennes pour une portion « moyenne » (estimations grossières, ±30 %). */
export const PLATES: Record<PlateKind, { label: string; m: Macros }> = {
  equilibre: { label: 'Assiette viande/poisson + féculent + légumes', m: { kcal: 650, protein: 40, carbs: 65, fat: 22, fiber: 7, sugar: 6, satFat: 6, sodium: 700, potassium: 1000 } },
  pates: { label: 'Pâtes en sauce', m: { kcal: 750, protein: 28, carbs: 100, fat: 24, fiber: 7, sugar: 12, satFat: 9, sodium: 1100, potassium: 800 } },
  riz_sauté: { label: 'Riz / sauté / bol', m: { kcal: 700, protein: 30, carbs: 90, fat: 22, fiber: 5, sugar: 12, satFat: 5, sodium: 1400, potassium: 600 } },
  burger_frites: { label: 'Burger + frites', m: { kcal: 1100, protein: 35, carbs: 105, fat: 58, fiber: 7, sugar: 12, satFat: 16, transFat: 1, sodium: 1700, potassium: 1100 } },
  pizza: { label: 'Pizza (3 pointes moyennes)', m: { kcal: 850, protein: 36, carbs: 96, fat: 34, fiber: 5, sugar: 10, satFat: 15, sodium: 1900, potassium: 550 } },
  sandwich: { label: 'Sandwich / sous-marin / wrap', m: { kcal: 600, protein: 30, carbs: 62, fat: 22, fiber: 5, sugar: 8, satFat: 7, sodium: 1500, potassium: 600 } },
  salade_repas: { label: 'Salade-repas avec protéine', m: { kcal: 500, protein: 32, carbs: 25, fat: 30, fiber: 7, sugar: 8, satFat: 6, sodium: 900, potassium: 900 } },
  poutine: { label: 'Poutine (régulière)', m: { kcal: 950, protein: 28, carbs: 95, fat: 50, fiber: 7, sugar: 4, satFat: 20, sodium: 2000, potassium: 1300 } },
  dejeuner: { label: 'Déjeuner œufs + rôties', m: { kcal: 550, protein: 26, carbs: 45, fat: 28, fiber: 4, sugar: 6, satFat: 9, cholesterol: 380, sodium: 900, potassium: 400 } },
  collation: { label: 'Collation (barre, muffin, chips…)', m: { kcal: 250, protein: 5, carbs: 30, fat: 12, fiber: 2, sugar: 15, satFat: 4, sodium: 250, potassium: 150 } },
};

export const SIZE_FACTOR: Record<PlateSize, number> = { petite: 0.7, moyenne: 1, grosse: 1.4 };

export function estimatePlate(kind: PlateKind, size: PlateSize): Macros {
  return roundMacros(scaleMacros(PLATES[kind].m, SIZE_FACTOR[size]));
}

/** Somme du jour vs repères : messages neutres, jamais culpabilisants. */
export function dayFeedback(total: Macros, t: Targets | null): string[] {
  const out: string[] = [];
  if (total.sodium !== undefined && total.sodium > 2300) out.push(`Sodium ≈ ${Math.round(total.sodium)} mg (limite 2300) : souvent les plats préparés, charcuteries et fast-food.`);
  if (total.sugar !== undefined && total.sugar > 100) out.push(`Sucres ≈ ${Math.round(total.sugar)} g : les boissons sucrées sont la source la plus facile à couper.`);
  if (!t) return out;
  if (total.protein >= t.protein) out.push('Protéines : objectif atteint.');
  else if (total.kcal > 0) out.push(`Protéines : encore ≈ ${Math.round(t.protein - total.protein)} g pour atteindre le repère.`);
  if (total.kcal > 0 && total.fiber < t.fiber / 2) out.push('Fibres basses : un fruit ou des légumes au prochain repas.');
  return out;
}
