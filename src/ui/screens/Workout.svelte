<script lang="ts">
  import { demoUrl } from '../../core/demo';
  import { onMount } from 'svelte';
  import { app } from '../store.svelte';
  import * as repo from '../../db/repo';
  import type { Workout } from '../../db/schema';
  import type { Difficulty, Prescription, SetLog } from '../../core/types';
  import { slotFor } from '../../core/scheduler';
  import { buildPrescriptions, warmupSets } from '../../core/session';
  import { recommend, bestSet, type Recommendation } from '../../core/progression';
  import { computeReadiness } from '../../core/readiness';
  import { DIFFICULTY_LABELS, rirLabel } from '../../core/difficulty';
  import { RANK_LABELS } from '../../core/decision';
  import { formatLoad } from '../../core/units';
  import { daysBetween, today } from '../../core/dates';
  import { getExercise, ASSISTED, MUSCLE_LABELS } from '../../data/exercises';
  import { TEMPLATES } from '../../data/program';
  import { isDeloadSession } from '../plan';
  import type { CalibrationState } from '../../core/calibration';
  import Icon from '../components/Icon.svelte';
  import Stepper from '../components/Stepper.svelte';
  import Sheet from '../components/Sheet.svelte';
  import Calibrate from './Calibrate.svelte';

  const profile = app.profile!;
  const gym = profile.gymName;

  let workout = $state<Workout | null>(null);
  let items = $state<Prescription[]>([]);
  let sessionSets = $state<SetLog[]>([]);
  let rec = $state<Recommendation | null>(null);
  let needsCal = $state(false);
  let history = $state<Awaited<ReturnType<typeof repo.exerciseHistory>>>([]);
  let loadIn = $state(0);
  let repsIn = $state(8);
  let diffIn = $state<Difficulty>(2);
  let showCues = $state(false);
  let sheet = $state<null | 'replace' | 'pain' | 'why' | 'pause'>(null);
  let painZone = $state('');
  let painLevel = $state(4);
  let alwaysSwap = $state(false);
  let finished = $state(false);
  let loading = $state(true);

  // ---------- minuteur de repos (basé sur l'heure de fin : reste juste après verrouillage) ----------
  let restEnd = $state<number | null>(Number(localStorage.getItem('p365.restEnd')) || null);
  let now = $state(Date.now());
  let beeped = false;
  $effect(() => {
    const t = setInterval(() => (now = Date.now()), 500);
    return () => clearInterval(t);
  });
  const restLeft = $derived(restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0);
  $effect(() => {
    if (restEnd && restLeft === 0 && !beeped) {
      beeped = true;
      beep();
    }
  });
  function startRest(sec: number) {
    restEnd = Date.now() + sec * 1000;
    beeped = false;
    localStorage.setItem('p365.restEnd', String(restEnd));
  }
  function stopRest() {
    restEnd = null;
    localStorage.removeItem('p365.restEnd');
  }
  function beep() {
    try {
      const ctx = new AudioContext();
      for (const [i, f] of [880, 1320].entries()) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = f;
        g.gain.value = 0.15;
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.25);
        o.stop(ctx.currentTime + i * 0.25 + 0.18);
      }
    } catch {
      /* son indisponible */
    }
  }

  // ---------- écran allumé pendant la séance ----------
  $effect(() => {
    let lock: WakeLockSentinel | null = null;
    const get = async () => {
      try {
        lock = await navigator.wakeLock?.request('screen');
      } catch {
        /* refusé ou non pris en charge */
      }
    };
    get();
    const onVis = () => document.visibilityState === 'visible' && get();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  });

  // ---------- chargement ----------
  async function load() {
    const w = await repo.inProgressWorkout();
    if (!w) {
      app.overlay = null;
      return;
    }
    workout = w;
    const slot = slotFor(w.sessionNumber, profile.sessionsPerWeek);
    let list = buildPrescriptions({ ...slot, templateId: w.templateId }, profile.swaps);
    list = list.map((it, i) => (w.replaced[i] ? { ...it, exerciseId: w.replaced[i] } : it));
    if (w.variant === 'short') list = list.slice(0, 3).map((it) => ({ ...it, sets: Math.max(2, it.sets - 1) }));
    items = list;
    sessionSets = await repo.setsForWorkout(w.id!);
    if (w.cursor >= items.length) finished = true;
    else await loadExercise();
    loading = false;
  }

  const idx = $derived(workout?.cursor ?? 0);
  const item = $derived(items[idx]);
  const ex = $derived(item ? getExercise(item.exerciseId) : null);
  const doneHere = $derived(item ? sessionSets.filter((s) => s.exerciseId === item.exerciseId && s.kind === 'work') : []);
  const targetSets = $derived(rec?.sets ?? item?.sets ?? 0);
  const exerciseDone = $derived(doneHere.length >= targetSets);

  async function loadExercise() {
    if (!workout || !items[workout.cursor]) return;
    const it = items[workout.cursor];
    const e = getExercise(it.exerciseId);
    const cal = await repo.getCalibration(e.id, gym);
    history = await repo.exerciseHistory(e.id, gym);
    const last = history[0];
    const daysSinceLast = last ? daysBetween(last.date, today()) : null;
    needsCal = e.kind !== 'bodyweight' && !cal && !last;
    const ci = await repo.getCheckIn(today());
    const readiness = workout.variant === 'light' ? (ci && computeReadiness(ci).level === 'red' ? 'red' : 'yellow') : ci ? computeReadiness(ci).level : null;
    rec = recommend({
      prescription: it,
      increment: e.increment,
      calibratedLoad: cal?.load ?? (e.kind === 'bodyweight' ? 0 : null),
      history,
      readiness,
      painActive: await repo.painActiveFor(e.id),
      deload: await isDeloadSession(workout.sessionNumber, profile.sessionsPerWeek),
      daysSinceLast: daysSinceLast !== null && daysSinceLast > 0 ? daysSinceLast : null,
      inverted: ASSISTED.has(e.id),
    });
    // Recalibration proposée après une longue interruption.
    if (cal && !last && daysBetween(cal.date, today()) > 21) needsCal = true;
    const lastHere = sessionSets.filter((s) => s.exerciseId === e.id && s.kind !== 'warmup').at(-1);
    loadIn = lastHere?.load ?? rec.load;
    repsIn = lastHere ? lastHere.reps : rec.repTarget;
    diffIn = 2;
    showCues = false;
  }

  onMount(() => {
    load();
  });

  // ---------- actions ----------
  async function validateSet() {
    if (!workout || !item) return;
    try {
      const id = await repo.logSet({
        workoutId: workout.id!, sessionNumber: workout.sessionNumber, exerciseId: item.exerciseId, equipmentKey: gym,
        kind: 'work', load: loadIn, reps: repsIn, difficulty: diffIn,
      });
      sessionSets = [...sessionSets, { id, workoutId: workout.id!, sessionNumber: workout.sessionNumber, exerciseId: item.exerciseId, equipmentKey: gym, kind: 'work', load: loadIn, reps: repsIn, difficulty: diffIn, at: new Date().toISOString() }];
      const remaining = targetSets - doneHere.length;
      if (remaining > 0 || idx < items.length - 1) startRest(item.restSec);
    } catch (e) {
      app.say((e as Error).message);
    }
  }

  async function removeSet(id: number) {
    await repo.deleteSet(id);
    sessionSets = sessionSets.filter((s) => s.id !== id);
  }

  async function goTo(next: number) {
    if (!workout) return;
    if (next >= items.length) {
      finished = true;
      stopRest();
    }
    workout.cursor = Math.min(next, items.length);
    window.scrollTo(0, 0);
    try {
      await repo.updateWorkout(workout.id!, { cursor: workout.cursor });
      if (next < items.length) await loadExercise();
    } catch (e) {
      app.say('Erreur : ' + (e as Error).message);
    }
  }

  async function calibrationFound(state: CalibrationState) {
    const s = $state.snapshot(state) as CalibrationState;
    if (!workout || !ex || s.workingLoad === null) return;
    await repo.saveCalibration({ exerciseId: ex.id, equipmentKey: gym, load: s.workingLoad, date: today(), trials: s.trials });
    const diffOf: Record<string, Difficulty> = { tres_facile: 0, facile: 1, parfait: 2, trop_dur: 3, technique: 2 };
    for (const t of s.trials) {
      const isWork = t.answer === 'parfait' && t.load === s.workingLoad;
      const id = await repo.logSet({
        workoutId: workout.id!, sessionNumber: workout.sessionNumber, exerciseId: ex.id, equipmentKey: gym,
        kind: isWork ? 'work' : 'calibration', load: t.load, reps: 8, difficulty: diffOf[t.answer] ?? 2, badTechnique: t.answer === 'technique',
      });
      sessionSets = [...sessionSets, { id, workoutId: workout.id!, sessionNumber: workout.sessionNumber, exerciseId: ex.id, equipmentKey: gym, kind: isWork ? 'work' : 'calibration', load: t.load, reps: 8, difficulty: diffOf[t.answer] ?? 2, at: new Date().toISOString() }];
    }
    app.say(`Charge trouvée : ${formatLoad(s.workingLoad, profile.unit)} ✓`);
    await loadExercise();
    needsCal = false;
    loadIn = s.workingLoad;
    startRest(Math.min(item?.restSec ?? 120, 120));
  }

  async function calibrationStopped() {
    sheet = 'pain';
  }

  async function replaceWith(altId: string) {
    if (!workout) return;
    workout.replaced = { ...workout.replaced, [idx]: altId };
    await repo.updateWorkout(workout.id!, { replaced: $state.snapshot(workout.replaced) });
    if (alwaysSwap && item) {
      const original = item.exerciseId;
      profile.swaps = { ...profile.swaps, [original]: altId };
      await repo.saveProfile($state.snapshot(profile));
    }
    items = items.map((it, i) => (i === idx ? { ...it, exerciseId: altId } : it));
    sheet = null;
    alwaysSwap = false;
    await loadExercise();
  }

  async function reportPain() {
    if (!workout || !ex) return;
    await repo.addPain({ date: today(), exerciseId: ex.id, zone: painZone || 'non précisée', intensity: painLevel });
    const recurring = (await repo.activePains()).filter((p) => p.exerciseId === ex!.id).length >= 2;
    workout.skipped = [...workout.skipped, idx];
    await repo.updateWorkout(workout.id!, { skipped: $state.snapshot(workout.skipped) });
    sheet = null;
    painZone = '';
    app.say(
      painLevel >= 6 || recurring
        ? 'Douleur importante ou qui revient : consulte un physiothérapeute ou un médecin avant de reprendre cet exercice.'
        : 'Exercice arrêté. Il sera remplacé ou allégé la prochaine fois.',
    );
    await goTo(idx + 1);
  }

  async function finish() {
    if (!workout) return;
    await repo.finishWorkout(workout.id!);
    stopRest();
    app.overlay = null;
    app.bump();
    app.say('Séance enregistrée. Bien joué.');
  }

  async function abandon() {
    if (!workout) return;
    await repo.abandonWorkout(workout.id!);
    stopRest();
    app.overlay = null;
    app.bump();
  }

  function pause() {
    app.overlay = null;
    app.bump();
  }

  const fmtRest = (s: number) => (s % 60 ? `${Math.floor(s / 60)} min ${s % 60}` : `${s / 60} min`);
  const fmtClock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const unit = profile.unit;

  const records = $derived.by(() => {
    if (!finished) return [];
    const out: string[] = [];
    const byEx: Record<string, SetLog[]> = {};
    for (const s of sessionSets) if (s.kind === 'work') (byEx[s.exerciseId] ??= []).push(s);
    for (const [id, list] of Object.entries(byEx)) {
      const b = bestSet(list);
      if (b) out.push(`${getExercise(id).fr} : ${formatLoad(b.load, unit)} × ${b.reps}`);
    }
    return out;
  });
  const recordBest = $derived(history.length ? bestSet(history.flatMap((h) => h.sets)) : null);
