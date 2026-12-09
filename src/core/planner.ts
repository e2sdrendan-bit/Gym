import { addMacros, roundMacros, scaleMacros, ZERO, type Macros } from './nutrition';
import { FOOD_BY_ID, isAllowed, costFor, CAT_LABELS, type Food, type GroceryCat } from '../data/foods';
import { RECIPES, RECIPE_BY_ID, type MealSlot, type Recipe } from '../data/recipes';

export const PLAN_SLOTS: MealSlot[] = ['dejeuner', 'diner', 'collation', 'souper'];

export interface PlanSettings {
  /** Nombre de soupers par semaine cuisinés à la maison par quelqu'un d'autre (0–7). */
  homeSuppers: number;
  /** Multiplicateur de portion (1 = recette de base). */
  scale: number;
  /** Budget épicerie hebdomadaire maximum, $ CA. */
  budgetWeek: number;
}

export const DEFAULT_PLAN_SETTINGS: PlanSettings = { homeSuppers: 5, scale: 1.25, budgetWeek: 200 };

export interface WeekPlan {
  weekStart: string; // lundi, AAAA-MM-JJ
  /** days[0..6][slot] = id de recette */
  days: Record<MealSlot, string>[];
  settings: PlanSettings;
}

export type PriceMap = Record<string, number>;
export type FoodLookup = (id: string) => Food | undefined;

const defaultLookup: FoodLookup = (id) => FOOD_BY_ID[id];

export function recipeAllowed(r: Recipe, terms: string[], lookup: FoodLookup = defaultLookup): boolean {
  if (!isAllowed(r.name, terms)) return false;
  return r.ingredients.every((i) => {
    const f = lookup(i.foodId);
    return f ? isAllowed(f.name, terms) : true;
  });
}

export function recipeMacros(r: Recipe, scale = 1, lookup: FoodLookup = defaultLookup): Macros {
  if (r.external) return scaleMacros({ kcal: 750, protein: 40, carbs: 75, fat: 28, fiber: 6 }, scale);
  let m = ZERO;
  for (const i of r.ingredients) {
    const f = lookup(i.foodId);
    if (!f) continue;
    const k = (i.g * scale) / 100;
    m = addMacros(m, scaleMacros(f.per100, k));
  }
  return m;
}

/** Coût des ingrédients réellement utilisés (pas du format acheté). */
export function recipeCost(r: Recipe, scale = 1, prices: PriceMap = {}, lookup: FoodLookup = defaultLookup): number {
  let c = 0;
  for (const i of r.ingredients) {
    const f = lookup(i.foodId);
    if (f) c += costFor(f, i.g * scale, prices[f.id]);
  }
  return c;
}

export function candidates(slot: MealSlot, terms: string[], lookup: FoodLookup = defaultLookup): Recipe[] {
  return RECIPES.filter((r) => r.slots.includes(slot) && !r.external && recipeAllowed(r, terms, lookup));
}

/**
 * Semaine type : rotation des recettes (variété), soupers maison selon le réglage,
 * puis remplacements par des options moins chères si le budget est dépassé.
 */
export function generateWeek(weekStart: string, terms: string[], settings: PlanSettings, seed = 0, prices: PriceMap = {}): WeekPlan {
  const pools = Object.fromEntries(PLAN_SLOTS.map((s) => [s, candidates(s, terms)])) as Record<MealSlot, Recipe[]>;
  // Peu de recettes différentes par semaine (2 par créneau) : liste d'épicerie courte, meal prep simple.
  // La variété vient d'une semaine à l'autre (seed).
  const picks = {} as Record<MealSlot, Recipe[]>;
  for (const s of PLAN_SLOTS) {
    const pool = pools[s];
    picks[s] = pool.length ? [pool[seed % pool.length], pool[(seed + 1) % pool.length]] : [];
  }
  const days: Record<MealSlot, string>[] = [];
  for (let d = 0; d < 7; d++) {
    const day = {} as Record<MealSlot, string>;
    for (const s of PLAN_SLOTS) {
      if (s === 'souper' && d < settings.homeSuppers) {
        day[s] = 'souper_maison';
        continue;
      }
      const pk = picks[s];
      // Dîners : 2 blocs de meal prep (lun–mer, jeu–dim) ; autres créneaux en alternance.
      const idx = s === 'diner' ? (d < 3 ? 0 : 1) : d % 2;
      day[s] = pk.length ? pk[idx % pk.length].id : s === 'souper' ? 'souper_maison' : '';
    }
    days.push(day);
  }
  let plan: WeekPlan = { weekStart, days, settings };
  // Ajustement budget : remplace la recette la plus chère par l'option la moins chère du même créneau.
  const over = (p: WeekPlan) => {
    const l = groceryList(p, prices);
    return l.total > settings.budgetWeek || l.checkout > settings.budgetWeek;
  };
  // Remplacement glouton : à chaque tour, le changement de recette qui fait le plus baisser la facture.
  const bill = (p: WeekPlan) => {
    const l = groceryList(p, prices);
    return Math.max(l.total, l.checkout);
  };
  for (let guard = 0; guard < 10 && over(plan); guard++) {
    let best: { plan: WeekPlan; bill: number } | null = null;
    const used = new Set(plan.days.flatMap((d) => PLAN_SLOTS.map((s) => `${s}|${d[s]}`)));
    for (const key of used) {
      const [s, id] = key.split('|') as [MealSlot, string];
      if (RECIPE_BY_ID[id]?.external) continue;
      for (const alt of pools[s]) {
        if (alt.id === id) continue;
        const cand = { ...plan, days: plan.days.map((day) => (day[s] === id ? { ...day, [s]: alt.id } : day)) };
        const b2 = bill(cand);
        if (!best || b2 < best.bill) best = { plan: cand, bill: b2 };
      }
    }
    if (!best || best.bill >= bill(plan)) break;
    plan = best.plan;
  }
  return plan;
}

