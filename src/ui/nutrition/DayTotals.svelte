<script lang="ts">
  import type { Macros, Targets } from '../../core/nutrition';
  let { total, targets }: { total: Macros; targets: Targets | null } = $props();
  const pct = (v: number, t: number) => Math.min(100, Math.round((v / Math.max(1, t)) * 100));
</script>

<div class="card">
  <div class="between">
    <div><span style="font-size: 28px; font-weight: 800">{Math.round(total.kcal).toLocaleString('fr-CA')}</span> <span class="muted small">kcal</span></div>
    {#if targets}<span class="small muted">repère {targets.kcalLow.toLocaleString('fr-CA')}–{targets.kcalHigh.toLocaleString('fr-CA')}</span>{/if}
  </div>
  {#if targets}
    <div class="progress"><div style="width: {pct(total.kcal, targets.kcalLow)}%"></div></div>
    <div class="grid3" style="margin-top: 4px">
      <div class="stack" style="gap: 4px"><span class="small muted">Protéines</span><b>{Math.round(total.protein)} / {targets.protein} g</b><div class="progress"><div style="width: {pct(total.protein, targets.protein)}%; background: var(--green)"></div></div></div>
      <div class="stack" style="gap: 4px"><span class="small muted">Fibres</span><b>{Math.round(total.fiber)} / {targets.fiber} g</b><div class="progress"><div style="width: {pct(total.fiber, targets.fiber)}%; background: var(--blue)"></div></div></div>
      <div class="stack" style="gap: 4px"><span class="small muted">Gluc. · Lip.</span><b>{Math.round(total.carbs)} · {Math.round(total.fat)} g</b></div>
    </div>
  {:else}
    <div class="small muted">Ajoute taille, poids et date de naissance dans Profil pour voir tes repères.</div>
  {/if}
</div>
