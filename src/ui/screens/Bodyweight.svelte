<script lang="ts">
  import { demoUrl } from '../../core/demo';
  import { app } from '../store.svelte';
  import { getKV, setKV } from '../../db/repo';
  import { today } from '../../core/dates';
  import { BW_EXERCISES, BW_TEMPLATES, suggestReps, type BwSessionLog, type BwTemplate } from '../../data/bodyweight';
  import Stepper from '../components/Stepper.svelte';

  let tpl = $state<BwTemplate | null>(null);
  let history = $state<BwSessionLog[]>([]);
  let idx = $state(0);
  let setNo = $state(1);
  let reps = $state(10);
  let logged = $state<{ ex: string; reps: number }[]>([]);
  let restEnd = $state<number | null>(null);
  let now = $state(Date.now());
  let done = $state(false);

  $effect(() => {
    getKV<BwSessionLog[]>('bwSessions').then((h) => (history = h ?? []));
    const t = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(t);
  });

  const item = $derived(tpl ? tpl.items[idx] : null);
  const ex = $derived(item ? BW_EXERCISES[item.ex] : null);
  const restLeft = $derived(restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0);

  function start(t: BwTemplate) {
    tpl = t;
    idx = 0;
    setNo = 1;
    logged = [];
    reps = suggestReps(t.items[0], history);
  }

  async function validate() {
    if (!tpl || !item) return;
    logged = [...logged, { ex: item.ex, reps }];
    if (setNo < item.sets) {
      setNo++;
      restEnd = Date.now() + 60_000;
    } else if (idx < tpl.items.length - 1) {
      idx++;
      setNo = 1;
      reps = suggestReps(tpl.items[idx], history);
      restEnd = Date.now() + 60_000;
    } else {
      await finish();
    }
  }

  function skipExercise() {
    if (!tpl) return;
    if (idx < tpl.items.length - 1) {
      idx++;
      setNo = 1;
      reps = suggestReps(tpl.items[idx], history);
      restEnd = null;
    } else finish();
  }

  async function finish() {
    if (!tpl) return;
    if (logged.length) {
      const next = [...$state.snapshot(history), { date: today(), templateId: tpl.id, sets: $state.snapshot(logged) }].slice(-200);
      await setKV('bwSessions', next);
      history = next;
    }
    done = true;
    app.bump();
  }

  function close() {
    app.overlay = null;
  }
</script>

<div class="screen full">
  <div class="between">
    <h1 class="h2">{tpl ? tpl.name : 'Sans matériel'}</h1>
    <button class="btn" style="width: 48px; padding: 0" aria-label="Fermer" onclick={close}>✕</button>
  </div>

  {#if done}
    <div class="card big">
      <div class="h2">Séance faite 👊</div>
      <div class="small muted">{logged.length} séries. En vacances, le but est de garder tes acquis : 2 séances comme celle-ci par semaine suffisent.</div>
      <div class="small muted">Elle ne compte pas dans ta file de séances du gym : au retour, tu reprends où tu étais.</div>
      <button class="btn primary" onclick={close}>Terminer</button>
    </div>
  {:else if !tpl}
    <div class="small muted">Pour l’hôtel, les vacances ou un gym fermé. Facultatif. Chaque série : arrête quand il ne t’en reste que 1 à 3 de propres.</div>
    {#each BW_TEMPLATES as t (t.id)}
      <button class="card" style="text-align: left" onclick={() => start(t)}>
        <div style="font-weight: 700">{t.name}</div>
        <div class="small muted">≈ {t.minutes} min · {t.items.map((i) => BW_EXERCISES[i.ex].fr).join(', ')}</div>
      </button>
    {/each}
    {#if history.length}<div class="small muted">Dernière : {history.at(-1)!.date} · {history.length} séance(s) sans matériel en tout.</div>{/if}
  {:else if item && ex}
    <div class="small muted">Exercice {idx + 1} / {tpl.items.length}</div>
    <div class="card big">
      <div class="h2">{ex.fr}</div>
      <div class="small muted">{ex.en}</div>
      <div class="small">{ex.cue}</div>
      <a class="small" style="color: var(--accent)" href={demoUrl(ex.en)} target="_blank" rel="noopener noreferrer">▶ Voir une démo vidéo</a>
      <div class="label">Série {setNo} / {item.sets} · {item.target[0]}–{item.target[1]} {ex.timed ? 's' : 'reps'}</div>
      <Stepper label={ex.timed ? 'Secondes' : 'Répétitions'} bind:value={reps} step={ex.timed ? 5 : 1} min={0} max={300} />
      <button class="btn primary" onclick={validate}>Valider la série</button>
      <div style="min-height: 64px; display: flex; align-items: center; justify-content: center; gap: 12px">
        {#if restLeft > 0}<span>Repos <b style="font-size: 24px">{restLeft} s</b></span><button class="link" onclick={() => (restEnd = null)}>Passer</button>{/if}
      </div>
      <details><summary class="small muted">Trop facile / trop dur ?</summary>
        <div class="small">Plus facile : {ex.easier}</div>
        <div class="small">Plus dur : {ex.harder}</div>
      </details>
      <button class="link" onclick={skipExercise}>Passer cet exercice</button>
    </div>
  {/if}
</div>
