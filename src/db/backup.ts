import { z } from 'zod';
import { type P365DB, SCHEMA_VERSION, TABLES, type TableName } from './schema';

export const BACKUP_FORMAT = 'project365-backup';
const PBKDF2_ITERATIONS = 310_000;

type Tables = Record<TableName, unknown[]>;

// ---------- utilitaires crypto (WebCrypto, disponible sur iPhone et dans Node) ----------

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function fromB64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256Hex(text: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function deriveKey(password: string, salt: Uint8Array, iterations: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

// ---------- validation ----------

const macrosSchema = z.object({
  kcal: z.number().min(0).max(20000),
  protein: z.number().min(0).max(2000),
  carbs: z.number().min(0).max(5000),
  fat: z.number().min(0).max(2000),
  fiber: z.number().min(0).max(500),
}).catchall(z.number().min(0).max(100000));

const rowSchemas: Record<TableName, z.ZodTypeAny> = {
  kv: z.object({ key: z.string(), value: z.unknown() }),
  workouts: z.object({ id: z.number().int().optional(), sessionNumber: z.number().int().min(1), templateId: z.string(), date: z.string(), status: z.enum(['in_progress', 'done', 'abandoned']) }).loose(),
  sets: z
    .object({
      id: z.number().int().optional(),
      workoutId: z.number().int(),
      sessionNumber: z.number().int(),
      exerciseId: z.string(),
      equipmentKey: z.string(),
      kind: z.enum(['warmup', 'calibration', 'work']),
      load: z.number().min(0).max(2000),
      reps: z.number().int().min(0).max(200),
      difficulty: z.number().int().min(0).max(4),
      at: z.string(),
    })
    .loose(),
  calibrations: z.object({ key: z.string(), exerciseId: z.string(), equipmentKey: z.string(), load: z.number().min(0).max(2000), date: z.string() }).loose(),
  checkIns: z.object({ date: z.string() }).loose(),
  skips: z.object({ date: z.string(), sessionNumber: z.number().int(), reason: z.string() }).loose(),
  events: z.object({ start: z.string(), end: z.string(), kind: z.string() }).loose(),
  pains: z.object({ date: z.string(), zone: z.string(), intensity: z.number().min(0).max(10) }).loose(),
  bodyMetrics: z.object({ date: z.string() }).loose(),
  water: z.object({ date: z.string(), ml: z.number().min(0).max(20000) }),
  foods: z.object({ id: z.string(), name: z.string(), per100: macrosSchema }).loose(),
  foodLog: z.object({ id: z.number().int().optional(), date: z.string(), name: z.string(), macros: macrosSchema, source: z.string() }).loose(),
  mealPlans: z.object({ weekStart: z.string(), plan: z.object({ days: z.array(z.record(z.string(), z.string())).length(7) }).loose() }),
  grocery: z.object({ key: z.string(), checked: z.boolean(), have: z.boolean() }),
  prices: z.object({ foodId: z.string(), price: z.number().min(0).max(1000) }),
  suppLog: z.object({ key: z.string(), date: z.string(), id: z.string() }),
};

const plainSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string(),
  encrypted: z.literal(false),
  sha256: z.string().length(64),
  tables: z.record(z.string(), z.array(z.unknown())),
});

const encryptedSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string(),
  encrypted: z.literal(true),
  sha256: z.string().length(64),
  kdf: z.object({ name: z.literal('PBKDF2'), hash: z.literal('SHA-256'), iterations: z.number().int().min(100_000), salt: z.string() }),
  iv: z.string(),
  ciphertext: z.string(),
});

export class BackupError extends Error {}

// ---------- export ----------

export async function collectTables(db: P365DB): Promise<Tables> {
  const out = {} as Tables;
  for (const t of TABLES) out[t] = await db.table(t).toArray();
  // Les instantanés internes ne sont pas sauvegardés (évite les sauvegardes qui grossissent sans fin).
  // Les clés secrètes (ex. clé API) restent sur l'appareil : jamais dans un fichier de sauvegarde.
  out.kv = (out.kv as { key: string }[]).filter((r) => !r.key.startsWith('snapshot:') && !r.key.startsWith('secret:'));
  return out;
}

