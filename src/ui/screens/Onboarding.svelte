<script lang="ts">
  import { app } from '../store.svelte';
  import { saveProfile, requestPersistentStorage } from '../../db/repo';
  import { nextMonday, today } from '../../core/dates';
  import type { Profile } from '../../db/schema';

  let firstName = $state('');
  let birthDate = $state('');
  let heightCm = $state<number | null>(null);
  let weightLb = $state<number | null>(null);
  let spw = $state<3 | 4>(3);
  let minutes = $state(60);
  let startDate = $state(nextMonday(today()));
  let gymName = $state('');
  let allergies = $state('');
  let error = $state('');

  async function save() {
    error = '';
    if (!firstName.trim()) return (error = 'Ton prénom suffit pour commencer.');
    if (!startDate) return (error = 'Choisis une date de départ (modifiable plus tard).');
    if (heightCm !== null && (heightCm < 120 || heightCm > 230)) return (error = 'Taille à vérifier (en cm).');
    if (weightLb !== null && (weightLb < 60 || weightLb > 600)) return (error = 'Poids à vérifier (en lb).');
    const p: Profile = {
      firstName: firstName.trim(),
      birthDate: birthDate || undefined,
      heightCm: heightCm ?? undefined,
      weightKg: weightLb ? Math.round((weightLb / 2.20462) * 10) / 10 : undefined,
      allergies: allergies.trim(),
      unit: 'lb',
      sessionsPerWeek: spw,
      sessionMinutes: minutes,
      startDate,
      gymName: gymName.trim() || 'Mon gym',
      swaps: {},
      advanced: false,
      createdAt: new Date().toISOString(),
    };
    await saveProfile(p);
    await requestPersistentStorage();
    app.profile = p;
    app.bump();
    window.scrollTo(0, 0);
  }
</script>

<div class="screen full">
  <div class="label" style="color: var(--accent)">Project 365</div>
  <h1 class="title">Bienvenue</h1>
  <p class="muted">Deux minutes de configuration. Tout reste sur ton téléphone et tout est modifiable plus tard dans Profil.</p>

  <label class="stack"><span class="label">Prénom</span><input bind:value={firstName} autocomplete="given-name" /></label>
  <div class="grid2">
    <label class="stack"><span class="label">Taille (cm)</span><input type="number" inputmode="numeric" bind:value={heightCm} /></label>
    <label class="stack"><span class="label">Poids (lb, facultatif)</span><input type="number" inputmode="decimal" bind:value={weightLb} /></label>
  </div>
  <label class="stack"><span class="label">Date de naissance (facultatif)</span><input type="date" bind:value={birthDate} /></label>

  <div class="stack">
    <span class="label">Séances par semaine</span>
    <div class="grid2">
      <button class="choice" class:on={spw === 3} onclick={() => (spw = 3)}>3 (4e en bonus)</button>
      <button class="choice" class:on={spw === 4} onclick={() => (spw = 4)}>4</button>
    </div>
  </div>
  <div class="stack">
    <span class="label">Durée max d'une séance</span>
    <div class="grid3">
      {#each [45, 60, 75] as m (m)}
        <button class="choice" class:on={minutes === m} onclick={() => (minutes = m)}>{m} min</button>
      {/each}
    </div>
  </div>
  <label class="stack"><span class="label">Date de départ (jour 1)</span><input type="date" bind:value={startDate} /></label>
  <label class="stack"><span class="label">Ton gym</span><input bind:value={gymName} placeholder="Nom de ton gym" /></label>
  <label class="stack"><span class="label">Allergies ou aliments à éviter</span><input bind:value={allergies} placeholder="ex. arachides" /></label>

  {#if error}<div class="banner err">{error}</div>{/if}
  <button class="btn primary block" onclick={save}>C'est parti</button>
  <p class="small muted">Aucune donnée n'est envoyée sur Internet. Pense à faire des sauvegardes (Profil → Sauvegarder).</p>
</div>
