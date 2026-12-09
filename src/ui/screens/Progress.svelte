<script lang="ts">
  import { app } from '../store.svelte';
  import * as repo from '../../db/repo';
  import { bestSet } from '../../core/progression';
  import { volumeByMuscle, VOLUME_TARGETS } from '../../core/session';
  import { slotFor } from '../../core/scheduler';
  import { addDays, shortDate, today } from '../../core/dates';
  import { SLEEP_BUCKET_HOURS, sleepHours } from '../../core/readiness';
  import { formatLoad } from '../../core/units';
  import { getExercise, MUSCLE_LABELS } from '../../data/exercises';
  import LineChart from '../components/LineChart.svelte';
  import type { SetLog } from '../../core/types';

  let sets = $state<SetLog[]>([]);
  let doneCount = $state(0);
  let skipCount = $state(0);
  let sleepAvg = $state<number | null>(null);
  let weights = $state<{ x: string; y: number }[]>([]);
  let weightIn = $state<number | null>(null);
  let exId = $state<string | null>(null);
  let nextNumber = $state(1);

  const p = $derived(app.profile!);

  $effect(() => {
    app.version;
    (async () => {
      sets = await repo.allWorkSets();
      doneCount = (await repo.doneWorkouts()).length;
      skipCount = (await repo.allSkips()).length;
      nextNumber = await repo.nextSessionNumber();
      const ci = await repo.recentCheckIns(7);
      sleepAvg = ci.length
        ? Math.round((ci.reduce((a, c) => a + (c.bedtime && c.waketime ? sleepHours(c.bedtime, c.waketime) : SLEEP_BUCKET_HOURS[c.sleepBucket]), 0) / ci.length) * 10) / 10
        : null;
      weights = (await repo.bodyMetrics()).filter((m) => m.weightKg).map((m) => ({ x: shortDate(m.date), y: Math.round(m.weightKg! * 2.20462 * 10) / 10 }));
      if (!exId && sets.length) exId = sets[sets.length - 1].exerciseId;
    })();
  });

  const exercises = $derived([...new Set(sets.map((s) => s.exerciseId))]);
  const chart = $derived.by(() => {
    if (!exId) return [];
    const bySession: Record<number, SetLog[]> = {};
    for (const s of sets) if (s.exerciseId === exId) (bySession[s.sessionNumber] ??= []).push(s);
    return Object.entries(bySession)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([n, list]) => ({ x: `S${n}`, y: Math.max(...list.map((s) => s.load)) }));
  });
  const records = $derived.by(() => {
    const out: { id: string; load: number; reps: number }[] = [];
    for (const id of exercises) {
      const b = bestSet(sets.filter((s) => s.exerciseId === id));
      if (b) out.push({ id, load: b.load, reps: b.reps });
    }
    return out;
  });
  const week = $derived.by(() => {
    const from = addDays(today(), -6);
    const v = volumeByMuscle(sets.filter((s) => s.at.slice(0, 10) >= from));
    const kind = slotFor(nextNumber, p.sessionsPerWeek).block.kind;
    const targets = VOLUME_TARGETS[kind];
    return Object.keys(targets).map((m) => ({ m, n: Math.round((v[m] ?? 0) * 2) / 2, t: targets[m] }));
  });

  async function addWeight() {
    if (!weightIn) return;
    try {
      await repo.addBodyMetric(today(), weightIn / 2.20462);
      weightIn = null;
      app.bump();
    } catch (e) {
      app.say((e as Error).message);
    }
  }
</script>

<div class="screen">
  <h1 class="title">Progrès</h1>
  <div class="grid3">
    <div class="card" style="gap: 2px"><div class="label">Séances</div><div style="font-size: 22px; font-weight: 800">{doneCount}</div></div>
    <div class="card" style="gap: 2px"><div class="label">Assiduité</div><div style="font-size: 22px; font-weight: 800">{doneCount + skipCount ? Math.round((doneCount / (doneCount + skipCount)) * 100) : 0} %</div></div>
    <div class="card" style="gap: 2px"><div class="label">Sommeil 7 j</div><div style="font-size: 22px; font-weight: 800">{sleepAvg !== null ? String(sleepAvg).replace('.', ',') + ' h' : '–'}</div></div>
  </div>

  <div class="card">
    <div class="label">Charge de travail par séance</div>
    {#if exercises.length}
      <select bind:value={exId}>
        {#each exercises as id (id)}<option value={id}>{getExercise(id).fr}</option>{/each}
      </select>
      <LineChart points={chart} label={exId ? getExercise(exId).fr : ''} unit=" lb" />
    {:else}
      <div class="small muted">Ta première séance remplira ce graphique.</div>
    {/if}
  </div>

  <div class="card">
    <div class="between"><span class="label">Volume, 7 derniers jours</span><span class="small muted">séries / cible</span></div>
    {#each week as w (w.m)}
      <div style="display: grid; grid-template-columns: 110px minmax(0, 1fr) 54px; gap: 8px; align-items: center" class="small">
        <span>{MUSCLE_LABELS[w.m]}</span>
        <div class="progress" style="height: 8px"><div style="width: {Math.min(100, (w.n / w.t) * 100)}%; background: {w.n >= w.t ? 'var(--green)' : 'var(--accent)'}"></div></div>
        <span class="muted" style="text-align: right">{String(w.n).replace('.', ',')} / {w.t}</span>
      </div>
    {/each}
    <div class="small muted">Cibles indicatives du bloc actuel. Plus n’est pas toujours mieux : la récupération compte.</div>
  </div>

  <div class="card">
    <div class="label">Records (meilleure série)</div>
    {#each records as r (r.id)}
      <div class="between small"><span>{getExercise(r.id).fr}</span><b>{formatLoad(r.load, p.unit)} × {r.reps}</b></div>
    {:else}
      <div class="small muted">Aucun pour l’instant.</div>
    {/each}
  </div>

  <div class="card">
    <div class="label">Poids corporel (facultatif)</div>
    <LineChart points={weights} label="Poids" unit=" lb" />
    <div class="row">
      <input type="number" inputmode="decimal" placeholder="Poids du matin (lb)" bind:value={weightIn} />
      <button class="btn" onclick={addWeight}>Ajouter</button>
    </div>
    <div class="small muted">Pèse-toi le matin, quelques fois par semaine : seule la tendance compte. L’app n’estime ni ton % de gras ni ta masse musculaire (ces estimations sont trompeuses).</div>
  </div>
</div>
