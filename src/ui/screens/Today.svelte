<script lang="ts">
  import { app } from '../store.svelte';
  import { todayPlan, forceDeload, type TodayPlan } from '../plan';
  import * as repo from '../../db/repo';
  import { longDate, relativeDay } from '../../core/dates';
  import type { SkipReason } from '../../core/types';
  import Icon from '../components/Icon.svelte';
  import Sheet from '../components/Sheet.svelte';

  let plan = $state<TodayPlan | null>(null);
  let skipOpen = $state(false);

  $effect(() => {
    app.version;
    if (app.profile) todayPlan(app.profile).then((p) => (plan = p));
  });

  const dotColor = { green: 'var(--green)', yellow: 'var(--amber)', red: 'var(--red)' };
  const reasons: { id: SkipReason; label: string; msg: string }[] = [
    { id: 'travail', label: 'Travail', msg: 'Séance déplacée à ton prochain jour libre. Rien ne se double.' },
    { id: 'imprevu', label: 'Imprévu', msg: 'Séance déplacée à ton prochain jour libre. Rien ne se double.' },
    { id: 'fatigue', label: 'Fatigue', msg: 'Repos aujourd’hui. Demain, si ton check-in reste moyen, la séance sera allégée.' },
    { id: 'malade', label: 'Malade', msg: 'Repos jusqu’à 24 h sans symptômes, puis reprise allégée.' },
    { id: 'douleur', label: 'Douleur', msg: 'Noté. Signale la zone pendant la prochaine séance : les exercices concernés seront remplacés. Si ça persiste, consulte un physio ou un médecin.' },
    { id: 'motivation', label: 'Pas motivé', msg: 'Une version courte (≈ 30 min, 3 exercices) est possible maintenant. Sinon, la séance attend.' },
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
        {p.daysSinceBackup === null ? 'Aucune sauvegarde vérifiée pour l’instant.' : `Dernière sauvegarde : il y a ${p.daysSinceBackup} jours.`}
        <b> Sauvegarder maintenant →</b>
      </button>
    {/if}

    <button class="card row" style="text-align: left" onclick={() => (app.overlay = 'checkin')}>
      <div class="dot" style="background: {p.readiness ? dotColor[p.readiness.level] : 'var(--line)'}"></div>
      <div style="flex: 1">
        <div style="font-weight: 600">{p.readiness ? p.readiness.title : 'Check-in du matin (20 s)'}</div>
        <div class="small muted">{p.readiness ? p.readiness.advice : 'Sommeil, énergie, courbatures : l’app ajuste ta séance.'}</div>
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
        <div class="small muted">Si tu en as envie : 20 min sans matériel (pompes, squats, fentes, gainage). Ta prochaine séance t’attend au retour : séance {p.nextNumber}, {p.templateName}.</div>
      {:else if p.trainedToday}
        <div class="label">Séance terminée aujourd'hui</div>
        <div class="h2">Bien joué. Récupère.</div>
        <div class="small muted">Prochaine : séance {p.nextNumber} · {p.templateName}{p.nextDate ? ` · ${relativeDay(p.nextDate, p.date)}` : ''}.</div>
      {:else if p.skippedToday}
        <div class="label">Séance {p.nextNumber} reportée</div>
        <div class="small">{skipMsg ?? 'Reportée au prochain jour libre. Rien ne se double.'}</div>
        {#if p.nextDate}<div class="small muted">Proposée : {relativeDay(p.nextDate, p.date)}.</div>{/if}
        {#if shortOffer}<button class="btn primary" onclick={() => start('short')}>Version courte maintenant</button>{/if}
        <button class="link" onclick={undoSkip}>Annuler, je peux finalement</button>
      {:else}
        <div class="label">Séance {p.nextNumber} · {p.templateName}{p.deload ? ' · allégée' : ''}</div>
        <div class="h2">{p.focus}</div>
        <div class="row small muted" style="gap: 14px; flex-wrap: wrap">
          <span>≈ {p.minutes} min</span><span>{p.exerciseCount} exercices</span>
          {#if p.toCalibrate}<span>{p.toCalibrate} à calibrer</span>{/if}
        </div>
        {#if !p.counter.started}
          <div class="small muted">Ton programme commence le jour 1. Tu peux quand même faire ta première séance avant.</div>
        {/if}
        {#if p.readiness?.level === 'red'}
          <div class="banner warn">Récupération faible : repos ou marche conseillés aujourd’hui.</div>
          <button class="btn" onclick={() => start('light')}>Faire quand même une séance très allégée</button>
        {:else}
          <button class="btn primary" onclick={() => start(p.readiness?.level === 'yellow' ? 'light' : 'normal')}>
            {p.readiness?.level === 'yellow' ? 'Commencer (version allégée)' : 'Commencer la séance'}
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
        <div class="small muted">○ Coucher régulier</div>
      </div>
    </div>

    <div class="card">
      <div class="label">Repas</div>
      <div class="small muted">Le planificateur de repas arrive dans une prochaine version. En attendant : une source de protéines à chaque repas, et un 3e repas ou une collation après l’entraînement.</div>
    </div>
  </div>

  <Sheet bind:open={skipOpen} title="Pourquoi ?">
    <p class="small muted">Un tap. La séance reste en tête de file : rien ne se perd, rien ne se double.</p>
    <div class="grid2">
      {#each reasons as r (r.id)}
        <button class="choice" onclick={() => skip(r)}>{r.label}</button>
      {/each}
    </div>
  </Sheet>
{/if}
