import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { buildReview, type ReviewInput } from '../src/core/review';
import { SUPPLEMENTS } from '../src/data/supplements';
import { migrateTables, serializeBackup, parseBackup } from '../src/db/backup';
import { P365DB } from '../src/db/schema';
import type { SetLog, CheckIn } from '../src/core/types';

const ci = (date: string, sleepBucket: CheckIn['sleepBucket'], extra: Partial<CheckIn> = {}): CheckIn => ({ date, sleepBucket, energy: 1, soreness: 0, stress: 0, pain: false, ...extra });
const set = (date: string, exerciseId: string, load: number, reps: number): SetLog =>
  ({ workoutId: 1, sessionNumber: 1, exerciseId, equipmentKey: 'g', kind: 'work', load, reps, difficulty: 2, at: `${date}T19:00:00` }) as SetLog;

function base(): ReviewInput {
  return { checkIns: [], workouts: [], skips: [], sets: [], food: new Map(), weights: [], waist: [], supp: [], activeSupps: [], pains: [], sessionsPerWeek: 3, proteinTarget: 112 };
}

describe('bilan hebdomadaire', () => {
  const from = '2027-01-18';
  const to = '2027-01-24';
  it('semaine sans données : un conseil, pas de plantage', () => {
    const r = buildReview(base(), from, to);
    expect(r.sessionsPlanned).toBe(3);
    expect(r.advice.length).toBeGreaterThan(0);
  });
  it('sommeil court passe avant la progression (hiérarchie)', () => {
    const i = base();
    i.checkIns = ['2027-01-18', '2027-01-19', '2027-01-20'].map((d) => ci(d, 1));
    i.skips = [{ date: '2027-01-19', reason: 'travail' }];
    const r = buildReview(i, from, to);
    expect(r.sleepAvg).toBeLessThan(7);
    expect(r.advice[0].rank).toBe(2);
    expect(r.advice.some((a) => a.text.includes('travail'))).toBe(true);
  });
  it('douleur non résolue : toujours en premier', () => {
    const i = base();
    i.checkIns = [ci('2027-01-18', 1)];
    i.pains = [{ date: '2027-01-10', resolved: false }];
    expect(buildReview(i, from, to).advice[0].rank).toBe(1);
  });
  it('progression détectée par exercice', () => {
    const i = base();
    i.sets = [set('2027-01-11', 'leg_press', 100, 10), set('2027-01-20', 'leg_press', 110, 10), set('2027-01-11', 'lat_pulldown', 80, 10), set('2027-01-20', 'lat_pulldown', 80, 9)];
    const r = buildReview(i, from, to);
    expect(r.progressed).toEqual(['leg_press']);
    expect(r.stalled).toEqual(['lat_pulldown']);
  });
  it('poids stable : propose d’ajouter des calories ; protéines basses signalées', () => {
    const i = base();
    i.weights = [{ date: '2027-01-12', weightKg: 70 }, { date: '2027-01-14', weightKg: 70 }, { date: '2027-01-19', weightKg: 69.9 }, { date: '2027-01-21', weightKg: 70 }];
    i.food = new Map([['2027-01-19', { kcal: 2000, protein: 70, carbs: 250, fat: 70, fiber: 15 }]]);
    i.workouts = [{ date: '2027-01-18', sessionNumber: 1 }, { date: '2027-01-20', sessionNumber: 2 }, { date: '2027-01-22', sessionNumber: 3 }];
    const r = buildReview(i, from, to);
    expect(r.weightChangePctPerWeek).toBeLessThan(0.1);
    expect(r.advice.some((a) => a.text.includes('200 kcal'))).toBe(true);
    expect(r.advice.some((a) => a.text.includes('Protéines'))).toBe(true);
  });
  it('tout va bien : message positif', () => {
    const i = base();
    i.workouts = [{ date: '2027-01-18', sessionNumber: 1 }, { date: '2027-01-20', sessionNumber: 2 }, { date: '2027-01-22', sessionNumber: 3 }];
    i.checkIns = ['2027-01-18', '2027-01-19'].map((d) => ci(d, 4));
    expect(buildReview(i, from, to).advice[0].text).toMatch(/Continue/);
  });
  it('assiduité des suppléments', () => {
    const i = base();
    i.activeSupps = ['creatine'];
    i.supp = [{ date: '2027-01-18', id: 'creatine' }, { date: '2027-01-19', id: 'creatine' }];
    const r = buildReview(i, from, to);
    expect(r.suppAdherence).toBeCloseTo(2 / 7);
  });
});

describe('suppléments', () => {
  it('chaque fiche a un verdict et au moins une source', () => {
    for (const s of SUPPLEMENTS) {
      expect(s.verdict.length).toBeGreaterThan(20);
      expect(s.sources.length).toBeGreaterThan(0);
    }
  });
  it('la créatine est la seule « A » suivable au quotidien', () => {
    expect(SUPPLEMENTS.filter((s) => s.evidence === 'A' && s.trackable).map((s) => s.id)).toEqual(['creatine']);
  });
});

describe('base v3', () => {
  it('sauvegarde v1 → v3 : toutes les tables ajoutées', () => {
    const t = migrateTables({ kv: [] } as never, 1);
    expect(t.foodLog).toEqual([]);
    expect(t.suppLog).toEqual([]);
  });
  it('les photos ne sont jamais dans la sauvegarde', async () => {
    const db = new P365DB('v3-photos');
    await db.photos.add({ date: '2027-01-01', pose: 'face', blob: new Blob(['x'.repeat(1000)], { type: 'image/jpeg' }) });
    await db.suppLog.put({ key: '2027-01-01|creatine', date: '2027-01-01', id: 'creatine' });
    const file = await serializeBackup(db);
    expect(file).not.toContain('"photos"');
    const parsed = await parseBackup(file);
    expect(parsed.counts.suppLog).toBe(1);
  });
});

describe('bilan avant le départ', () => {
  it('aucune séance « manquée » avant la date de départ', () => {
    const i: ReviewInput = { checkIns: [], workouts: [], skips: [], sets: [], food: new Map(), weights: [], waist: [], supp: [], activeSupps: [], pains: [], sessionsPerWeek: 3, startDate: '2027-02-01' };
    const r = buildReview(i, '2027-01-18', '2027-01-24');
    expect(r.sessionsPlanned).toBe(0);
    expect(r.advice.some((a) => a.text.includes('séances'))).toBe(false);
  });
});
