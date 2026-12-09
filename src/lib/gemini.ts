/**
 * Analyse d'une photo de repas avec Gemini (clé API personnelle de l'utilisateur).
 * - Appelé SEULEMENT quand l'utilisateur appuie sur « Analyser » pour une photo donnée.
 * - Seule l'image réduite (≈ 1024 px, sans métadonnées) et une consigne sont envoyées.
 * - Palier gratuit : Google peut utiliser les contenus envoyés pour améliorer ses produits.
 * Résultat toujours présenté comme une estimation modifiable.
 */
import { z } from 'zod';

const API = 'https://generativelanguage.googleapis.com/v1beta';
export const DEFAULT_MODELS = ['gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'];

const itemSchema = z.object({
  name: z.string(),
  grams: z.coerce.number().min(0).max(3000),
  kcal: z.coerce.number().min(0).max(5000),
  protein: z.coerce.number().min(0).max(400),
  carbs: z.coerce.number().min(0).max(800),
  fat: z.coerce.number().min(0).max(400),
  fiber: z.coerce.number().min(0).max(150).default(0),
  sugar: z.coerce.number().min(0).max(500).optional().catch(undefined),
  sat_fat: z.coerce.number().min(0).max(300).optional().catch(undefined),
  sodium_mg: z.coerce.number().min(0).max(20000).optional().catch(undefined),
  potassium_mg: z.coerce.number().min(0).max(20000).optional().catch(undefined),
  calcium_mg: z.coerce.number().min(0).max(10000).optional().catch(undefined),
  iron_mg: z.coerce.number().min(0).max(200).optional().catch(undefined),
  vit_c_mg: z.coerce.number().min(0).max(5000).optional().catch(undefined),
});

export const mealSchema = z.object({
  is_food: z.boolean().default(true),
  dish: z.string().default('Repas'),
  items: z.array(itemSchema).max(20),
  confidence: z.enum(['basse', 'moyenne', 'haute']).catch('basse'),
  note: z.string().default(''),
});

export type MealEstimate = z.infer<typeof mealSchema>;

const PROMPT = `Tu es un nutritionniste. Analyse la photo de ce repas.
Identifie chaque aliment visible et estime sa quantité en grammes d'après la taille de l'assiette, des ustensiles et des emballages.
Donne pour chaque aliment, pour la quantité estimée : calories (kcal), protéines, glucides, lipides, fibres, sucres, gras saturés (g), sodium, potassium, calcium, fer, vitamine C (mg).
Si un emballage ou une étiquette nutritionnelle est visible, utilise ses valeurs.
Sois réaliste, ne sous-estime pas les huiles, sauces et fritures. Noms en français.
Si la photo ne montre pas de nourriture, mets is_food à false et items à [].
Réponds UNIQUEMENT avec ce JSON :
{"is_food": true, "dish": "nom court du repas", "items": [{"name": "", "grams": 0, "kcal": 0, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0, "sugar": 0, "sat_fat": 0, "sodium_mg": 0, "potassium_mg": 0, "calcium_mg": 0, "iron_mg": 0, "vit_c_mg": 0}], "confidence": "basse|moyenne|haute", "note": "une phrase : ce qui est incertain"}`;

export class GeminiError extends Error {
  constructor(message: string, public kind: 'cle' | 'quota' | 'reseau' | 'modele' | 'reponse') {
    super(message);
  }
}

export function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start < 0 || end <= start) throw new GeminiError('Réponse illisible.', 'reponse');
  return JSON.parse(t.slice(start, end + 1));
}

async function call(key: string, model: string, jpegBase64: string, json: boolean, signal?: AbortSignal): Promise<Response> {
  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data: jpegBase64 } }, { text: PROMPT }] }],
  };
  if (json) body.generationConfig = { responseMimeType: 'application/json' };
  return fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
    signal,
  });
}

/** Cherche un modèle « flash » disponible pour cette clé. */
export async function discoverModel(key: string, signal?: AbortSignal): Promise<string | null> {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key }, signal });
  if (!res.ok) return null;
  const j = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const names = (j.models ?? [])
    .filter((m) => (m.supportedGenerationMethods ?? ['generateContent']).includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => /flash/i.test(n) && !/image|tts|audio|live|exp|preview/i.test(n));
  names.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  return names.find((n) => !/lite/.test(n)) ?? names[0] ?? null;
}

export async function analyzeMeal(key: string, jpegBase64: string, preferred?: string, signal?: AbortSignal): Promise<{ estimate: MealEstimate; model: string }> {
  const tried = new Set<string>();
  const queue = [...(preferred ? [preferred] : []), ...DEFAULT_MODELS];
  let discovered = false;
  while (queue.length) {
    const model = queue.shift()!;
    if (tried.has(model)) continue;
    tried.add(model);
    let res: Response;
    try {
      res = await call(key, model, jpegBase64, true, signal);
      if (res.status === 400) {
        const txt = await res.clone().text();
        if (/API key/i.test(txt)) throw new GeminiError('Clé Gemini invalide. Vérifie-la dans Profil.', 'cle');
        res = await call(key, model, jpegBase64, false, signal); // sans option JSON
      }
    } catch (e) {
      if (e instanceof GeminiError) throw e;
      if ((e as Error).name === 'AbortError') throw e;
      throw new GeminiError('Pas de connexion à Gemini. Utilise l’estimation manuelle.', 'reseau');
    }
    if (res.status === 401 || res.status === 403) throw new GeminiError('Clé Gemini refusée. Vérifie-la dans Profil.', 'cle');
    if (res.status === 429) throw new GeminiError('Limite gratuite de Gemini atteinte pour le moment. Réessaie plus tard ou estime à la main.', 'quota');
    if (res.status === 404) {
      if (!discovered) {
        discovered = true;
        const m = await discoverModel(key, signal).catch(() => null);
        if (m) queue.unshift(m);
      }
      continue;
    }
    if (!res.ok) throw new GeminiError(`Gemini a répondu une erreur (${res.status}).`, 'reseau');
    const j = await res.json();
    const text: string = (j.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
    const parsed = mealSchema.safeParse(extractJson(text));
    if (!parsed.success) throw new GeminiError('Réponse de Gemini incomplète. Réessaie ou estime à la main.', 'reponse');
    return { estimate: parsed.data, model };
  }
  throw new GeminiError('Aucun modèle Gemini compatible trouvé pour cette clé.', 'modele');
}

/** Convertit un aliment estimé par Gemini, ajusté à `grams`, en valeurs de l'app. */
export function itemToMacros(it: MealEstimate['items'][number], grams: number): import('../core/nutrition').Macros {
  const k = it.grams > 0 ? grams / it.grams : 0;
  const m: import('../core/nutrition').Macros = { kcal: it.kcal * k, protein: it.protein * k, carbs: it.carbs * k, fat: it.fat * k, fiber: it.fiber * k };
  const map = { sugar: it.sugar, satFat: it.sat_fat, sodium: it.sodium_mg, potassium: it.potassium_mg, calcium: it.calcium_mg, iron: it.iron_mg, vitC: it.vit_c_mg } as const;
  for (const [key, v] of Object.entries(map)) if (v !== undefined) (m as unknown as Record<string, number>)[key] = v * k;
  return m;
}
