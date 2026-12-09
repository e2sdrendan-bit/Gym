<script lang="ts">
  import Icon from './Icon.svelte';
  let { label, value = $bindable(), step = 1, min = 0, max = 2000, suffix = '', display }: {
    label: string; value: number; step?: number; min?: number; max?: number; suffix?: string; display?: string;
  } = $props();
  const round = (v: number) => Math.round(v * 100) / 100;
</script>

<div class="card" style="padding: 10px; gap: 4px; text-align: center">
  <div class="label">{label}</div>
  <div class="between">
    <button class="btn" style="width: 48px; padding: 0" aria-label="{label} : moins" onclick={() => (value = Math.max(min, round(value - step)))}><Icon name="minus" /></button>
    <div style="font-size: 22px; font-weight: 800; white-space: nowrap">{display ?? value}<span class="small muted" style="font-weight: 600">{suffix}</span></div>
    <button class="btn" style="width: 48px; padding: 0" aria-label="{label} : plus" onclick={() => (value = Math.min(max, round(value + step)))}><Icon name="plus" /></button>
  </div>
</div>
