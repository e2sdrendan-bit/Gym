<script lang="ts">
  import { MICRO_INFO, MICRO_KEYS, type Macros } from '../../core/nutrition';
  let { m }: { m: Macros } = $props();
  const shown = $derived(MICRO_KEYS.filter((k) => m[k] !== undefined && ['sugar', 'satFat', 'sodium', 'potassium', 'calcium', 'iron'].includes(k)));
  const fmt = (v: number, d: number) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('fr-CA');
</script>

{#if shown.length}
  <div class="small muted">{shown.map((k) => `${MICRO_INFO[k].label} ${fmt(m[k]!, MICRO_INFO[k].dec)} ${MICRO_INFO[k].unit}`).join(' · ')}</div>
{/if}
