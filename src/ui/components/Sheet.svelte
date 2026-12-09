<script lang="ts">
  import type { Snippet } from 'svelte';
  let { open = $bindable(), title, onclose, children }: { open: boolean; title: string; onclose?: () => void; children: Snippet } = $props();
  function close() {
    if (onclose) onclose();
    else open = false;
  }
</script>

{#if open}
  <div class="sheet-bg" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) close(); }}>
    <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div class="between">
        <div class="h2">{title}</div>
        <button class="btn" style="width: 44px; padding: 0" aria-label="Fermer" onclick={close}>✕</button>
      </div>
      {@render children()}
    </div>
  </div>
{/if}