export function setMeal(plan: WeekPlan, day: number, slot: MealSlot, recipeId: string): WeekPlan {
  const days = plan.days.map((d, i) => (i === day ? { ...d, [slot]: recipeId } : d));
  return { ...plan, days };
}

/** Remplacement en 1 tap : recette suivante permise pour ce créneau. */
export function swapMeal(plan: WeekPlan, day: number, slot: MealSlot, terms: string[]): WeekPlan {
  const pool = candidates(slot, terms);
  const ids = slot === 'souper' ? ['souper_maison', ...pool.map((r) => r.id)] : pool.map((r) => r.id);
  if (!ids.length) return plan;
  const idx = ids.indexOf(plan.days[day][slot]);
  return setMeal(plan, day, slot, ids[(idx + 1) % ids.length]);
}

export function dayMacros(plan: WeekPlan, day: number): Macros {
  let m = ZERO;
  for (const s of PLAN_SLOTS) {
    const r = RECIPE_BY_ID[plan.days[day][s]];
    if (r) m = addMacros(m, recipeMacros(r, plan.settings.scale));
  }
  return roundMacros(m);
}

export interface GroceryItem {
  food: Food;
  grams: number;
  packs: number;
  /** Prix des formats à acheter. */
  cost: number;
  /** Coût de la quantité réellement consommée cette semaine. */
  used: number;
}

export interface GroceryList {
  groups: { cat: GroceryCat; label: string; items: GroceryItem[] }[];
  /** Coût de ce qui est consommé dans la semaine (moyenne à long terme, comparé au budget). */
  total: number;
  /** À la caisse : formats complets à acheter (sans ce qui est déjà à la maison). */
  checkout: number;
}

/**
 * Liste d'épicerie : quantités totales arrondies au format acheté.
 * `have` = aliments déjà à la maison (exclus du total).
 */
export function groceryList(plan: WeekPlan, prices: PriceMap = {}, have: Set<string> = new Set(), lookup: FoodLookup = defaultLookup): GroceryList {
  const grams = new Map<string, number>();
  for (const day of plan.days) {
    for (const s of PLAN_SLOTS) {
      const r = RECIPE_BY_ID[day[s]];
      if (!r) continue;
      for (const i of r.ingredients) grams.set(i.foodId, (grams.get(i.foodId) ?? 0) + i.g * plan.settings.scale);
    }
  }
  const byCat = new Map<GroceryCat, GroceryItem[]>();
  let total = 0;
  let checkout = 0;
  for (const [id, g] of grams) {
    const food = lookup(id);
    if (!food) continue;
    const packs = Math.max(1, Math.ceil(g / food.pack.g - 0.05));
    const cost = packs * (prices[id] ?? food.pack.price);
    const used = costFor(food, g, prices[id]);
    total += used;
    if (!have.has(id)) checkout += cost;
    const arr = byCat.get(food.cat) ?? [];
    arr.push({ food, grams: Math.round(g), packs, cost, used });
    byCat.set(food.cat, arr);
  }
  const groups = (Object.keys(CAT_LABELS) as GroceryCat[])
    .filter((c) => byCat.has(c))
    .map((cat) => ({ cat, label: CAT_LABELS[cat], items: byCat.get(cat)!.sort((a, b) => a.food.name.localeCompare(b.food.name, 'fr')) }));
  return { groups, total: Math.round(total * 100) / 100, checkout: Math.round(checkout * 100) / 100 };
}

/** Alternatives moins chères connues (même rôle dans la recette). */
export const CHEAPER: Record<string, string> = {
  poulet_poitrine: 'poulet_cuisse',
  saumon: 'thon_conserve',
  boeuf_hache: 'lentilles',
  yogourt_grec: 'cottage',
  amandes: 'beurre_arachide',
  epinards: 'carotte',
  jus_orange: 'orange',
  pepsi: 'eau_petillante',
};
