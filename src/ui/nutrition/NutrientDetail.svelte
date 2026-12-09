<script lang="ts">
  import { MICRO_INFO, MICRO_KEYS, microRefs, type Macros } from '../../core/nutrition';
  let { total, entries, age, kcalRef }: { total: Macros; entries: { macros: Macros }[]; age: number | null; kcalRef: number } = $props();
  const refs = $derived(microRefs(age, kcalRef));
  const fmt = (v: number, d: number) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('fr-CA');
  const missing = (k: (typeof MICRO_KEYS)[number]) => entries.filter((e) => e.macros[k] === undefined).length;
  let open = $state<string | null>(null);
</script>

<details class="card">
  <summary style="font-weight: 600; min-height: 32px; display: flex; align-items: center">Détail : sucres, sodium, potassium…</summary>
  {#each MICRO_KEYS as k (k)}
    {@const r = refs[k]}
    {@const v = total[k] ?? 0}
    {@const pct = Math.min(100, (v / r.value) * 100)}
    {@const over = r.kind === 'limite' && v > r.value}
    {@const miss = missing(k)}
    <button style="text-align: left; display: block; width: 100%; padding: 4px 0" onclick={() => (open = open === k ? null : k)}>
      <div class="between small">
        <span>{MICRO_INFO[k].label}</span>
        <span><b style="color: {over ? 'var(--amber)' : 'inherit'}">{fmt(v, MICRO_INFO[k].dec)}</b> <span class="muted">/ {r.kind === 'limite' ? 'max ' : ''}{fmt(r.value, 0)} {MICRO_INFO[k].unit}</span></span>
      </div>
      <div class="progress" style="height: 5px; margin-top: 4px"><div style="width: {pct}%; background: {r.kind === 'limite' ? (over ? 'var(--amber)' : 'var(--muted)') : r.kind === 'info' ? 'var(--muted)' : pct >= 100 ? 'var(--green)' : 'var(--blue)'}"></div></div>
      {#if miss}<div class="small muted">{miss} aliment{miss > 1 ? 's' : ''} sans cette donnée : le vrai total est plus élevé.</div>{/if}
      {#if open === k}<div class="small muted" style="margin-top: 4px">{r.note}</div>{/if}
    </button>
  {/each}
  <div class="small muted">Barre bleue = besoin à atteindre · barre grise = limite à ne pas dépasser. Valeurs pour un homme de ton âge (Santé Canada). Touche une ligne pour savoir où en trouver.</div>
</details>
