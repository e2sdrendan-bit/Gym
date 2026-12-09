import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { parseLabel, computeTargets, estimatePlate, atwaterGap } from '../src/core/nutrition';
import { generateWeek, groceryList, swapMeal, dayMacros, candidates, DEFAULT_PLAN_SETTINGS, recipeAllowed } from '../src/core/planner';
import { allergyTerms, FOODS } from '../src/data/foods';
import { RECIPES, RECIPE_BY_ID } from '../src/data/recipes';
import { parseOff } from '../src/lib/off';
import { extractJson, mealSchema } from '../src/lib/gemini';
import { P365DB } from '../src/db/schema';
import { serializeBackup, parseBackup, migrateTables, importBackup, collectTables } from '../src/db/backup';
import { mondayOf } from '../src/core/dates';

const LABEL_BILINGUE = `Nutrition Facts
Valeur nutritive
Per 1 cup (250 mL) / pour 1 tasse (250 mL)
Calories 110 % Daily Value*
Fat / Lipides 2.5 g 3 %
Saturated / saturés 1.5 g
+ Trans / trans 0 g 8 %
Carbohydrate / Glucides 12 g
Fibre / Fibres 0 g 0 %
Sugars / Sucres 12 g 12 %
Protein / Protéines 9 g
Cholesterol / Cholestérol 10 mg
Sodium 120 mg 5 %`;

describe('lecture d’étiquette', () => {
  it('étiquette canadienne bilingue', () => {
    const v = parseLabel(LABEL_BILINGUE);
    expect(v.kcal).toBe(110);
    expect(v.fat).toBe(2.5);
    expect(v.carbs).toBe(12);
    expect(v.fiber).toBe(0);
    expect(v.sugar).toBe(12);
    expect(v.protein).toBe(9);
    expect(v.sodiumMg).toBe(120);
    expect(v.servingG).toBe(250);
    expect(v.found).toBe(6);
  });
  it('tolère les erreurs OCR (O pour 0, virgule décimale)', () => {
    const v = parseLabel('Valeur nutritive\nPour 2 biscuits (3O g)\nCalories 14O\nLipides 6,5 g\nGlucides 2O g\nFibres 1 g\nProtéines 2 g\nSodium 9O mg');
    expect(v.kcal).toBe(140);
    expect(v.fat).toBe(6.5);
    expect(v.carbs).toBe(20);
    expect(v.protein).toBe(2);
    expect(v.servingG).toBe(30);
  });
  it('texte illisible : rien d’inventé', () => {
    const v = parseLabel('photo floue ###');
    expect(v.found).toBe(0);
    expect(v.kcal).toBe(0);
  });
  it('contrôle Atwater', () => {
    expect(atwaterGap({ kcal: 110, protein: 9, carbs: 12, fat: 2.5, fiber: 0 })).toBeLessThan(0.15);
    expect(atwaterGap({ kcal: 500, protein: 9, carbs: 12, fat: 2.5, fiber: 0 })).toBeGreaterThan(0.5);
  });
});

describe('repères', () => {
  it('calculés seulement avec les données nécessaires', () => {
    expect(computeTargets({ weightKg: 70 })).toBeNull();
    const t = computeTargets({ weightKg: 70, heightCm: 170, age: 18 })!;
    expect(t.protein).toBe(112);
    expect(t.kcalLow).toBeGreaterThan(2300);
    expect(t.kcalHigh).toBeGreaterThan(t.kcalLow);
    expect(t.fiber).toBeGreaterThan(30);
  });
  it('estimation d’assiette selon la taille', () => {
    expect(estimatePlate('pizza', 'grosse').kcal).toBeGreaterThan(estimatePlate('pizza', 'petite').kcal);
  });
});

