<script lang="ts">
  import { app } from '../store.svelte';
  import * as nrepo from '../../db/nutritionRepo';
  import type { FoodLogEntry } from '../../db/schema';
  import { addDays, longDate, today } from '../../core/dates';
  import { addMacros, dayFeedback, ZERO, type Targets } from '../../core/nutrition';
  import Sheet from '../components/Sheet.svelte';
  import DayTotals from './DayTotals.svelte';
  import AddFood from './AddFood.svelte';
  import MacroFields from './MacroFields.svelte';
  import NutrientDetail from './NutrientDetail.svelte';

  let { targets, age }: { targets: Targets | null; age: number | null } = $props();

  let date = $state(today());
  let entries = $state<FoodLogEntry[]>([]);
  let favKeys = $state<Set<string>>(new Set());
  let adding = $state(false);
  let editing = $state<FoodLogEntry | null>(null);

  const key = (e: FoodLogEntry) => `${e.name}|${e.grams ?? ''}`;

  $effect(() => {
    app.version;
    const d = date;
    nrepo.dayLog(d).then((r) => (entries = r));
    nrepo.favorites().then((f) => (favKeys = new Set(f.map(key))));
  });

  const total = $derived(entries.reduce((a, e) => addMacros(a, e.macros), ZERO));
  const feedback = $derived(dayFeedback(total, targets));
  const SOURCE: Record<string, string> = { photo_ia: 'photo · Gemini', estimation: 'estimation', etiquette: 'étiquette', code_barres: 'code-barres', base: '', manuel: '', recette: 'recette' };

  async function fav(e: FoodLogEntry) {
    const on = await nrepo.toggleFavorite($state.snapshot(e) as FoodLogEntry);
    app.say(on ? 'Ajouté aux favoris' : 'Retiré des favoris');
    app.bump();
  }

  async function saveEdit() {
    if (!editing?.id) return;
    await nrepo.updateLog(editing.id, { name: editing.name, macros: $state.snapshot(editing.macros) });
    editing = null;
    app.bump();
  }

  async function remove() {
    if (!editing?.id) return;
    await nrepo.deleteLog(editing.id);
    editing = null;
    app.bump();
  }
</script>

<div class="between">
  <button class="btn" style="width: 48px; padding: 0" aria-label="Jour précédent" onclick={() => (date = addDays(date, -1))}>‹</button>
  <b>{date === today() ? "Aujourd'hui" : longDate(date)}</b>
  <button class="btn" style="width: 48px; padding: 0" aria-label="Jour suivant" disabled={date >= today()} onclick={() => (date = addDays(date, 1))}>›</button>
</div>

<DayTotals {total} {targets} />
{#if entries.length}<NutrientDetail {total} {entries} {age} kcalRef={targets ? (targets.kcalLow + targets.kcalHigh) / 2 : 0} />{/if}
{#each feedback as f}<div class="small muted">{f}</div>{/each}

<button class="btn primary block" onclick={() => (adding = true)}>+ Ajouter ce que j’ai mangé</button>

{#if entries.length}
  <div class="stack">
    {#each entries as e (e.id)}
      <div class="card" style="flex-direction: row; align-items: center; gap: 10px; padding: 10px">
        {#if e.thumb}<img src={e.thumb} alt="" style="width: 44px; height: 44px; object-fit: cover; border-radius: 10px" />{/if}
        <button style="flex: 1; text-align: left" onclick={() => (editing = $state.snapshot(e) as FoodLogEntry)}>
          <div style="font-weight: 600">{e.name}</div>
          <div class="small muted">{e.time} · {e.macros.kcal} kcal · {Math.round(e.macros.protein)} g prot.{SOURCE[e.source] ? ` · ${SOURCE[e.source]}` : ''}</div>
        </button>
        <button class="btn" style="width: 44px; padding: 0; color: {favKeys.has(key(e)) ? 'var(--accent)' : 'var(--muted)'}" aria-label="Favori" onclick={() => fav(e)}>★</button>
      </div>
    {/each}
  </div>
{:else}
  <div class="small muted">Rien de noté pour cette journée. Pas besoin de tout noter : même 1–2 repas par jour donnent une bonne idée.</div>
{/if}

<Sheet open={adding} title="Ajouter" onclose={() => (adding = false)}>
  <AddFood {date} onclose={() => (adding = false)} />
</Sheet>

<Sheet open={!!editing} title="Modifier" onclose={() => (editing = null)}>
  {#if editing}
    <input bind:value={editing.name} />
    <MacroFields bind:m={editing.macros} />
    {#if editing.note}<div class="small muted">{editing.note}</div>{/if}
    <button class="btn primary block" onclick={saveEdit}>Enregistrer</button>
    <button class="btn danger block" onclick={remove}>Supprimer</button>
  {/if}
</Sheet>
