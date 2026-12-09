<script lang="ts">
  import type { Macros } from '../../core/nutrition';
  let { m = $bindable() }: { m: Macros } = $props();
  const fields: { k: keyof Macros; label: string; unit: string }[] = [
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