/** Produit le contenu du fichier de sauvegarde, chiffré si un mot de passe est fourni. */
export async function serializeBackup(db: P365DB, password?: string): Promise<string> {
  const tables = await collectTables(db);
  const payload = JSON.stringify(tables);
  const sha256 = await sha256Hex(payload);
  const head = { format: BACKUP_FORMAT, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString() };
  if (!password) return JSON.stringify({ ...head, encrypted: false, sha256, tables });
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, PBKDF2_ITERATIONS);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, enc.encode(payload));
  return JSON.stringify({
    ...head,
    encrypted: true,
    sha256,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS, salt: toB64(salt) },
    iv: toB64(iv),
    ciphertext: toB64(ct),
  });
}

export function isEncryptedBackup(text: string): boolean {
  try {
    return JSON.parse(text)?.encrypted === true;
  } catch {
    return false;
  }
}

// ---------- lecture + vérification ----------

export interface ParsedBackup {
  schemaVersion: number;
  exportedAt: string;
  tables: Tables;
  counts: Record<string, number>;
}

/** Lit un fichier de sauvegarde, vérifie l'empreinte et valide chaque ligne. Ne modifie rien. */
export async function parseBackup(text: string, password?: string): Promise<ParsedBackup> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError("Ce fichier n'est pas une sauvegarde Project 365 lisible.");
  }
  let payload: string;
  let meta: { schemaVersion: number; exportedAt: string; sha256: string };
  const r = raw as { encrypted?: boolean };
  if (r?.encrypted === true) {
    const p = encryptedSchema.safeParse(raw);
    if (!p.success) throw new BackupError('Sauvegarde chiffrée invalide ou incomplète.');
    if (!password) throw new BackupError('Cette sauvegarde est chiffrée : entre son mot de passe.');
    try {
      const key = await deriveKey(password, fromB64(p.data.kdf.salt), p.data.kdf.iterations);
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(p.data.iv) as BufferSource }, key, fromB64(p.data.ciphertext) as BufferSource);
      payload = dec.decode(pt);
    } catch {
      throw new BackupError('Mot de passe incorrect ou fichier modifié.');
    }
    meta = p.data;
  } else {
    const p = plainSchema.safeParse(raw);
    if (!p.success) throw new BackupError("Ce fichier n'est pas une sauvegarde Project 365 valide.");
    payload = JSON.stringify(p.data.tables);
    meta = p.data;
  }
  if ((await sha256Hex(payload)) !== meta.sha256) {
    throw new BackupError('Empreinte invalide : le fichier est incomplet ou a été modifié. Rien n’a été importé.');
  }
  if (meta.schemaVersion > SCHEMA_VERSION) {
    throw new BackupError('Cette sauvegarde vient d’une version plus récente de l’app. Mets l’app à jour d’abord.');
  }
  let tables = JSON.parse(payload) as Tables;
  tables = migrateTables(tables, meta.schemaVersion);
  const counts: Record<string, number> = {};
  for (const t of TABLES) {
    const rows = tables[t] ?? [];
    for (const row of rows) {
      const v = rowSchemas[t].safeParse(row);
      if (!v.success) throw new BackupError(`Donnée invalide dans « ${t} ». Rien n’a été importé.`);
    }
    tables[t] = rows;
    counts[t] = rows.length;
  }
  return { schemaVersion: SCHEMA_VERSION, exportedAt: meta.exportedAt, tables, counts };
}

/** Migrations des sauvegardes d'anciennes versions. */
export function migrateTables(tables: Tables, fromVersion: number): Tables {
  let t = { ...tables };
  for (let v = fromVersion; v < SCHEMA_VERSION; v++) {
    if (v === 1) {
      // v1 → v2 : ajout des tables de nutrition, vides.
      t = { ...t, foods: [], foodLog: [], mealPlans: [], grocery: [], prices: [] };
    }
    if (v === 2) {
      // v2 → v3 : journal des suppléments.
      t = { ...t, suppLog: [] };
    }
  }
  return t;
}

/**
 * Remplace toutes les données par celles de la sauvegarde, en une transaction.
 * Un instantané des données actuelles est gardé dans l'app avant l'import.
 */
export async function importBackup(db: P365DB, parsed: ParsedBackup): Promise<void> {
  const current = await collectTables(db);
  const secrets = (await db.table('kv').toArray()).filter((r: { key: string }) => r.key.startsWith('secret:'));
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      if (parsed.tables[t].length) await db.table(t).bulkPut(parsed.tables[t]);
    }
    if (secrets.length) await db.table('kv').bulkPut(secrets);
    await db.table('kv').put({ key: 'snapshot:pre-import', value: { at: new Date().toISOString(), tables: current } });
  });
}