describe('planificateur', () => {
  const ws = '2026-12-14';
  it('semaine complète, soupers maison respectés', () => {
    const p = generateWeek(ws, [], { ...DEFAULT_PLAN_SETTINGS, homeSuppers: 5 });
    expect(p.days).toHaveLength(7);
    expect(p.days.filter((d) => d.souper === 'souper_maison')).toHaveLength(5);
    for (const d of p.days) for (const id of Object.values(d)) expect(RECIPE_BY_ID[id]).toBeDefined();
  });
  it('allergie exclue des recettes et de l’épicerie', () => {
    const terms = allergyTerms('arachide, fraise');
    const p = generateWeek(ws, terms, { ...DEFAULT_PLAN_SETTINGS, homeSuppers: 0 });
    const list = groceryList(p);
    const names = list.groups.flatMap((g) => g.items.map((i) => i.food.name.toLowerCase()));
    expect(names.some((n) => n.includes('arachide'))).toBe(false);
    for (const r of candidates('dejeuner', terms)) expect(recipeAllowed(r, terms)).toBe(true);
  });
  it('respecte le budget en remplaçant par moins cher', () => {
    const cheap = generateWeek(ws, [], { homeSuppers: 0, scale: 1.5, budgetWeek: 60 });
    const rich = generateWeek(ws, [], { homeSuppers: 0, scale: 1.5, budgetWeek: 1000 });
    expect(groceryList(cheap).total).toBeLessThanOrEqual(groceryList(rich).total);
  });
  it('budget de 200 $ : semaine type sous le budget', () => {
    const p = generateWeek(ws, [], DEFAULT_PLAN_SETTINGS);
    const l = groceryList(p);
    expect(l.total).toBeLessThan(200);
    expect(l.checkout).toBeGreaterThan(0);
  });
  it('remplacement en 1 tap : change la recette du créneau', () => {
    const p = generateWeek(ws, [], DEFAULT_PLAN_SETTINGS);
    const q = swapMeal(p, 6, 'diner', []);
    expect(q.days[6].diner).not.toBe(p.days[6].diner);
    expect(q.days[5]).toEqual(p.days[5]);
  });
  it('apport d’une journée cohérent (protéines suffisantes)', () => {
    const p = generateWeek(ws, [], { ...DEFAULT_PLAN_SETTINGS, homeSuppers: 0 });
    for (let d = 0; d < 7; d++) expect(dayMacros(p, d).protein).toBeGreaterThan(100);
  });
  it('« déjà à la maison » retiré du total à la caisse', () => {
    const p = generateWeek(ws, [], DEFAULT_PLAN_SETTINGS);
    const a = groceryList(p);
    const b = groceryList(p, {}, new Set(['riz', 'avoine', 'lait']));
    expect(b.checkout).toBeLessThan(a.checkout);
  });
  it('toutes les recettes référencent des aliments connus', () => {
    const ids = new Set(FOODS.map((f) => f.id));
    for (const r of RECIPES) for (const i of r.ingredients) expect(ids.has(i.foodId)).toBe(true);
  });
  it('lundi de la semaine', () => {
    expect(mondayOf('2026-12-09')).toBe('2026-12-07');
    expect(mondayOf('2026-12-13')).toBe('2026-12-07');
    expect(mondayOf('2026-12-14')).toBe('2026-12-14');
  });
});

describe('sources externes (analyse des réponses)', () => {
  it('Open Food Facts : valeurs pour 100 g', () => {
    const p = parseOff({ product_name_fr: 'Yogourt grec', brands: 'Marque', serving_quantity: 175, nutriments: { 'energy-kcal_100g': 73, proteins_100g: 10, carbohydrates_100g: 4, fat_100g: 2, fiber_100g: 0 } });
    expect(p.name).toBe('Yogourt grec (Marque)');
    expect(p.per100.kcal).toBe(73);
    expect(p.servingG).toBe(175);
    expect(p.complete).toBe(true);
  });
  it('Open Food Facts : énergie en kJ seulement', () => {
    const p = parseOff({ product_name: 'X', nutriments: { energy_100g: 418.4 } });
    expect(p.per100.kcal).toBe(100);
    expect(p.complete).toBe(false);
  });
  it('Gemini : JSON entouré de ``` accepté et validé', () => {
    const raw = '```json\n{"is_food": true, "dish": "Poulet riz", "items": [{"name": "riz", "grams": "200", "kcal": 260, "protein": 5, "carbs": 56, "fat": 1}], "confidence": "moyenne", "note": ""}\n```';
    const v = mealSchema.parse(extractJson(raw));
    expect(v.items[0].grams).toBe(200);
    expect(v.items[0].fiber).toBe(0);
    expect(v.confidence).toBe('moyenne');
  });
  it('Gemini : valeurs absurdes refusées', () => {
    const r = mealSchema.safeParse({ dish: 'x', items: [{ name: 'a', grams: 100, kcal: 99999, protein: 1, carbs: 1, fat: 1 }], confidence: 'haute' });
    expect(r.success).toBe(false);
  });
});

describe('base de données v2', () => {
  it('sauvegarde v1 migrée : tables nutrition ajoutées vides', () => {
    const t = migrateTables({ kv: [], workouts: [] } as never, 1);
    expect(t.foodLog).toEqual([]);
    expect(t.mealPlans).toEqual([]);
  });
  it('la clé API n’est jamais exportée et survit à un import', async () => {
    const db = new P365DB('nutri-secret');
    await db.kv.put({ key: 'secret:gemini', value: 'CLE-TEST-123456789012345' });
    await db.foodLog.add({ date: '2026-12-14', time: '12:00', name: 'Test', macros: { kcal: 100, protein: 10, carbs: 5, fat: 2, fiber: 1 }, source: 'manuel' });
    const file = await serializeBackup(db);
    expect(file).not.toContain('CLE-TEST');
    const parsed = await parseBackup(file);
    expect(parsed.counts.foodLog).toBe(1);
    await importBackup(db, parsed);
    expect((await db.kv.get('secret:gemini'))?.value).toBe('CLE-TEST-123456789012345');
    const after = await collectTables(db);
    expect(after.foodLog).toHaveLength(1);
  });
});

