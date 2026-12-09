<script lang="ts">
  import { app } from '../store.svelte';
  import * as body from '../../db/bodyRepo';
  import { EVIDENCE_LABELS, SUPPLEMENTS, type Evidence } from '../../data/supplements';

  let active = $state<string[]>([]);
  $effect(() => {
    app.version;
    body.activeSupplements().then((a) => (active = a));
  });

  async function toggle(id: string) {
    const next = active.includes(id) ? active.filter((x) => x !== id) : [...active, id];
    await body.setActiveSupplements(next);
    app.bump();
  }

  const color: Record<Evidence, string> = { A: 'var(--green)', B: 'var(--blue)', C: 'var(--amber)', D: 'var(--red)' };
  const cost = $derived(active.reduce((a, id) => a + (SUPPLEMENTS.find((s) => s.id === id)?.monthlyCost ?? 0), 0));
</script>

<div class="banner small">Aucun supplément n’est obligatoire. Dans l’ordre : sommeil, entraînement, protéines. Ensuite seulement, la créatine.</div>
{#if active.length}<div class="small muted">Coût estimé de ce que tu prends : ≈ {cost} $ / mois. Coche-les chaque jour sur l’écran Aujourd’hui.</div>{/if}

{#each SUPPLEMENTS as s (s.id)}
  <details class="card">
    <summary class="between" style="list-style: none; cursor: pointer">
      <span style="font-weight: 600">{s.name}</span>
      <span class="pill" style="color: {color[s.evidence]}">{EVIDENCE_LABELS[s.evidence]}</span>
    </summary>
    <div class="small">{s.verdict}</div>
    {#if s.dose}<div class="small"><b>Dose :</b> {s.dose}</div>{/if}
    {#if s.when}<div class="small"><b>Quand :</b> {s.when}</div>{/if}
    {#if s.caution}<div class="small" style="color: var(--amber)">{s.caution}</div>{/if}
    <div class="small muted">Sources : {s.sources.join(' ; ')}</div>
    {#if s.trackable}
      <button class="btn" class:primary={!active.includes(s.id)} onclick={() => toggle(s.id)}>{active.includes(s.id) ? 'Je n’en prends plus' : 'J’en prends : suivre chaque jour'}</button>
    {/if}
  </details>
{/each}
<div class="small muted">Ceci n’est pas un avis médical. En cas de problème de santé ou de médicaments, parles-en à un pharmacien.</div>
