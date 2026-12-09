<script lang="ts">
  import { app } from '../store.svelte';
  import { daysBetween, mondayOf, today } from '../../core/dates';
  import { computeTargets } from '../../core/nutrition';
  import Journal from '../nutrition/Journal.svelte';
  import Planner from '../nutrition/Planner.svelte';
  import Grocery from '../nutrition/Grocery.svelte';
  import Supplements from '../nutrition/Supplements.svelte';

  type Sub = 'journal' | 'repas' | 'epicerie' | 'supp';
  let sub = $state<Sub>('journal');
  let weekStart = $state(mondayOf(today()));

  const p = $derived(app.profile!);
  const age = $derived(p.birthDate ? Math.floor(daysBetween(p.birthDate, today()) / 365.25) : null);
  const targets = $derived(computeTargets({ weightKg: p.weightKg, heightCm: p.heightCm, age }));
</script>

<div class="screen">
  <h1 class="title">Nutrition</h1>
  <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px">
    <button class="choice" style="padding: 0 4px; font-size: 13px" class:on={sub === 'journal'} onclick={() => (sub = 'journal')}>Journal</button>
    <button class="choice" style="padding: 0 4px; font-size: 13px" class:on={sub === 'repas'} onclick={() => (sub = 'repas')}>Repas</button>
    <button class="choice" style="padding: 0 4px; font-size: 13px" class:on={sub === 'epicerie'} onclick={() => (sub = 'epicerie')}>Épicerie</button>
    <button class="choice" style="padding: 0 4px; font-size: 13px" class:on={sub === 'supp'} onclick={() => (sub = 'supp')}>Supplé&shy;ments</button>
  </div>

  {#if sub === 'journal'}
    <Journal {targets} {age} />
  {:else if sub === 'repas'}
    <Planner {targets} bind:weekStart />
  {:else if sub === 'epicerie'}
    <Grocery {weekStart} />
  {:else}
    <Supplements />
  {/if}

  {#if targets && sub === 'journal'}
    <details class="card">
      <summary style="font-weight: 600">D’où viennent ces repères ?</summary>
      <div class="small muted">Calories : formule Mifflin-St Jeor × activité, + léger surplus pour gagner du muscle. Protéines : 1,6 g/kg (Morton 2018), utile jusqu’à ≈ {targets.proteinMax} g. Fibres : 14 g par 1000 kcal. La vraie référence reste ton poids : s’il ne bouge pas en 3–4 semaines, on ajoute ≈ 200 kcal.</div>
    </details>
  {/if}
  {#if p.allergies}<div class="small muted">Exclus des recettes : {p.allergies}</div>{/if}
</div>
