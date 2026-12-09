import { db } from './repo';
import type { BodyMetric, PhotoPose, ProgressPhoto } from './schema';

// ---------- suppléments ----------

export async function activeSupplements(): Promise<string[]> {
  return ((await db.kv.get('supplements'))?.value as string[] | undefined) ?? [];
}

export async function setActiveSupplements(ids: string[]) {
  const before = await activeSupplements();
  await db.kv.put({ key: 'supplements', value: [...new Set(ids)] });
  // Date d'activation : l'assiduité se calcule à partir de là.
  if (ids.some((id) => !before.includes(id))) await db.kv.put({ key: 'supplementsSince', value: new Date().toISOString().slice(0, 10) });
}

export async function suppTaken(date: string): Promise<Set<string>> {
  return new Set((await db.suppLog.where('date').equals(date).toArray()).map((r) => r.id));
}

export async function toggleSupp(date: string, id: string): Promise<boolean> {
  const key = `${date}|${id}`;
  if (await db.suppLog.get(key)) {
    await db.suppLog.delete(key);
    return false;
  }
  await db.suppLog.put({ key, date, id });
  return true;
}

export async function suppLogAll() {
  return db.suppLog.toArray();
}

// ---------- mensurations ----------

export type MeasureKey = 'waistCm' | 'shoulderCm' | 'chestCm' | 'armCm' | 'thighCm';

export const MEASURES: { k: MeasureKey; label: string; how: string }[] = [
  { k: 'shoulderCm', label: 'Épaules', how: 'Tour complet, au plus large des épaules, bras relâchés.' },
  { k: 'chestCm', label: 'Poitrine', how: 'Sous les aisselles, au niveau des mamelons, après une expiration.' },
  { k: 'armCm', label: 'Bras', how: 'Bras droit contracté, au plus gros du biceps.' },
  { k: 'waistCm', label: 'Taille', how: 'Au nombril, ventre relâché, après une expiration.' },
  { k: 'thighCm', label: 'Cuisse', how: 'Cuisse droite, au plus gros, debout.' },
];

export async function saveMeasures(date: string, m: Partial<Record<MeasureKey, number>>) {
  const clean: Partial<BodyMetric> = {};
  for (const [k, v] of Object.entries(m)) {
    if (v === undefined || v === null || !Number.isFinite(v)) continue;
    if (v < 10 || v > 250) throw new Error('Mesure hors limites (10–250 cm).');
    clean[k as MeasureKey] = Math.round(v * 10) / 10;
  }
  const existing = await db.bodyMetrics.where('date').equals(date).first();
  if (existing) await db.bodyMetrics.update(existing.id!, clean);
  else await db.bodyMetrics.add({ date, ...clean });
}

// ---------- photos de progrès ----------

export async function addPhoto(date: string, pose: PhotoPose, blob: Blob) {
  return db.photos.add({ date, pose, blob });
}

export async function photos(): Promise<ProgressPhoto[]> {
  return db.photos.orderBy('date').toArray();
}

export async function deletePhoto(id: number) {
  await db.photos.delete(id);
}
