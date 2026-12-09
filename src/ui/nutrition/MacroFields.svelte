<script lang="ts">
  import { MICRO_INFO, MICRO_KEYS, type Macros } from '../../core/nutrition';
  let { m = $bindable() }: { m: Macros } = $props();
  const fields: { k: 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber'; label: string; unit: string }[] = [
    { k: 'kcal', label: 'Calories', unit: 'kcal' },
    { k: 'protein', label: 'Protéines', unit: 'g' },
    { k: 'carbs', label: 'Glucides', unit: 'g' },
    { k: 'fat', label: 'Lipides', unit: 'g' },
    { k: 'fiber', label: 'Fibres', unit: 'g' },
  ];
</script>

<div class="grid2">
  {#each fields as f}
    <label class="stack" style="gap: 4px">
      <span class="small muted">{f.label} ({f.unit})</span>
      <input type="number" inputmode="decimal" min="0" step="any" bind:value={m[f.k]} />
    </label>
  {/each}
</div>
<details>
  <summary class="small muted" style="min-height: 44px; display: flex; align-items: center">Sucres, sodium, potassium et plus</summary>
  <div class="grid2 micro">
    {#each MICRO_KEYS as k}
      <label class="stack" style="gap: 4px">
        <span class="small muted">{MICRO_INFO[k].label} ({MICRO_INFO[k].unit})</span>
        <input type="number" inputmode="decimal" min="0" step="any" placeholder="?" bind:value={m[k]} />
      </label>
    {/each}
  </div>
</details>
