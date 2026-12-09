import { db } from './repo';
import type { CustomFood, FoodLogEntry } from './schema';
import { MICRO_KEYS, addMacros, ZERO, type Macros } from '../core/nutrition';
import type { WeekPlan } from '../core/planner';
import { FOOD_BY_ID, FOODS, macrosFor, type Food } from '../data/foods';

const r1 = (x: number) => Math.round(x * 10) / 10;

export function cleanMacros(m: Macros): Macros {
  const c = (x: number, max: number) => (Number.isFinite(x) ? Math.min(Math.max(0, r1(x)), max) : 0);
  const out: Macros = { kcal: Math.round(c(m.kcal, 20000)), protein: c(m.protein, 2000), carbs: c(m.carbs, 5000), fat: c(m.fat, 2000), fiber: c(m.fiber, 500) };
  for (const k of MICRO_KEYS) {
    const v = m[k];
    if (v === undefined || v === null || (v as unknown) === '' || !Number.isFinite(Number(v))) continue;
    out[k] = c(Number(v), 100000);
  }
  return out;
}

// ---------- journal ----------

export async function logFood(e: Omit<FoodLogEntry, 'id' | 'time'> & { time?: string }): Promise<number> {
  const now = new Date();
  const time = e.time ?? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return db.foodLog.add({ ...e, time, macros: cleanMacros(e.macros) });
}

export async function updateLog(id: number, patch: Partial<FoodLogEntry>) {
  if (patch.macros) patch.macros = cleanMacros(patch.macros);
  await db.foodLog.update(id, patch);
}

export async function deleteLog(id: number) {
  await db.foodLog.delete(id);
}

export async function dayLog(date: string): Promise<FoodLogEntry[]> {
  return (await db.foodLog.where('date').equals(date).toArray()).sort((a, b) => a.time.localeCompare(b.time));
}

/** Derniers aliments différents (pour réajouter en 1 tap). */
export async function recentEntries(limit = 12): Promise<FoodLogEntry[]> {
  const all = await db.foodLog.orderBy('id').reverse().limit(200).toArray();
  const seen = new Set<string>();
  const out: FoodLogEntry[] = [];
  for (const e of all) {
    const k = `${e.name}|${e.grams ?? ''}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}

export async function favorites(): Promise<FoodLogEntry[]> {
  return ((await db.kv.get('foodFavorites'))?.value as FoodLogEntry[] | undefined) ?? [];
}

export async function toggleFavorite(e: FoodLogEntry): Promise<boolean> {
  const favs = await favorites();
  const k = (x: FoodLogEntry) => `${x.name}|${x.grams ?? ''}`;
  const idx = favs.findIndex((f) => k(f) === k(e));
  if (idx >= 0) favs.splice(idx, 1);
  else favs.unshift({ name: e.name, grams: e.grams, foodId: e.foodId, macros: e.macros, source: e.source, date: '', time: '' });
  await db.kv.put({ key: 'foodFavorites', value: favs.slice(0, 30) });
  return idx < 0;
}

export async function dailyTotals(from: string, to: string): Promise<Map<string, Macros>> {
  const rows = await db.foodLog.where('date').between(from, to, true, true).toArray();
  const out = new Map<string, Macros>();
  for (const r of rows) {
    out.set(r.date, addMacros(out.get(r.date) ?? ZERO, r.macros));
  }
  return out;
}

// ---------- aliments personnels ----------

export async function saveCustomFood(f: Omit<CustomFood, 'createdAt'>): Promise<CustomFood> {
  const row: CustomFood = { ...f, per100: cleanMacros(f.per100), createdAt: new Date().toISOString() };
  await db.foods.put(row);
  return row;
}

export async function customFoodByBarcode(code: string): Promise<CustomFood | undefined> {
  return db.foods.where('barcode').equals(code).first();
}

export async function allFoods(): Promise<Food[]> {
  const custom = await db.foods.toArray();
  const mapped: Food[] = custom.map((c) => ({
    id: c.id, name: c.name, cat: 'garde_manger', per100: c.per100, portion: c.portion,
    pack: { g: c.portion.g, label: 'format', price: 0 }, custom: true, barcode: c.barcode,
  }));
  return [...mapped, ...FOODS];
}

export async function foodById(id: string): Promise<Food | undefined> {
  if (FOOD_BY_ID[id]) return FOOD_BY_ID[id];
  return (await allFoods()).find((f) => f.id === id);
}

// ---------- plan, épicerie, prix ----------

export async function getPlan(weekStart: string): Promise<WeekPlan | undefined> {
  return (await db.mealPlans.get(weekStart))?.plan;
}

export async function savePlan(plan: WeekPlan) {
  await db.mealPlans.put({ weekStart: plan.weekStart, plan: JSON.parse(JSON.stringify(plan)) });
}

export async function groceryState(weekStart: string): Promise<Map<string, { checked: boolean; have: boolean }>> {
  const rows = await db.grocery.where('key').startsWith(`${weekStart}|`).toArray();
  return new Map(rows.map((r) => [r.key.split('|')[1], { checked: r.checked, have: r.have }]));
}

export async function setGrocery(weekStart: string, foodId: string, patch: { checked?: boolean; have?: boolean }) {
  const key = `${weekStart}|${foodId}`;
  const cur = (await db.grocery.get(key)) ?? { key, checked: false, have: false };
  await db.grocery.put({ ...cur, ...patch });
}

export async function priceMap(): Promise<Record<string, number>> {
  return Object.fromEntries((await db.prices.toArray()).map((p) => [p.foodId, p.price]));
}

export async function setPrice(foodId: string, price: number | null) {
  if (price === null || !Number.isFinite(price)) await db.prices.delete(foodId);
  else await db.prices.put({ foodId, price: Math.min(Math.max(0, Math.round(price * 100) / 100), 1000) });
}

// ---------- secrets locaux ----------

export async function getSecret(name: string): Promise<string | undefined> {
  return (await db.kv.get(`secret:${name}`))?.value as string | undefined;
}

export async function setSecret(name: string, value: string | null) {
  if (!value) await db.kv.delete(`secret:${name}`);
  else await db.kv.put({ key: `secret:${name}`, value });
}

// ---------- boissons sucrées ----------

export const SODA_ID = 'pepsi';

export async function sodaCount(date: string): Promise<number> {
  return (await db.foodLog.where('date').equals(date).toArray()).filter((e) => e.foodId === SODA_ID).length;
}

export async function sodaCounts(from: string): Promise<Map<string, number>> {
  const rows = (await db.foodLog.where('date').aboveOrEqual(from).toArray()).filter((e) => e.foodId === SODA_ID);
  const out = new Map<string, number>();
  for (const r of rows) out.set(r.date, (out.get(r.date) ?? 0) + 1);
  return out;
}

export async function addSoda(date: string) {
  const f = FOOD_BY_ID[SODA_ID];
  await logFood({ date, name: '1 canette de cola', grams: f.portion.g, foodId: SODA_ID, macros: macrosFor(f, f.portion.g), source: 'base' });
}

export async function removeSoda(date: string) {
  const rows = (await db.foodLog.where('date').equals(date).toArray()).filter((e) => e.foodId === SODA_ID);
  const last = rows.sort((a, b) => (b.id ?? 0) - (a.id ?? 0))[0];
  if (last?.id) await db.foodLog.delete(last.id);
}
