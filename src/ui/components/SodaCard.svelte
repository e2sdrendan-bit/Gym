<script lang="ts">
  import { app } from '../store.svelte';
  import { getKV, setKV } from '../../db/repo';
  import * as nrepo from '../../db/nutritionRepo';
  import { sodaTarget, sugarAvoided, type SodaPlan } from '../../core/soda';
  import { today } from '../../core/dates';

  let plan = $state<SodaPlan | null | undefined>(undefined);
  let count = $state(0);
  let avoided = $state(0);
  let baseline = $state(3);
  let hidden = $state(false);

  $effect(() => {
    app.version;
    (async () => {
      hidden = (await getKV<boolean>('sodaHidden')) ?? false;
      plan = (await getKV<SodaPlan>('sodaPlan')) ?? null;
      count = await nrepo.sodaCount(today());
      if (plan) avoided = sugarAvoided(plan, await nrepo.sodaCounts(plan.start));
    })();
  });

  const target = $derived(plan ? sodaTarget(plan, today()) : 0);

  async function startPlan() {
    await setKV('sodaPlan', { start: today(), baseline: Math.max(1, Math.round(baseline)) });
    app.bump();
  }
  async function add() {
    await nrepo.addSoda(today());
    app.bump();
  }
  async function remove() {
    await nrepo.removeSoda(today());
    app.bump();
  }
  async function hide() {
    await setKV('sodaHidden', true);
    app.bump();
  }
</script>

{#if !hidden && plan !== undefined}
  <div class="card">
    <div class="label">Boissons sucrées</div>
    {#if !plan}
      <div class="small">Plan pour réduire graduellement : 1 canette de moins par jour, chaque semaine. Combien en bois-tu par jour en ce moment ?</div>
      <div class="row">
        <input type="number" inputmode="numeric" min="1" max="15" bind:value={baseline} aria-label="Canettes par jour actuellement" style="width: 90px" />
        <button class="btn primary" style="flex: 1; min-height: 48px; font-size: 15px" onclick={startPlan}>Commencer le plan</button>
      </div>
      <button class="link" onclick={hide}>Pas pour moi</button>
    {:else}
      <div class="between">
        <div>
          <span style="font-size: 22px; font-weight: 800; color: {count > target ? 'var(--amber)' : 'inherit'}">{count}</span>
          <span class="muted"> / {target === 0 ? '0 (objectif atteint : aucune)' : `${target} max aujourd’hui`}</span>
        </div>
        <div class="row" style="gap: 6px">
          <button class="btn" style="width: 44px; padding: 0" aria-label="Retirer une canette" onclick={remove} disabled={!count}>−</button>
          <button class="btn" onclick={add}>+ 1 canette</button>
        </div>
      </div>
      <div class="small muted">
        {#if count > target}Une de plus que prévu : pas grave, demain on revient au plan.{:else if avoided > 0}≈ {Math.round(avoided)} g de sucre évités depuis le début.{:else}Envie ? Eau pétillante ou cola zéro : même geste, sans le sucre.{/if}
      </div>
    {/if}
  </div>
{/if}
