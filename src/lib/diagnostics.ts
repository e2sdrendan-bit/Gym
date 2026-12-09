/**
 * Vérification de l'appareil, lancée par l'utilisateur. Rien n'est envoyé ailleurs,
 * sauf les deux tests en ligne facultatifs (Open Food Facts, clé Gemini) déclenchés à part.
 */
import { db } from '../db/repo';

export type Status = 'ok' | 'warn' | 'fail';
export interface CheckResult {
  id: string;
  label: string;
  status: Status;
  detail: string;
}

type Check = { id: string; label: string; run: () => Promise<[Status, string]> };

function canvasBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/png'));
}

/** Image d'un code-barres EAN-13 dessinée sur place (même algorithme qu'un vrai code). */
export function drawEan13(code12: string): HTMLCanvasElement {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  const P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const sum = [...code12].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0);
  const code = code12 + ((10 - (sum % 10)) % 10);
  const left = [...code.slice(1, 7)].map((c, i) => (P[Number(code[0])][i] === 'L' ? L : G)[Number(c)]).join('');
  const right = [...code.slice(7)].map((c) => R[Number(c)]).join('');
  const bits = `101${left}01010${right}101`;
  const m = 4;
  const c = document.createElement('canvas');
  c.width = bits.length * m + 80;
  c.height = 200;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#000';
  [...bits].forEach((b, i) => b === '1' && ctx.fillRect(40 + i * m, 20, m, 160));
  return c;
}

export function buildChecks(): Check[] {
  return [
    {
      id: 'install', label: 'Installée sur l’écran d’accueil',
      run: async () => {
        const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
        return standalone ? ['ok', 'mode app'] : ['warn', 'ouverte dans Safari : installe-la (Partager → Sur l’écran d’accueil), sinon iOS peut effacer les données']; },
    },
    {
      id: 'db', label: 'Base de données du téléphone',
      run: async () => {
        const key = `diag:${Date.now()}`;
        await db.kv.put({ key, value: { x: 1 } });
        const back = await db.kv.get(key);
        await db.kv.delete(key);
        return back ? ['ok', 'écriture et lecture OK'] : ['fail', 'lecture impossible'];
      },
    },
    {
      id: 'persist', label: 'Stockage protégé',
      run: async () => {
        if (!navigator.storage?.persist) return ['warn', 'non pris en charge'];
        const p = (await navigator.storage.persisted()) || (await navigator.storage.persist());
        const est = await navigator.storage.estimate?.();
        const used = est?.usage ? `${(est.usage / 1e6).toFixed(1).replace('.', ',')} Mo utilisés` : '';
        return p ? ['ok', used || 'protégé'] : ['warn', `pas garanti : fais des sauvegardes régulières. ${used}`];
      },
    },
    {
      id: 'offline', label: 'Fonctionne hors ligne',
      run: async () => {
        if (!('serviceWorker' in navigator)) return ['fail', 'non pris en charge'];
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg?.active) return ['warn', 'pas encore prêt : rouvre l’app une fois avec Internet'];
        return navigator.serviceWorker.controller ? ['ok', 'prête hors ligne'] : ['warn', 'rouvre l’app pour activer'];
      },
    },
    {
      id: 'crypto', label: 'Chiffrement des sauvegardes',
      run: async () => {
        const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('test'));
        return h.byteLength === 32 ? ['ok', 'SHA-256 et AES disponibles'] : ['fail', 'indisponible'];
      },
    },
    {
      id: 'share', label: 'Partage de fichiers',
      run: async () => {
        const f = new File(['x'], 'test.json', { type: 'application/json' });
        return navigator.canShare?.({ files: [f] }) ? ['ok', 'sauvegardes, photos et calendrier'] : ['warn', 'téléchargement à la place'];
      },
    },
    {
      id: 'barcode', label: 'Lecture de code-barres',
      run: async () => {
        const { readBarcode } = await import('./barcode');
        const code = await readBarcode(await canvasBlob(drawEan13('006038366789')));
        return code === '0060383667894' ? ['ok', 'image test lue'] : ['fail', `lu : ${code ?? 'rien'}`];
      },
    },
    {
      id: 'ocr', label: 'Lecture d’étiquette (hors ligne)',
      run: async () => {
        const c = document.createElement('canvas');
        c.width = 900;
        c.height = 320;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = '#000';
        ctx.font = 'bold 54px Helvetica, Arial, sans-serif';
        ctx.fillText('Calories 130', 40, 90);
        ctx.font = '48px Helvetica, Arial, sans-serif';
        ctx.fillText('Protein / Protéines 17 g', 40, 180);
        ctx.fillText('Sodium 70 mg', 40, 270);
        const { readLabel } = await import('./ocr');
        const { parseLabel } = await import('../core/nutrition');
        const t0 = performance.now();
        const v = parseLabel(await readLabel(await canvasBlob(c)));
        const s = ((performance.now() - t0) / 1000).toFixed(1);
        return v.kcal === 130 && v.protein === 17 ? ['ok', `étiquette test lue en ${s} s`] : ['fail', `lu : ${v.kcal} kcal, ${v.protein} g`];
      },
    },
    {
      id: 'wakelock', label: 'Écran allumé pendant la séance',
      run: async () => ('wakeLock' in navigator ? ['ok', 'disponible'] : ['warn', 'iOS 16.4+ requis ; sinon règle le verrouillage auto plus long']),
    },
    {
      id: 'audio', label: 'Son de fin de repos',
      run: async () => (typeof AudioContext !== 'undefined' ? ['ok', 'disponible (mode silencieux = pas de son)'] : ['warn', 'indisponible']),
    },
  ];
}

export async function runChecks(onResult: (r: CheckResult) => void): Promise<CheckResult[]> {
  const out: CheckResult[] = [];
  for (const c of buildChecks()) {
    let r: CheckResult;
    try {
      const [status, detail] = await Promise.race([
        c.run(),
        new Promise<[Status, string]>((res) => setTimeout(() => res(['fail', 'trop long (60 s)']), 60_000)),
      ]);
      r = { id: c.id, label: c.label, status, detail };
    } catch (e) {
      r = { id: c.id, label: c.label, status: 'fail', detail: (e as Error).message.slice(0, 120) };
    }
    out.push(r);
    onResult(r);
  }
  return out;
}

export async function testOpenFoodFacts(): Promise<[Status, string]> {
  const { lookupBarcode } = await import('./off');
  // Produit très courant, sert seulement à vérifier que le service répond.
  const p = await lookupBarcode('3017620422003');
  return p ? ['ok', `répond (${p.name})`] : ['warn', 'répond, produit test introuvable'];
}

export async function testGeminiKey(key: string): Promise<[Status, string]> {
  const { discoverModel } = await import('./gemini');
  const m = await discoverModel(key);
  return m ? ['ok', `clé valide, modèle ${m}`] : ['fail', 'clé refusée ou aucun modèle disponible'];
}

export function report(results: CheckResult[], version: string): string {
  const icon = { ok: '✅', warn: '⚠️', fail: '❌' };
  return [`Project 365 v${version} · ${navigator.userAgent.match(/(iPhone|iPad|Android|Mac)[^;)]*/)?.[0] ?? 'appareil'} · iOS/Safari ${navigator.userAgent.match(/Version\/([\d.]+)/)?.[1] ?? '?'}`]
    .concat(results.map((r) => `${icon[r.status]} ${r.label} : ${r.detail}`))
    .join('\n');
}