describe('épicerie réaliste', () => {
  it('liste courte et à la caisse sous le budget, plusieurs semaines', () => {
    for (let seed = 0; seed < 12; seed++) {
      const p = generateWeek('2026-12-14', allergyTerms('fraise'), DEFAULT_PLAN_SETTINGS, seed);
      const l = groceryList(p);
      const n = l.groups.reduce((a, g) => a + g.items.length, 0);
      expect(n).toBeLessThanOrEqual(26);
      expect(l.checkout).toBeLessThanOrEqual(200);
    }
  });
});

describe('nutriments détaillés', () => {
  it('chaque aliment de la base a tous les nutriments détaillés', async () => {
    const { MICRO_KEYS } = await import('../src/core/nutrition');
    for (const f of FOODS) for (const k of MICRO_KEYS) expect(f.per100[k], `${f.id}.${k}`).toBeTypeOf('number');
  });
  it('étiquette : saturés, trans, cholestérol, sodium, potassium, calcium, fer', () => {
    const v = parseLabel(`Valeur nutritive / Nutrition Facts
Pour 1 tasse (250 mL) / Per 1 cup (250 mL)
Calories 130
Lipides / Fat 5 g
saturés / Saturated 3 g
+ trans / Trans 0,2 g
Glucides / Carbohydrate 12 g
Fibres / Fibre 0 g
Sucres / Sugars 12 g
Protéines / Protein 9 g
Cholestérol / Cholesterol 20 mg
Sodium 120 mg
Potassium 380 mg
Calcium 300 mg
Fer / Iron 0,1 mg`);
    expect(v.satFat).toBe(3);
    expect(v.transFat).toBe(0.2);
    expect(v.cholesterol).toBe(20);
    expect(v.sodium).toBe(120);
    expect(v.potassium).toBe(380);
    expect(v.calcium).toBe(300);
    expect(v.iron).toBe(0.1);
    expect(v.fat).toBe(5);
  });
  it('addition : un nutriment inconnu ne devient pas 0 partout', async () => {
    const { addMacros, ZERO } = await import('../src/core/nutrition');
    const a = addMacros(ZERO, { kcal: 100, protein: 1, carbs: 1, fat: 1, fiber: 0, sodium: 200 });
    expect(a.sodium).toBe(200);
    expect(a.potassium).toBeUndefined();
  });
  it('repères selon l’âge (14–18 ans vs 19+)', async () => {
    const { microRefs } = await import('../src/core/nutrition');
    expect(microRefs(18, 2800).calcium.value).toBe(1300);
    expect(microRefs(19, 2800).calcium.value).toBe(1000);
    expect(microRefs(18, 2800).sodium.kind).toBe('limite');
  });
  it('une canette de cola ≈ 39 g de sucre', () => {
    const cola = FOODS.find((f) => f.id === 'pepsi')!;
    expect(Math.round((cola.per100.sugar! * cola.portion.g) / 100)).toBe(39);
  });
});

describe('réduction du cola', () => {
  it('1 canette de moins chaque semaine, jamais sous 0', async () => {
    const { sodaTarget, sugarAvoided } = await import('../src/core/soda');
    const plan = { start: '2026-12-14', baseline: 4 };
    expect(sodaTarget(plan, '2026-12-14')).toBe(4);
    expect(sodaTarget(plan, '2026-12-21')).toBe(3);
    expect(sodaTarget(plan, '2027-02-01')).toBe(0);
    expect(sugarAvoided(plan, new Map([['2026-12-14', 2], ['2026-12-15', 4]]))).toBe(78);
  });
});

describe('séances sans matériel', () => {
  it('objectif = dernière meilleure série + 1, dans la plage', async () => {
    const { suggestReps, BW_TEMPLATES, BW_EXERCISES } = await import('../src/data/bodyweight');
    const item = BW_TEMPLATES[0].items[0];
    expect(suggestReps(item, [])).toBe(item.target[0]);
    expect(suggestReps(item, [{ date: 'x', templateId: 'BW_HAUT', sets: [{ ex: item.ex, reps: 12 }, { ex: item.ex, reps: 10 }] }])).toBe(13);
    expect(suggestReps(item, [{ date: 'x', templateId: 'BW_HAUT', sets: [{ ex: item.ex, reps: 40 }] }])).toBe(item.target[1]);
    for (const t of BW_TEMPLATES) for (const i of t.items) expect(BW_EXERCISES[i.ex]).toBeDefined();
  });
});

describe('calendrier .ics', () => {
  it('événements avec rappel, heure locale, texte échappé', async () => {
    const { buildIcs } = await import('../src/core/ics');
    const ics = buildIcs([{ uid: 's12', date: '2026-12-31', time: '23:30', minutes: 75, title: 'Séance 12, Haut A', alarmMinutesBefore: 60 }], new Date('2026-12-09T12:00:00Z'));
    expect(ics).toContain('DTSTART:20261231T233000');
    expect(ics).toContain('DTEND:20270101T004500');
    expect(ics).toContain('SUMMARY:Séance 12\\, Haut A');
    expect(ics).toContain('TRIGGER:-PT60M');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.trim().endsWith('END:VCALENDAR')).toBe(true);
  });
});
