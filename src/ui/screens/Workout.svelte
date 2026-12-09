<script lang="ts">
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
  let sheet = $state<null | 'replace' | 'pain' | 'history' | 'why' | 'pause'>(null);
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
    await loadExercise();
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
    workout.cursor = next;
    await repo.updateWorkout(workout.id!, { cursor: next });
    if (next >= items.length) {
      finished = true;
      stopRest();
    } else await loadExercise();
    window.scrollTo(0, 0);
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
    app.say(`Charge trouvée : ${formatLoad(s.workingLoad, profile.unit)}. Enregistrée pour ${gym}.`);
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
      <div class="between"><span class="muted">Séries de travail</span><b>{sessionSets.filter((s) => s.kind === 'work').length}</b></div>
    </div>
    <div class="card">
      <div class="label">Meilleure série par exercice</div>
      {#each records as r (r)}<div class="small">{r}</div>{/each}
    </div>
    <p class="small muted">Récupération : un repas avec des protéines dans les 2 heures, de l’eau, et un coucher le plus régulier possible.</p>
    <div class="spacer"></div>
    <button class="btn primary block" onclick={finish}>Enregistrer la séance</button>
    <button class="link" onclick={() => goTo(items.length - 1).then(() => (finished = false))}>Revenir au dernier exercice</button>
  </div>
{:else if item && ex && rec}
  <div class="screen full" style="gap: 12px">
    <div class="row">
      <button class="btn" style="width: 44px; padding: 0; flex-shrink: 0" aria-label="Pause" onclick={() => (sheet = 'pause')}><Icon name="pause" size={18} /></button>
      <div style="flex: 1">
        <div class="small muted">Séance {workout.sessionNumber} · {TEMPLATES[workout.templateId].name} · exercice {idx + 1} sur {items.length}</div>
        <div class="progress" style="margin-top: 6px"><div style="width: {(idx / items.length) * 100}%"></div></div>
      </div>
    </div>

    <div>
      <h1 style="font-size: 24px; font-weight: 800; line-height: 1.15">{ex.fr}</h1>
      <div class="muted">{ex.en} · {ex.primary.map((m) => MUSCLE_LABELS[m]).join(', ')}</div>
    </div>

    <button class="card" style="text-align: left; gap: 4px" onclick={() => (showCues = !showCues)}>
      <div class="small" style="font-weight: 600">{ex.setup}</div>
      {#if showCues}
        {#each ex.cues as c (c)}<div class="small muted">• {c}</div>{/each}
      {:else}
        <div class="small muted">{ex.cues[0]} · <u>plus de consignes</u></div>
      {/if}
    </button>

    {#if needsCal}
      {#key ex.id}<Calibrate {ex} {unit} onfound={calibrationFound} onstopped={calibrationStopped} />{/key}
    {:else}
      {#if restEnd && restLeft > 0}
        <div class="card big" style="align-items: center; text-align: center">
          <div class="small muted">Repos</div>
          <div class="bignum">{fmtClock(restLeft)}</div>
          <div class="row">
            <button class="btn" onclick={() => { restEnd = (restEnd ?? Date.now()) + 30000; localStorage.setItem('p365.restEnd', String(restEnd)); }}>+ 30 s</button>
            <button class="btn" onclick={stopRest}>Passer</button>
          </div>
        </div>
      {/if}

      {#if !exerciseDone}
        <div class="between">
          <div style="font-size: 17px; font-weight: 700">Série {doneHere.length + 1} sur {targetSets}</div>
          <div class="small muted">Cible {rec.repMin}–{rec.repMax} reps · repos {fmtRest(item.restSec)}</div>
        </div>
        {#if doneHere.length === 0}
          {@const wu = warmupSets(rec.load, ex.increment, ex.kind === 'bodyweight')}
          {#if wu.length && idx === 0}
            <div class="small muted">Échauffement : 5 min de cardio léger, puis {wu.map((w) => `${formatLoad(w.load, unit)} × ${w.reps}`).join(', puis ')}.</div>
          {/if}
        {/if}
        <div class="small" style="color: var(--accent)">{rec.why}</div>
        <div class="grid2">
          {#if ex.kind === 'bodyweight'}
            <div class="card" style="justify-content: center; text-align: center"><div class="label">Charge</div><b>Poids du corps</b></div>
          {:else}
            <Stepper label="Charge" bind:value={loadIn} step={ex.increment} display={formatLoad(loadIn, unit)} />
          {/if}
          <Stepper label="Répétitions" bind:value={repsIn} step={1} max={100} />
        </div>
        <div class="small" style="font-weight: 600">C'était comment ?</div>
        <div class="stack" style="gap: 5px">
          {#each [0, 1, 2, 3, 4] as const as d (d)}
            <button class="choice left" style="min-height: 44px" class:on={diffIn === d} onclick={() => (diffIn = d)}>
              {DIFFICULTY_LABELS[d]}{#if profile.advanced}<span class="small" style="opacity: 0.7"> · {rirLabel(d)}</span>{/if}
            </button>
          {/each}
        </div>
        <button class="btn primary block" onclick={validateSet}>Valider la série</button>
      {:else}
        <div class="card" style="border: 1px solid var(--green)">
          <div style="font-weight: 700">Exercice terminé</div>
          <div class="small muted">{doneHere.length} séries enregistrées.</div>
        </div>
        <button class="btn primary block" onclick={() => goTo(idx + 1)}>{idx + 1 < items.length ? 'Exercice suivant' : 'Terminer la séance'}</button>
        <button class="link" onclick={() => (targetSets === doneHere.length && rec ? (rec = { ...rec, sets: rec.sets + 1 }) : null)}>Ajouter une série</button>
      {/if}

      {#each doneHere as s, i (s.id)}
        <div class="between small" style="border-bottom: 1px solid var(--surface2); padding-bottom: 4px">
          <span>Série {i + 1} · {formatLoad(s.load, unit)} × {s.reps} · <span class="muted">{DIFFICULTY_LABELS[s.difficulty]}</span></span>
          <button class="link" style="min-height: 32px; padding: 0 6px" aria-label="Supprimer la série {i + 1}" onclick={() => removeSet(s.id!)}>✕</button>
        </div>
      {/each}
    {/if}

    <div class="spacer"></div>
    <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px">
      <button class="btn small" style="font-size: 12px" onclick={() => (sheet = 'replace')}>Remplacer</button>
      <button class="btn small danger" style="font-size: 12px" onclick={() => (sheet = 'pain')}>Douleur</button>
      <button class="btn small" style="font-size: 12px" onclick={() => (sheet = 'history')}>Historique</button>
      <button class="btn small" style="font-size: 12px" onclick={() => (sheet = 'why')}>Pourquoi ?</button>
    </div>
    {#if !exerciseDone}
      <button class="link" onclick={() => goTo(idx + 1)}>Passer cet exercice</button>
    {/if}
  </div>
{/if}

<Sheet open={sheet === 'pause'} onclose={() => (sheet = null)} title="Séance en pause">
  <p class="small muted">Tout est sauvegardé après chaque série. Tu peux reprendre plus tard depuis l’écran Aujourd’hui.</p>
  <button class="btn primary" onclick={() => (sheet = null)}>Continuer la séance</button>
  <button class="btn" onclick={pause}>Mettre en pause et quitter</button>
  <button class="btn" onclick={() => { sheet = null; finished = true; stopRest(); }}>Terminer maintenant</button>
  <button class="btn danger" onclick={abandon}>Abandonner (la séance ne compte pas)</button>
</Sheet>

<Sheet open={sheet === 'replace'} onclose={() => (sheet = null)} title="Remplacer l'exercice">
  {#if ex}
    <p class="small muted">Machine occupée, absente ou inconfortable : choisis un équivalent.</p>
    {#each ex.alternatives as a (a)}
      {@const alt = getExercise(a)}
      <button class="choice left" style="min-height: 56px" onclick={() => replaceWith(a)}>{alt.fr} <span class="small muted">· {alt.en}</span></button>
    {/each}
    <label class="row small"><input type="checkbox" style="width: 24px; min-height: 24px" bind:checked={alwaysSwap} /> Toujours utiliser ce remplacement</label>
  {/if}
</Sheet>

<Sheet open={sheet === 'pain'} onclose={() => (sheet = null)} title="Signaler une douleur">
  <p class="small muted">Une douleur vive ou articulaire, pas une brûlure musculaire. L’exercice s’arrête ici.</p>
  <input placeholder="Où ? (ex. épaule droite, bas du dos)" bind:value={painZone} />
  <label class="stack"><span class="small">Intensité : <b>{painLevel}/10</b></span><input type="range" min="1" max="10" bind:value={painLevel} style="min-height: 32px; padding: 0" /></label>
  <button class="btn primary" onclick={reportPain}>Arrêter l’exercice</button>
</Sheet>

<Sheet open={sheet === 'history'} onclose={() => (sheet = null)} title="Historique">
  {#if ex}
    {#if recordBest}<div class="card"><div class="label">Record</div><b>{formatLoad(recordBest.load, unit)} × {recordBest.reps}</b></div>{/if}
    {#each history as h (h.sessionNumber)}
      <div class="small"><b>Séance {h.sessionNumber}</b> · {h.sets.map((s) => `${formatLoad(s.load, unit)} × ${s.reps}`).join(', ')}</div>
    {:else}
      <div class="small muted">Première fois sur cet exercice.</div>
    {/each}
    <button class="btn" onclick={async () => { await repo.deleteCalibration(ex!.id, gym); needsCal = true; sheet = null; }}>Recalibrer (autre machine, longue pause)</button>
  {/if}
</Sheet>

<Sheet open={sheet === 'why'} onclose={() => (sheet = null)} title="Pourquoi cette recommandation ?">
  {#if rec}
    <p>{rec.why}</p>
    {#if rec.applied}<div class="small muted">Règle appliquée : {RANK_LABELS[rec.applied.rank]} (priorité {rec.applied.rank} sur 5).</div>{/if}
    {#if rec.deferred.length}
      <div class="label">Mises en attente</div>
      {#each rec.deferred as d (d.code)}<div class="small muted">• {d.message}</div>{/each}
    {/if}
    <p class="small muted">Méthode : double progression. Tu ajoutes des répétitions à charge égale ; quand toutes les séries atteignent le haut de la fourchette sans être trop dures, la charge augmente du plus petit cran. Une seule mauvaise séance ne change rien. La sécurité et la récupération passent toujours avant la progression.</p>
  {/if}
</Sheet>
