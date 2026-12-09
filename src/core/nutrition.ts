/**
 * Nutrition : repères estimés, lecture d'étiquette, estimation d'assiette.
 * Tout est une ESTIMATION : la vraie référence reste la tendance du poids.
 */

export interface Macros {
  kcal: number;
  protein: number; // g
  carbs: number; // g
  fat: number; // g
  fiber: number; // g
}

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

export function addMacros(a: Macros, b: Macros): Macros {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat, fiber: a.fiber + b.fiber };
}

export function scaleMacros(m: Macros, factor: number): Macros {
  return { kcal: m.kcal * factor, protein: m.protein * factor, carbs: m.carbs * factor, fat: m.fat * factor, fiber: m.fiber * factor };
}

export function roundMacros(m: Macros): Macros {
  return { kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat), fiber: Math.round(m.fiber) };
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
  equilibre: { label: 'Assiette viande/poisson + féculent + légumes', m: { kcal: 650, protein: 40, carbs: 65, fat: 22, fiber: 7 } },
  pates: { label: 'Pâtes en sauce', m: { kcal: 750, protein: 28, carbs: 100, fat: 24, fiber: 7 } },
  riz_sauté: { label: 'Riz / sauté / bol', m: { kcal: 700, protein: 30, carbs: 90, fat: 22, fiber: 5 } },
  burger_frites: { label: 'Burger + frites', m: { kcal: 1100, protein: 35, carbs: 105, fat: 58, fiber: 7 } },
  pizza: { label: 'Pizza (3 pointes moyennes)', m: { kcal: 850, protein: 36, carbs: 96, fat: 34, fiber: 5 } },
  sandwich: { label: 'Sandwich / sous-marin / wrap', m: { kcal: 600, protein: 30, carbs: 62, fat: 22, fiber: 5 } },
  salade_repas: { label: 'Salade-repas avec protéine', m: { kcal: 500, protein: 32, carbs: 25, fat: 30, fiber: 7 } },
  poutine: { label: 'Poutine (régulière)', m: { kcal: 950, protein: 28, carbs: 95, fat: 50, fiber: 7 } },
  dejeuner: { label: 'Déjeuner œufs + rôties', m: { kcal: 550, protein: 26, carbs: 45, fat: 28, fiber: 4 } },
  collation: { label: 'Collation (barre, muffin, chips…)', m: { kcal: 250, protein: 5, carbs: 30, fat: 12, fiber: 2 } },
};

export const SIZE_FACTOR: Record<PlateSize, number> = { petite: 0.7, moyenne: 1, grosse: 1.4 };

export function estimatePlate(kind: PlateKind, size: PlateSize): Macros {
  return roundMacros(scaleMacros(PLATES[kind].m, SIZE_FACTOR[size]));
}

/** Somme du jour vs repères : messages neutres, jamais culpabilisants. */
export function dayFeedback(total: Macros, t: Targets | null): string[] {
  const out: string[] = [];
  if (!t) return out;
  if (total.protein >= t.protein) out.push('Protéines : objectif atteint.');
  else if (total.kcal > 0) out.push(`Protéines : encore ≈ ${Math.round(t.protein - total.protein)} g pour atteindre le repère.`);
  if (total.kcal > 0 && total.fiber < t.fiber / 2) out.push('Fibres basses : un fruit ou des légumes au prochain repas.');
  return out;
}
