import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { P365DB } from '../src/db/schema';
import { serializeBackup, parseBackup, importBackup, collectTables } from '../src/db/backup';
import { saveProfile, logSet, startWorkout, finishWorkout, getProfile, saveCheckIn } from '../src/db/repo';

let db: P365DB;
let n = 0;

async function seed(d: P365DB) {
  await saveProfile({
    firstName: 'Alex', allergies: '', unit: 'lb', sessionsPerWeek: 3, sessionMinutes: 60, startDate: '2027-01-04',
    gymName: 'Gym test', swaps: {}, advanced: false, createdAt: '2027-01-01T00:00:00Z',
  }, d);
  const w = await startWorkout(1, 'FB_A', 'normal', d);
  await logSet({ workoutId: w, sessionNumber: 1, exerciseId: 'leg_press', equipmentKey: 'Gym test', kind: 'work', load: 90, reps: 10, difficulty: 2 }, d);
  await finishWorkout(w, d);
  await saveCheckIn({ date: '2027-01-04', sleepBucket: 3, energy: 1, soreness: 0, stress: 0, pain: false }, d);
}

beforeEach(async () => {
  db = new P365DB(`test-${n++}`);
  await seed(db);
});

describe('sauvegarde', () => {
  it('aller-retour : export → effacement → import → données identiques', async () => {
    const before = await collectTables(db);
    const file = await serializeBackup(db);
    const other = new P365DB(`test-other-${n++}`);
    const parsed = await parseBackup(file);
    await importBackup(other, parsed);
    const after = await collectTables(other);
    expect(after).toEqual(before);
    expect((await getProfile(other))?.firstName).toBe('Alex');
  });
  it('fichier modifié : refusé, rien n’est importé', async () => {
    const file = await serializeBackup(db);
    const tampered = file.replace('"load":90', '"load":95');
    await expect(parseBackup(tampered)).rejects.toThrow(/Empreinte invalide/);
  });
  it('chiffré : bon mot de passe OK, mauvais refusé', async () => {
    const file = await serializeBackup(db, 'secret-123');
    expect(file).not.toContain('Alex');
    await expect(parseBackup(file)).rejects.toThrow(/chiffrée/);
    await expect(parseBackup(file, 'mauvais')).rejects.toThrow(/Mot de passe/);
    const parsed = await parseBackup(file, 'secret-123');
    expect(parsed.counts.sets).toBe(1);
  });
  it('donnée invalide (charge absurde) : refusée', async () => {
    const tables = await collectTables(db);
    (tables.sets[0] as { load: number }).load = 99999;
    const { sha256Hex } = await import('../src/db/backup');
    const payload = JSON.stringify(tables);
    const file = JSON.stringify({ format: 'project365-backup', schemaVersion: 1, exportedAt: 'x', encrypted: false, sha256: await sha256Hex(payload), tables });
    await expect(parseBackup(file)).rejects.toThrow(/invalide/);
  });
  it('fichier qui n’est pas du JSON', async () => {
    await expect(parseBackup('bonjour')).rejects.toThrow(/lisible/);
  });
  it('import garde un instantané des données précédentes', async () => {
    const file = await serializeBackup(db);
    await importBackup(db, await parseBackup(file));
    expect(await db.kv.get('snapshot:pre-import')).toBeTruthy();
    // et l'instantané n'est pas exporté
    expect(await serializeBackup(db)).not.toContain('snapshot:');
  });
});

describe('validation des saisies', () => {
  it('refuse une charge ou des reps absurdes', async () => {
    await expect(logSet({ workoutId: 1, sessionNumber: 1, exerciseId: 'x', equipmentKey: 'g', kind: 'work', load: 4000, reps: 10, difficulty: 2 }, db)).rejects.toThrow();
    await expect(logSet({ workoutId: 1, sessionNumber: 1, exerciseId: 'x', equipmentKey: 'g', kind: 'work', load: 40, reps: -1, difficulty: 2 }, db)).rejects.toThrow();
  });
});