</script>

{#if loading || !workout}
  <div class="screen full"><div class="muted">Chargement…</div></div>
{:else if finished}
  <div class="screen full">
    <div class="label" style="color: var(--green)">Séance {workout.sessionNumber} terminée</div>
    <h1 class="title">Bien joué.</h1>
    <div class="card">
      <div class="between"><span class="muted">Durée</span><b>{Math.round((Date.now() - new Date(workout.startedAt).getTime()) / 60000)} min</b></div>
      <div class="between"><span class="muted">Séries</span><b>{sessionSets.filter((s) => s.kind === 'work').length}</b></div>
      {#each records as r (r)}<div class="small">{r}</div>{/each}
    </div>
    <p class="small muted">Mange des protéines dans les 2 h. Bois de l’eau.</p>
    <div class="spacer"></div>
    <button class="btn primary block" onclick={finish}>Enregistrer la séance</button>
    <button class="link" onclick={() => { finished = false; goTo(items.length - 1); }}>Revenir au dernier exercice</button>
  </div>
{:else if item && ex && rec}
  <div class="screen full" style="gap: 12px">
    <div class="row">
      <button class="btn" style="width: 44px; padding: 0; flex-shrink: 0" aria-label="Pause" onclick={() => (sheet = 'pause')}><Icon name="pause" size={18} /></button>
      <div style="flex: 1">
        <div class="small muted">Exercice {idx + 1} sur {items.length}</div>
        <div class="progress" style="margin-top: 6px"><div style="width: {(idx / items.length) * 100}%"></div></div>
      </div>
    </div>

    <div>
      <h1 style="font-size: 26px; font-weight: 800; line-height: 1.15">{ex.fr}</h1>
      <div class="muted">{ex.en}</div>
    </div>

    <button class="card" style="text-align: left; gap: 4px" onclick={() => (showCues = !showCues)}>
      {#if showCues}
        <div class="small" style="font-weight: 600">{ex.setup}</div>
        {#each ex.cues as c (c)}<div class="small muted">• {c}</div>{/each}
        <a class="small" style="color: var(--accent); min-height: 44px; display: flex; align-items: center" href={demoUrl(ex.en)} target="_blank" rel="noopener noreferrer" onclick={(e) => e.stopPropagation()}>▶ Voir une démo vidéo</a>
      {:else}
        <div class="small">{ex.cues[0]}</div>
        <div class="small muted"><u>Comment faire</u></div>
      {/if}
    </button>

    {#if needsCal}
      {#key ex.id}<Calibrate {ex} {unit} onfound={calibrationFound} onstopped={calibrationStopped} />{/key}
    {:else}
      {#if restEnd && restLeft > 0}
        <div class="card between" style="border: 1px solid var(--accent)">
          <div><div class="small muted">Repos</div><div style="font-size: 40px; font-weight: 800; line-height: 1">{fmtClock(restLeft)}</div></div>
          <div class="row" style="gap: 6px">
            <button class="btn" onclick={() => { restEnd = (restEnd ?? Date.now()) + 30000; localStorage.setItem('p365.restEnd', String(restEnd)); }}>+30 s</button>
            <button class="btn" onclick={stopRest}>Passer</button>
          </div>
        </div>
      {/if}

      {#if !exerciseDone}
        <div class="between">
          <div style="font-size: 20px; font-weight: 800">Série {doneHere.length + 1} / {targetSets}</div>
          <div style="font-size: 17px; font-weight: 700; color: var(--accent)">{rec.repMin}–{rec.repMax} reps</div>
        </div>
        {#if doneHere.length === 0 && idx === 0}
          {@const wu = warmupSets(rec.load, ex.increment, ex.kind === 'bodyweight')}
          {#if wu.length}
            <div class="small muted">Échauffe-toi avant : {wu.map((w) => `${formatLoad(w.load, unit)} × ${w.reps}`).join(', ')}</div>
          {/if}
        {/if}
        <div class="grid2">
          {#if ex.kind === 'bodyweight'}
            <div class="card" style="justify-content: center; text-align: center"><div class="label">Charge</div><b>Poids du corps</b></div>
          {:else}
            <Stepper label="Charge" bind:value={loadIn} step={ex.increment} display={formatLoad(loadIn, unit)} />
          {/if}
          <Stepper label="Reps faites" bind:value={repsIn} step={1} max={100} />
        </div>
        <div class="stack" style="gap: 5px">
          {#each [0, 1, 2, 3, 4] as const as d (d)}
            <button class="choice left" style="min-height: 44px" class:on={diffIn === d} onclick={() => (diffIn = d)}>
              {DIFFICULTY_LABELS[d]}{#if profile.advanced}<span class="small" style="opacity: 0.7"> · {rirLabel(d)}</span>{/if}
            </button>
          {/each}
        </div>
        <button class="btn primary block" onclick={validateSet}>Valider</button>
      {:else}
        <div class="card" style="border: 1px solid var(--green); align-items: center">
          <div style="font-weight: 700">✓ Exercice terminé</div>
        </div>
        <button class="btn primary block" onclick={() => goTo(idx + 1)}>{idx + 1 < items.length ? 'Exercice suivant' : 'Terminer la séance'}</button>
        <button class="link" onclick={() => (targetSets === doneHere.length && rec ? (rec = { ...rec, sets: rec.sets + 1 }) : null)}>+ 1 série</button>
      {/if}

      {#each doneHere as s, i (s.id)}
        <div class="between small" style="border-bottom: 1px solid var(--surface2); padding-bottom: 4px">
          <span>{i + 1}. {formatLoad(s.load, unit)} × {s.reps}</span>
          <button class="link" style="min-height: 32px; padding: 0 6px" aria-label="Supprimer la série {i + 1}" onclick={() => removeSet(s.id!)}>✕</button>
        </div>
      {/each}
    {/if}

    <div class="spacer"></div>
    <div class="grid3">
      <button class="btn" style="font-size: 13px" onclick={() => (sheet = 'replace')}>Changer</button>
      <button class="btn danger" style="font-size: 13px" onclick={() => (sheet = 'pain')}>Douleur</button>
      <button class="btn" style="font-size: 13px" onclick={() => (sheet = 'why')}>Plus</button>
    </div>
    {#if !exerciseDone}
      <button class="link" onclick={() => goTo(idx + 1)}>Passer cet exercice</button>
    {/if}
  </div>
{:else}
  <div class="screen full">
    <h1 class="title">{idx >= items.length ? 'Fin de la séance' : 'Petit problème'}</h1>
    {#if idx < items.length}<p class="muted">Cet exercice n’a pas pu se charger. Tes séries sont sauvegardées.</p>
      <button class="btn primary block" onclick={() => goTo(idx + 1)}>Exercice suivant</button>{/if}
    <button class="btn block" onclick={() => { finished = true; stopRest(); }}>Terminer la séance</button>
    <button class="link" onclick={pause}>Retour à l’accueil</button>
  </div>
{/if}

<Sheet open={sheet === 'pause'} onclose={() => (sheet = null)} title="Séance en pause">
  <p class="small muted">Tout est sauvegardé.</p>
  <button class="btn primary" onclick={() => (sheet = null)}>Continuer la séance</button>
  <button class="btn" onclick={pause}>Mettre en pause et quitter</button>
  <button class="btn" onclick={() => { sheet = null; finished = true; stopRest(); }}>Terminer maintenant</button>
  <button class="btn danger" onclick={abandon}>Abandonner (la séance ne compte pas)</button>
</Sheet>

<Sheet open={sheet === 'replace'} onclose={() => (sheet = null)} title="Changer d'exercice">
  {#if ex}
    {#each ex.alternatives as a (a)}
      {@const alt = getExercise(a)}
      <button class="choice left" style="min-height: 56px" onclick={() => replaceWith(a)}>{alt.fr} <span class="small muted">· {alt.en}</span></button>
    {/each}
    <label class="row small"><input type="checkbox" style="width: 24px; min-height: 24px" bind:checked={alwaysSwap} /> Toujours celui-ci à la place</label>
  {/if}
</Sheet>

<Sheet open={sheet === 'pain'} onclose={() => (sheet = null)} title="Signaler une douleur">
  <p class="small muted">Douleur vive ou dans une articulation (pas la brûlure du muscle).</p>
  <input placeholder="Où ? (ex. épaule droite, bas du dos)" bind:value={painZone} />
  <label class="stack"><span class="small">Intensité : <b>{painLevel}/10</b></span><input type="range" min="1" max="10" bind:value={painLevel} style="min-height: 32px; padding: 0" /></label>
  <button class="btn primary" onclick={reportPain}>Arrêter l’exercice</button>
</Sheet>



<Sheet open={sheet === 'why'} onclose={() => (sheet = null)} title="Plus">
  {#if rec && ex}
    <div class="card">
      <div class="label">Pourquoi cette charge ?</div>
      <div class="small">{rec.why}</div>
      {#if profile.advanced && rec.applied}<div class="small muted">Règle : {RANK_LABELS[rec.applied.rank]} (priorité {rec.applied.rank}/5){rec.deferred.length ? ` · en attente : ${rec.deferred.map((d) => d.code).join(', ')}` : ''}</div>{/if}
    </div>
    <div class="card">
      <div class="label">Historique</div>
      {#if recordBest}<div class="small">Record : <b>{formatLoad(recordBest.load, unit)} × {recordBest.reps}</b></div>{/if}
      {#each history.slice(0, 4) as h (h.sessionNumber)}
        <div class="small muted">Séance {h.sessionNumber} : {h.sets.map((s) => `${formatLoad(s.load, unit)} × ${s.reps}`).join(', ')}</div>
      {:else}
        <div class="small muted">Première fois.</div>
      {/each}
    </div>
    <div class="small muted">Muscles : {ex.primary.map((m) => MUSCLE_LABELS[m]).join(', ')} · repos {fmtRest(item?.restSec ?? 90)}</div>
    <button class="btn" onclick={async () => { await repo.deleteCalibration(ex!.id, gym); needsCal = true; sheet = null; }}>Recalibrer (autre machine)</button>
  {/if}
</Sheet>
