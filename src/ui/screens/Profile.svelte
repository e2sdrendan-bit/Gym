<script lang="ts">
  import { app } from '../store.svelte';
  import * as repo from '../../db/repo';
  import { db } from '../../db/repo';
  import { serializeBackup, parseBackup, importBackup, isEncryptedBackup, type ParsedBackup } from '../../db/backup';
  import { daysBetween, today } from '../../core/dates';
  import { getExercise } from '../../data/exercises';
  import type { Profile } from '../../db/schema';
  import { getSecret, setSecret } from '../../db/nutritionRepo';

  let edit = $state<Profile>($state.snapshot(app.profile!) as Profile);
  let weightLb = $state<number | null>(app.profile!.weightKg ? Math.round(app.profile!.weightKg * 2.20462) : null);
  let saved = $state(false);
  let lastBackup = $state<string | undefined>();
  let persisted = $state<boolean | null>(null);
  let pw = $state('');
  let busy = $state(false);
  let msg = $state<{ kind: 'ok' | 'err'; text: string } | null>(null);
  let importText = $state<string | null>(null);
  let importPw = $state('');
  let preview = $state<ParsedBackup | null>(null);
  let confirmWipe = $state(false);
  let hasKey = $state(false);
  let keyInput = $state('');

  $effect(() => {
    app.version;
    getSecret('gemini').then((k) => (hasKey = !!k));
  });

  async function saveKey(k: string | null) {
    await setSecret('gemini', k);
    keyInput = '';
    app.bump();
    app.say(k ? 'Clé enregistrée' : 'Clé retirée');
  }

  $effect(() => {
    app.version;
    repo.getKV<string>('lastVerifiedBackup').then((v) => (lastBackup = v));
    navigator.storage?.persisted?.().then((v) => (persisted = v)).catch(() => (persisted = null));
  });

  async function saveProfile() {
    if (!edit.startDate) return;
    edit.weightKg = weightLb ? Math.round((weightLb / 2.20462) * 10) / 10 : undefined;
    await repo.saveProfile($state.snapshot(edit) as Profile);
    if (weightLb) await repo.addBodyMetric(today(), weightLb / 2.20462).catch(() => {});
    app.profile = $state.snapshot(edit) as Profile;
    app.bump();
    saved = true;
    setTimeout(() => (saved = false), 2000);
  }

  async function exportBackup() {
    busy = true;
    msg = null;
    try {
      const text = await serializeBackup(db, pw || undefined);
      // Vérification : on relit le fichier produit et on contrôle son empreinte avant de le livrer.
      await parseBackup(text, pw || undefined);
      const name = `project365-${today()}${pw ? '-chiffre' : ''}.json`;
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Sauvegarde Project 365' });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
      await repo.setKV('lastVerifiedBackup', new Date().toISOString());
      msg = { kind: 'ok', text: `Sauvegarde vérifiée (empreinte SHA-256 OK)${pw ? ', chiffrée' : ''}. Garde-la dans Fichiers ou iCloud Drive.` };
      app.bump();
    } catch (e) {
      const err = e as Error;
      msg = err.name === 'AbortError' ? { kind: 'err', text: 'Sauvegarde annulée.' } : { kind: 'err', text: `Échec : ${err.message}` };
    } finally {
      busy = false;
    }
  }

  async function pickFile(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    importText = await f.text();
    preview = null;
    msg = null;
    if (!isEncryptedBackup(importText)) await checkImport();
  }

  async function checkImport() {
    if (!importText) return;
    try {
      preview = await parseBackup(importText, importPw || undefined);
    } catch (e) {
      msg = { kind: 'err', text: (e as Error).message };
    }
  }

  async function doImport() {
    if (!preview) return;
    await importBackup(db, preview);
    app.profile = (await repo.getProfile()) ?? null;
    if (app.profile) edit = $state.snapshot(app.profile) as Profile;
    preview = null;
    importText = null;
    msg = { kind: 'ok', text: 'Import terminé. Tes anciennes données ont été gardées en instantané dans l’app.' };
    app.bump();
  }

  async function wipe() {
    await repo.wipeAll();
    location.reload();
  }
</script>

