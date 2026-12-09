<script lang="ts">
  import { app } from '../store.svelte';
  import * as repo from '../../db/repo';
  import { today } from '../../core/dates';
  import { computeReadiness, SLEEP_BUCKETS, sleepHours, bucketFromHours } from '../../core/readiness';
  import type { CheckIn } from '../../core/types';
  import Icon from '../components/Icon.svelte';

  const date = today();
  let c = $state<CheckIn>({ date, sleepBucket: 3, energy: 1, soreness: 0, stress: 0, pain: false, sick: false, bedtime: '', waketime: '' });

  $effect(() => {
    (async () => {
      const existing = await repo.getCheckIn(date);
      if (existing) c = { ...existing, bedtime: existing.bedtime ?? '', waketime: existing.waketime ?? '' };
      else {
        const last = (await repo.recentCheckIns(1))[0];
        if (last) c = { ...c, bedtime: last.bedtime ?? '', waketime: last.waketime ?? '' };
      }
    })();
  });

  const hours = $derived(c.bedtime && c.waketime ? sleepHours(c.bedtime, c.waketime) : null);
  $effect(() => {
    if (hours !== null) c.sleepBucket = bucketFromHours(hours);
  });
  const result = $derived(computeReadiness(c));
  const dot = { green: 'var(--green)', yellow: 'var(--amber)', red: 'var(--red)' };

  async function save() {
    await repo.saveCheckIn({ ...$state.snapshot(c), bedtime: c.bedtime || undefined, waketime: c.waketime || undefined });
    app.overlay = null;
    app.bump();
  }
</script>

<div class="screen full">
  <div class="between">
    <h1 class="title" style="font-size: 26px">Comment ça va ?</h1>
    <button class="btn" style="width: 44px; padding: 0" aria-label="Fermer" onclick={() => (app.overlay = null)}><Icon name="close" size={18} /></button>
  </div>

  <div class="stack">
    <span class="label">Sommeil cette nuit</span>
    <div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px">
      {#each SLEEP_BUCKETS as label, i (label)}
        <button class="choice" class:on={c.sleepBucket === i} onclick={() => { c.sleepBucket = i as CheckIn['sleepBucket']; c.bedtime = ''; c.waketime = ''; }}>{label}</button>
      {/each}
    </div>
    <details>
      <summary class="small muted" style="min-height: 32px">Entrer mes heures (facultatif)</summary>
      <div class="grid2" style="margin-top: 6px">
        <label class="stack"><span class="small muted">Couché à</span><input type="time" bind:value={c.bedtime} /></label>
        <label class="stack"><span class="small muted">Levé à</span><input type="time" bind:value={c.waketime} /></label>
      </div>
      {#if hours !== null}<div class="small muted">≈ {String(hours).replace('.', ',')} h</div>{/if}
    </details>
  </div>

  {#each [['energy', 'Énergie', ['En forme', 'Normal', 'Épuisé']], ['soreness', 'Courbatures', ['Aucune', 'Un peu', 'Beaucoup']], ['stress', 'Stress', ['Bas', 'Moyen', 'Élevé']]] as const as [key, label, opts] (key)}
    <div class="stack">
      <span class="label">{label}</span>
      <div class="grid3">
        {#each opts as o, i (o)}
          <button class="choice" class:on={c[key] === i} onclick={() => (c[key] = i as 0 | 1 | 2)}>{o}</button>
        {/each}
      </div>
    </div>
  {/each}

  <div class="stack">
    <span class="label">Douleur ou malade ?</span>
    <div class="grid3">
      <button class="choice" class:on={!c.pain && !c.sick} onclick={() => { c.pain = false; c.sick = false; }}>Non</button>
      <button class="choice" class:on={c.pain} onclick={() => (c.pain = !c.pain)}>Douleur</button>
      <button class="choice" class:on={c.sick} onclick={() => (c.sick = !c.sick)}>Malade</button>
    </div>
    {#if c.pain}<input placeholder="Où ? (ex. épaule droite)" bind:value={c.painNote} />{/if}
  </div>

  <div class="card row" style="align-items: flex-start">
    <div class="dot" style="margin-top: 5px; background: {dot[result.level]}"></div>
    <div><div style="font-weight: 700">{result.title}</div><div class="small muted">{result.advice}</div></div>
  </div>
  <button class="btn primary block" onclick={save}>Enregistrer</button>
</div>
