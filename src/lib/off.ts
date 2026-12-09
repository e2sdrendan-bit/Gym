/**
 * Open Food Facts : base ouverte et gratuite. Seul le numéro de code-barres est envoyé.
 * https://openfoodfacts.github.io/openfoodfacts-server/api/
 */
import type { Macros } from '../core/nutrition';

export interface OffProduct {
  name: string;
  per100: Macros;
  servingG?: number;
  complete: boolean;
}

export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<OffProduct | null> {
  const fields = 'product_name,product_name_fr,brands,nutriments,serving_quantity';
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${fields}`, { signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts indisponible (${res.status})`);
  const j = await res.json();
  if (j.status !== 1 || !j.product) return null;
  return parseOff(j.product);
}

export function parseOff(p: Record<string, unknown>): OffProduct {
  const n = (p.nutriments ?? {}) as Record<string, number | string | undefined>;
  const v = (k: string) => {
    const x = Number(n[k]);
    return Number.isFinite(x) ? x : undefined;
  };
  const kcal = v('energy-kcal_100g') ?? (v('energy_100g') !== undefined ? v('energy_100g')! / 4.184 : undefined);
  const per100: Macros = {
    kcal: Math.round(kcal ?? 0),
    protein: v('proteins_100g') ?? 0,
    carbs: v('carbohydrates_100g') ?? 0,
    fat: v('fat_100g') ?? 0,
    fiber: v('fiber_100g') ?? 0,
  };
  // Open Food Facts stocke les minéraux en grammes : conversion en mg (µg pour la vitamine D).
  const g = (k: string, f = 1) => (v(k) !== undefined ? Math.round(v(k)! * f * 100) / 100 : undefined);
  const micro = {
    sugar: g('sugars_100g'), satFat: g('saturated-fat_100g'), transFat: g('trans-fat_100g'),
    cholesterol: g('cholesterol_100g', 1000), sodium: g('sodium_100g', 1000), potassium: g('potassium_100g', 1000),
    calcium: g('calcium_100g', 1000), iron: g('iron_100g', 1000), magnesium: g('magnesium_100g', 1000),
    vitC: g('vitamin-c_100g', 1000), vitD: g('vitamin-d_100g', 1e6),
  };
  for (const [k, val] of Object.entries(micro)) if (val !== undefined) (per100 as unknown as Record<string, number>)[k] = val;
  const name = String(p.product_name_fr || p.product_name || 'Produit sans nom') + (p.brands ? ` (${String(p.brands).split(',')[0]})` : '');
  const sq = Number(p.serving_quantity);
  return { name, per100, servingG: Number.isFinite(sq) && sq > 0 ? sq : undefined, complete: kcal !== undefined && v('proteins_100g') !== undefined };
}
