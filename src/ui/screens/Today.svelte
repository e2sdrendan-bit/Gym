<script lang="ts">
  import { app } from '../store.svelte';
  import { todayPlan, forceDeload, type TodayPlan } from '../plan';
  import * as repo from '../../db/repo';
  import * as body from '../../db/bodyRepo';
  import { SUPPLEMENT_BY_ID } from '../../data/supplements';
  import { today } from '../../core/dates';
  import { longDate, relativeDay } from '../../core/dates';
  import type { SkipReason } from '../../core/types';
  import Icon from '../components/Icon.svelte';
  import Sheet from '../components/Sheet.svelte';
  import SodaCard from '../components/SodaCard.svelte';

  let plan = $state<TodayPlan | null>(null);
  let supps = $state<string[]>([]);
  let taken = $state<Set<string>>(new Set());
  let reviewReady = $state(false);
  let diagNeeded = $state(false);
  let skipOpen = $state(false);

  $effect(() => {
    app.version;
    if (app.profile) todayPlan(app.profile).then((p) => (plan = p));
    body.activeSupplements().then((a) => (supps = a.filter((id) => SUPPLEMENT_BY_ID[id]?.trackable)));
    body.suppTaken(today()).then((t) => (taken = t));
    repo.getKV<string>('diagDone').then((d) => (diagNeeded = !d));
    // Le lundi et le mardi : rappel du bilan de la semaine passée (s'il y a des données).
    const dow = new Date().getDay();
    if ((dow === 1 || dow === 2) && app.profile) repo.doneWorkouts().then((w) => (reviewReady = w.length > 0));
  });

  async function takeSupp(id: string) {
    await body.toggleSupp(today(), id);
    taken = await body.suppTaken(today());
  }

  const dotColor = { green: 'var(--green)', yellow: 'var(--amber)', red: 'var(--red)' };
  const reasons: { id: SkipReason; label: string; msg: string }[] = [
    { id: 'travail', label: 'Travail', msg: 'Pas de souci. Elle t’attend.' },
    { id: 'imprevu', label: 'Imprévu', msg: 'Pas de souci. Elle t’attend.' },
    { id: 'fatigue', label: 'Fatigue', msg: 'Repose-toi. Demain, la séance sera plus légère si besoin.' },
    { id: 'malade', label: 'Malade', msg: 'Repose-toi. On reprend en douceur quand ça va mieux.' },
    { id: 'douleur', label: 'Douleur', msg: 'Noté. Si ça dure, consulte un physio ou un médecin.' },
    { id: 'motivation', label: 'Pas motivé', msg: 'Et une version courte de 30 min ?' },
  ];
  let skipMsg = $state<string | null>(null);
  let shortOffer = $state(false);

  async function skip(r: (typeof reasons)[number]) {
    if (!plan) return;
    await repo.addSkip(plan.nextNumber, r.id);
    skipMsg = r.msg;
    shortOffer = r.id === 'motivation';
    skipOpen = false;
    app.bump();
  }

  async function undoSkip() {
    if (!plan) return;
    for (const s of await repo.skipsOn(plan.date)) await repo.undoSkip(s.id!);
    skipMsg = null;
    shortOffer = false;
    app.bump();
  }

  async function start(variant: 'normal' | 'light' | 'short') {
    if (!plan) return;
    if (variant === 'short') await undoSkip();
    await repo.startWorkout(plan.nextNumber, plan.slot.templateId, variant);
    app.overlay = 'workout';
  }

  async function water(ml: number) {
    if (!plan) return;
    plan.water = await repo.addWater(plan.date, ml);
  }

  const waterL = (ml: number) => (ml / 1000).toFixed(2).replace(/0$/, '').replace('.', ',');
</script>