<div class="screen">
  <h1 class="title">Profil</h1>

  <div class="card">
    <div class="label">Sauvegarde</div>
    <div class="small">{lastBackup ? `Dernière sauvegarde vérifiée : il y a ${daysBetween(lastBackup.slice(0, 10), today())} jour(s).` : 'Aucune sauvegarde vérifiée.'}</div>
    {#if persisted === false}<div class="small" style="color: var(--amber)">Stockage non garanti par iOS : les sauvegardes sont d’autant plus importantes.</div>{/if}
    <input type="password" placeholder="Mot de passe (facultatif, pour chiffrer)" autocomplete="new-password" bind:value={pw} />
    {#if pw}<div class="small muted">Si tu perds ce mot de passe, la sauvegarde sera illisible. Personne ne peut le récupérer.</div>{/if}
    <button class="btn primary" disabled={busy} onclick={exportBackup}>{busy ? 'Vérification…' : 'Sauvegarder maintenant'}</button>
    <label class="btn ghost" style="cursor: pointer">Restaurer une sauvegarde<input type="file" accept="application/json,.json" style="display: none" onchange={pickFile} /></label>
    {#if importText && isEncryptedBackup(importText) && !preview}
      <input type="password" placeholder="Mot de passe de la sauvegarde" bind:value={importPw} />
      <button class="btn" onclick={checkImport}>Déchiffrer et vérifier</button>
    {/if}
    {#if preview}
      <div class="banner warn small">
        Sauvegarde du {preview.exportedAt.slice(0, 10)} vérifiée : {preview.counts.workouts} séances, {preview.counts.sets} séries, {preview.counts.checkIns} check-ins.
        <b>L’import remplace les données actuelles.</b>
      </div>
      <button class="btn primary" onclick={doImport}>Remplacer par cette sauvegarde</button>
    {/if}
    {#if msg}<div class="banner {msg.kind === 'err' ? 'err' : ''} small">{msg.text}</div>{/if}
  </div>

  <div class="card">
    <div class="label">Profil et programme</div>
    <label class="stack"><span class="small muted">Prénom</span><input bind:value={edit.firstName} /></label>
    <div class="grid2">
      <label class="stack"><span class="small muted">Taille (cm)</span><input type="number" bind:value={edit.heightCm} /></label>
      <label class="stack"><span class="small muted">Poids (lb)</span><input type="number" bind:value={weightLb} /></label>
    </div>
    <label class="stack"><span class="small muted">Date de naissance</span><input type="date" bind:value={edit.birthDate} /></label>
    <label class="stack"><span class="small muted">Date de départ (jour 1). Changer la date ne touche pas tes séances.</span><input type="date" bind:value={edit.startDate} /></label>
    <div class="stack"><span class="small muted">Séances par semaine</span>
      <div class="grid2">
        <button class="choice" class:on={edit.sessionsPerWeek === 3} onclick={() => (edit.sessionsPerWeek = 3)}>3</button>
        <button class="choice" class:on={edit.sessionsPerWeek === 4} onclick={() => (edit.sessionsPerWeek = 4)}>4</button>
      </div>
    </div>
    <label class="stack"><span class="small muted">Gym (changer de gym relance la calibration des charges)</span><input bind:value={edit.gymName} /></label>
    <label class="stack"><span class="small muted">Allergies, aliments à éviter</span><input bind:value={edit.allergies} /></label>
    <label class="row small"><input type="checkbox" style="width: 24px; min-height: 24px" bind:checked={edit.advanced} /> Mode avancé (afficher les RIR estimés)</label>
    <button class="btn primary" onclick={saveProfile}>{saved ? 'Enregistré ✓' : 'Enregistrer'}</button>
  </div>

  {#if Object.keys(edit.swaps).length}
    <div class="card">
      <div class="label">Remplacements permanents</div>
      {#each Object.entries(edit.swaps) as [from, to] (from)}
        <div class="between small">
          <span>{getExercise(from).fr} → {getExercise(to).fr}</span>
          <button class="link" onclick={() => { const s = { ...edit.swaps }; delete s[from]; edit.swaps = s; saveProfile(); }}>Retirer</button>
        </div>
      {/each}
    </div>
  {/if}

  <div class="card">
    <div class="label">Photo de repas (Gemini)</div>
    {#if hasKey}
      <div class="small">Clé enregistrée sur ce téléphone ✓ (jamais incluse dans les sauvegardes).</div>
      <button class="link" style="color: var(--red)" onclick={() => saveKey(null)}>Retirer la clé</button>
    {:else}
      <div class="small muted">Optionnel. Crée une clé gratuite sur aistudio.google.com (« Get API key »), puis colle-la ici. Sans clé, l’estimation manuelle fonctionne.</div>
      <input type="password" autocomplete="off" placeholder="Clé API Gemini" bind:value={keyInput} />
      <button class="btn" disabled={keyInput.trim().length < 20} onclick={() => saveKey(keyInput.trim())}>Enregistrer la clé</button>
    {/if}
    <div class="small muted">Une photo n’est envoyée que si tu appuies sur « Analyser ». Avec le palier gratuit, Google peut utiliser ces photos pour améliorer ses produits.</div>
  </div>

  <button class="card row" style="text-align: left" onclick={() => (app.overlay = 'diagnostics')}>
    <div style="flex: 1"><div style="font-weight: 600">Vérifier mon iPhone</div><div class="small muted">Teste stockage, hors ligne, étiquettes, codes-barres… et prépare un rapport.</div></div>
    <span aria-hidden="true">›</span>
  </button>

  <div class="card small">
    <div class="label">À propos</div>
    <div>Tes données restent sur cet appareil. Seules exceptions, si tu les utilises : le numéro d’un code-barres (Open Food Facts) et la photo d’un repas que tu choisis d’analyser (Gemini).</div>
    <div class="muted">Programme fondé sur : Schoenfeld 2016–2017, Pelland 2024, Refalo 2023, Singer 2024, Zourdos 2016, Bell 2023, Morton 2018, Iraki 2019, directives canadiennes SCPE. Aucune méthode n’est présentée comme universellement optimale.</div>
    <div class="muted">Cette app ne remplace pas un avis médical. Douleur qui persiste : consulte un physiothérapeute ou un médecin.</div>
    <div class="muted">Version {__APP_VERSION__}</div>
  </div>

  {#if !confirmWipe}
    <button class="link" style="color: var(--red)" onclick={() => (confirmWipe = true)}>Effacer toutes les données…</button>
  {:else}
    <div class="banner err small">Tout sera effacé de ce téléphone. Fais une sauvegarde avant.</div>
    <button class="btn danger" onclick={wipe}>Oui, tout effacer</button>
    <button class="link" onclick={() => (confirmWipe = false)}>Annuler</button>
  {/if}
</div>
