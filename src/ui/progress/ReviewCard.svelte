<script lang="ts">
  import type { Review } from '../../core/review';
  import { getExercise } from '../../data/exercises';
  let { r, unit }: { r: Review; unit: 'lb' | 'kg' } = $props();
  const fmt = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
  const w = (kg: number) => (unit === 'lb' ? `${fmt(kg * 2.20462)} lb` : `${fmt(kg)} kg`);
  const REASONS: Record<string, string> = { travail: 'travail', fatigue: 'fatigue', malade: 'malade', douleur: 'douleur', imprevu: 'imprévu', motivation: 'motivation' };
</script>

<div class="card">
  <div class="label">À retenir</div>
  {#each r.advice as a}<div class="small">{a.rank <= 2 ? '⚠️' : '→'} {a.text}</div>{/each}
</div>
<div class="grid2">
  <div class="card" style="gap: 2px"><div class="label">Séances</div><b style="font-size: 20px">{r.sessionsPlanned ? `${r.sessionsDone} / ${r.sessionsPlanned}` : r.sessionsDone || "–"}</b>{#if !r.sessionsPlanned}<div class="small muted">Programme pas encore commencé</div>{/if}
    {#if Object.keys(r.skipReasons).length}<div class="small muted">Manquées : {Object.entries(r.skipReasons).map(([k, n]) => `${REASONS[k] ?? k} ×${n}`).join(', ')}</div>{/if}
  </div>
  <div class="card" style="gap: 2px"><div class="label">Sommeil</div><b style="font-size: 20px">{r.sleepAvg !== null ? `${fmt(r.sleepAvg)} h` : '–'}</b><div class="small muted">{r.sleepNights} nuit(s) notée(s)</div></div>
  <div class="card" style="gap: 2px"><div class="label">Forme</div>
    <div class="small"><span style="color: var(--green)">● {r.readiness.green}</span> · <span style="color: var(--amber)">● {r.readiness.yellow}</span> · <span style="color: var(--red)">● {r.readiness.red}</span></div>
  </div>
  <div class="card" style="gap: 2px"><div class="label">Poids</div>
    <b style="font-size: 20px">{r.weightAvg ? w(r.weightAvg) : '–'}</b>
    {#if r.weightChangePctPerWeek !== null}<div class="small muted">{r.weightChangePctPerWeek >= 0 ? '+' : ''}{fmt(r.weightChangePctPerWeek, 2)} % / sem. (repère : +0,1 à +0,5 %)</div>{/if}
  </div>
  <div class="card" style="gap: 2px"><div class="label">Nutrition</div>
    {#if r.foodDays}<b>{r.kcalAvg?.toLocaleString('fr-CA')} kcal · {r.proteinAvg} g prot.</b><div class="small muted">moyenne sur {r.foodDays} jour(s) noté(s)</div>{:else}<div class="small muted">Rien de noté.</div>{/if}
  </div>
  <div class="card" style="gap: 2px"><div class="label">Taille</div><b style="font-size: 20px">{r.waistChange !== null ? `${r.waistChange >= 0 ? '+' : ''}${fmt(r.waistChange)} cm` : '–'}</b>
    {#if r.suppAdherence !== null}<div class="small muted">Suppléments : {Math.round(r.suppAdherence * 100)} %</div>{/if}
  </div>
</div>
{#if r.progressed.length || r.stalled.length}
  <div class="card">
    <div class="label">Exercices</div>
    {#if r.progressed.length}<div class="small">↑ En progrès : {r.progressed.map((id) => getExercise(id).fr).join(', ')}</div>{/if}
    {#if r.stalled.length}<div class="small muted">= Stables : {r.stalled.map((id) => getExercise(id).fr).join(', ')}</div>{/if}
  </div>
{/if}