{#if plan && app.profile}
  {@const p = plan}
  <div class="screen">
    <div class="between" style="align-items: flex-end">
      <div>
        <div class="muted small">{longDate(p.date)}</div>
        {#if p.counter.started}
          <h1 class="title">Jour {p.counter.dayInYear} <span class="muted" style="font-weight: 600">/ 365</span></h1>
        {:else}
          <h1 class="title">Départ dans {p.counter.daysUntilStart} j</h1>
        {/if}
      </div>
      <div class="small muted" style="text-align: right">
        {#if p.counter.year > 1}Année {p.counter.year}<br />{/if}Bloc {p.slot.blockIndex}<br />{p.slot.block.name}
      </div>
    </div>

    {#if p.daysSinceBackup === null || p.daysSinceBackup >= 7}
      <button class="banner warn" style="text-align: left" onclick={() => (app.tab = 'profile')}>
        <b>Sauvegarde tes données →</b>
      </button>
    {/if}

    <button class="card row" style="text-align: left" onclick={() => (app.overlay = 'checkin')}>
      <div class="dot" style="background: {p.readiness ? dotColor[p.readiness.level] : 'var(--line)'}"></div>
      <div style="flex: 1">
        <div style="font-weight: 600">{p.readiness ? p.readiness.title.replace('Disponibilité : ', 'Forme : ') : 'Comment ça va ? (20 s)'}</div>
        {#if p.readiness && p.readiness.level !== 'green'}<div class="small muted">{p.readiness.advice}</div>{/if}
      </div>
      <Icon name="chevron" size={18} />
    </button>

    {#if p.fatigue.triggered}
      <div class="card" style="border: 1px solid var(--amber)">
        <div style="font-weight: 600">Fatigue détectée</div>
        <div class="small muted">{p.fatigue.reason}</div>
        <button class="btn" onclick={async () => { await forceDeload(p.nextNumber, app.profile!.sessionsPerWeek); app.bump(); }}>Passer en semaine allégée</button>
      </div>
    {/if}

    <div class="card big">
      {#if p.inProgress}
        <div class="label">Séance {p.inProgress.sessionNumber} en pause</div>
        <div class="h2">On reprend où tu étais.</div>
        <button class="btn primary" onclick={() => (app.overlay = 'workout')}>Reprendre la séance</button>
      {:else if p.vacationToday}
        <div class="label">{p.vacationToday}</div>
        <div class="h2">Pause planifiée. Profite.</div>
        <div class="small muted">Si tu veux : une séance de 15–25 min sans matériel. Rien d’obligatoire.</div>
        <button class="btn" onclick={() => (app.overlay = 'bodyweight')}>Séance sans matériel</button>
      {:else if p.trainedToday}
        <div class="label">Séance terminée aujourd'hui</div>
        <div class="h2">Bien joué. Récupère.</div>
        <div class="small muted">Prochaine : {p.nextDate ? relativeDay(p.nextDate, p.date) : 'bientôt'}.</div>
      {:else if p.skippedToday}
        <div class="label">Séance {p.nextNumber} reportée</div>
        <div class="small">{skipMsg ?? 'Pas de souci. Elle t’attend.'}</div>
        {#if p.nextDate}<div class="small muted">Prochaine : {relativeDay(p.nextDate, p.date)}.</div>{/if}
        {#if shortOffer}<button class="btn primary" onclick={() => start('short')}>Version courte maintenant</button>{/if}
        <button class="link" onclick={undoSkip}>Annuler, je peux finalement</button>
      {:else}
        <div class="label">Séance {p.nextNumber} · {p.templateName}{p.deload ? ' · allégée' : ''}</div>
        <div class="h2">{p.focus}</div>
        <div class="small muted">≈ {p.minutes} min · {p.exerciseCount} exercices</div>
        {#if p.readiness?.level === 'red'}
          <div class="banner warn">Aujourd’hui : repos ou marche.</div>
          <button class="btn" onclick={() => start('light')}>Séance très légère quand même</button>
        {:else}
          <button class="btn primary" onclick={() => start(p.readiness?.level === 'yellow' ? 'light' : 'normal')}>
            {p.readiness?.level === 'yellow' ? 'Commencer (version légère)' : 'Commencer la séance'}
          </button>
        {/if}
        <button class="link" onclick={() => (skipOpen = true)}>Je ne peux pas aujourd'hui</button>
      {/if}
    </div>

    <div class="grid2">
      <div class="card">
        <div class="label">Eau</div>
        <div style="font-size: 20px; font-weight: 700">{waterL(p.water)} L <span class="small muted">/ ≈ 2,5–3 L</span></div>
        <div class="row" style="gap: 6px">
          <button class="btn" style="flex: 1" onclick={() => water(250)}>+ 250 ml</button>
          <button class="btn" style="width: 44px; padding: 0" aria-label="Retirer 250 ml" onclick={() => water(-250)}>−</button>
        </div>
      </div>
      <div class="card">
        <div class="label">Aujourd'hui</div>
        <div class="small">{p.checkIn ? '✓' : '○'} Check-in</div>
        <div class="small">{p.trainedToday ? '✓' : '○'} Séance {p.trainedToday ? 'faite' : p.nextNumber}</div>
        <div class="small">{p.water >= 2500 ? '✓' : '○'} Eau</div>
      </div>
    </div>

    {#if diagNeeded}
      <button class="banner" style="text-align: left" onclick={() => (app.overlay = 'diagnostics')}><b>1re fois sur ce téléphone ? Vérifie-le (1 min) →</b></button>
    {/if}

    <SodaCard />

    {#if supps.length}
      <div class="card">
        <div class="label">Suppléments</div>
        <div class="row" style="flex-wrap: wrap; gap: 8px">
          {#each supps as id (id)}
            <button class="choice" class:on={taken.has(id)} onclick={() => takeSupp(id)}>{taken.has(id) ? '✓ ' : ''}{SUPPLEMENT_BY_ID[id]?.name.split(' (')[0] ?? id}</button>
          {/each}
        </div>
      </div>
    {/if}

    {#if reviewReady}
      <button class="banner" style="text-align: left" onclick={() => { app.tab = 'progress'; app.progressSub = 'bilans'; }}>
        <b>Ton bilan de la semaine est prêt →</b>
      </button>
    {/if}

  </div>

  <Sheet bind:open={skipOpen} title="Pourquoi ?">
    <div class="grid2">
      {#each reasons as r (r.id)}
        <button class="choice" onclick={() => skip(r)}>{r.label}</button>
      {/each}
    </div>
  </Sheet>
{/if}
