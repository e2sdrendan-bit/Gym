#!/usr/bin/env node
// Bloque tout commit ou déploiement qui contiendrait des données personnelles.
// Les motifs interdits ne sont PAS dans le dépôt : ils viennent de la variable
// d'environnement PII_PATTERNS (secret GitHub Actions ou fichier local .pii-patterns, ignoré par git).
// Format : un motif par ligne (ou séparés par des virgules), insensible à la casse.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

let raw = process.env.PII_PATTERNS ?? '';
if (!raw && existsSync('.pii-patterns')) raw = readFileSync('.pii-patterns', 'utf8');
const patterns = raw.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
if (patterns.length === 0) {
  console.error('check-pii : aucun motif fourni (PII_PATTERNS ou .pii-patterns). Vérification impossible.');
  process.exit(process.env.CI ? 1 : 0);
}

const files = execSync('git ls-files -z', { encoding: 'utf8' }).split('\0').filter(Boolean);
const hits = [];
for (const f of files) {
  if (/\.(png|ico|jpg|jpeg|webp|woff2?)$/i.test(f)) continue;
  const text = readFileSync(f, 'utf8').toLowerCase();
  for (const p of patterns) if (text.includes(p.toLowerCase())) hits.push(`${f} : motif n° ${patterns.indexOf(p) + 1}`);
}
// Historique git : messages et auteurs des commits.
const log = execSync('git log --format=%an%n%ae%n%s%n%b', { encoding: 'utf8' }).toLowerCase();
for (const p of patterns) if (log.includes(p.toLowerCase())) hits.push(`historique git : motif n° ${patterns.indexOf(p) + 1}`);

if (hits.length) {
  console.error('Données personnelles détectées :\n' + hits.join('\n'));
  process.exit(1);
}
console.log(`check-pii : OK (${files.length} fichiers, ${patterns.length} motifs).`);
