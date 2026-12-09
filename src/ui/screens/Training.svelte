<script lang="ts">
  import { app } from '../store.svelte';
  import * as repo from '../../db/repo';
  import { blockedRanges } from '../plan';
  import { projectUpcoming, slotFor, type ProjectedSession } from '../../core/scheduler';
  import { buildPrescriptions, estimateMinutes } from '../../core/session';
  import { addDays, nextMonday, relativeDay, shortDate, today } from '../../core/dates';
  import { TEMPLATES } from '../../data/program';
  import { getExercise } from '../../data/exercises';
  import type { CalendarEvent, Workout } from '../../db/schema';

  let upcoming = $state<ProjectedSession[]>([]);
  let events = $state<CalendarEvent[]>([]);
  let done = $state<Workout[]>([]);
  let nextNumber = $state(1);
  let openN = $state<number | null>(null);
  let evLabel = $state('Vacances');
  let evStart = $state('');
  let evEnd = $state('');
  let evError = $state('');

  const p = $derived(app.profile!);
  const slot = $derived(slotFor(nextNumber, p.sessionsPerWeek));

  $effect(() => {
    app.version;
    (async () => {
      nextNumber = await repo.nextSessionNumber();
      done = (await repo.doneWorkouts()).reverse();
      events = await repo.listEvents();
      const t = today();
      upcoming = projectUpcoming({
        from: t < p.startDate ? p.startDate : t,
        count: 6,
        nextSessionNumber: nextNumber,
        sessionsPerWeek: p.sessionsPerWeek,
        doneDates: done.map((w) => w.date),
        blocked: await blockedRanges(),
      });
    })();
  });

  // ---------- soirs pris (travail) ----------
  const next14 = $derived(Array.from({ length: 14 }, (_, i) => addDays(today(), i)));
  const busy = $derived(new Map(events.filter((e) => e.kind === 'bloque' && e.start === e.end).map((e) => [e.start, e.id!])));

  async function toggleBusy(d: string) {
    const id = busy.get(d);
    if (id) await repo.deleteEvent(id);
    else await repo.addEvent({ kind: 'bloque', label: 'Pris', start: d, end: d });
    app.bump();
  }

  // ---------- rappels calendrier ----------
  let calTime = $state('18:30');
  $effect(() => {
    repo.getKV<string>('sessionTime').then((t) => t && (calTime = t));
  });

  async function exportCalendar() {
    await repo.setKV('sessionTime', calTime);
    const { buildIcs } = await import('../../core/ics');
    const t = today();
    const list = projectUpcoming({
      from: t < p.startDate ? p.startDate : t,
      count: p.sessionsPerWeek * 2,
      nextSessionNumber: nextNumber,
      sessionsPerWeek: p.sessionsPerWeek,
      doneDates: done.map((w) => w.date),
      blocked: await blockedRanges(),
    });
    const evs = list.map((u) => {
      const s = slotFor(u.sessionNumber, p.sessionsPerWeek);
      const items = buildPrescriptions(s, p.swaps);
      return { uid: `seance-${u.sessionNumber}-${u.date}`, date: u.date, time: calTime, minutes: estimateMinutes(items), title: `Gym : séance ${u.sessionNumber} (${TEMPLATES[u.templateId].name})`, description: 'Ouvre Project 365 pour la séance guidée.', alarmMinutesBefore: 60 };
    });
    const monday = nextMonday(addDays(t, 1));
    evs.push({ uid: `bilan-${monday}`, date: monday, time: '09:00', minutes: 10, title: 'Project 365 : bilan de la semaine', description: 'Onglet Progrès → Bilans.', alarmMinutesBefore: 0 });
    const ics = buildIcs(evs);
    const file = new File([ics], 'project365-seances.ics', { type: 'text/calendar' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    app.say(`${evs.length} rappels prêts à ajouter au calendrier`);
  }

  async function addEvent() {
    evError = '';
    if (!evStart || !evEnd) return (evError = 'Choisis les deux dates.');
    try {
      await repo.addEvent({ kind: 'vacances', label: evLabel || 'Pause', start: evStart, end: evEnd });
      evStart = evEnd = '';
      app.bump();
    } catch (e) {
      evError = (e as Error).message;
    }
  }
</script>

<div class="screen">
  <h1 class="title">Entraînement</h1>
  <button class="card row" style="text-align: left" onclick={() => (app.overlay = 'bodyweight')}>
    <div style="flex: 1"><div style="font-weight: 600">Séance sans matériel</div><div class="small muted">Hôtel, vacances, gym fermé : 15–25 min, facultatif.</div></div>
    <span aria-hidden="true">›</span>
  </button>
  <div class="card">
    <div class="between"><b>Bloc {slot.blockIndex} · {slot.block.name}</b><span class="small muted">{slot.sessionInBlock + 1} / {slot.blockLength}</span></div>
    <div class="progress"><div style="width: {(slot.sessionInBlock / slot.blockLength) * 100}%"></div></div>
    <div class="small muted">{slot.block.goal}{slot.isDeload ? ' Semaine allégée en cours.' : ''}</div>
  </div>

  <div class="label">Prochaines séances (dates proposées)</div>
  {#each upcoming as u, i (u.sessionNumber)}
    {@const s = slotFor(u.sessionNumber, p.sessionsPerWeek)}
    {@const items = buildPrescriptions(s, p.swaps)}
    <button class="card" style="text-align: left; {i === 0 ? 'border: 1px solid var(--accent)' : ''}" onclick={() => (openN = openN === u.sessionNumber ? null : u.sessionNumber)}>
      <div class="between">
        <div>
          <div style="font-weight: 700">Séance {u.sessionNumber} · {TEMPLATES[u.templateId].name}{s.isDeload ? ' · allégée' : ''}</div>
          <div class="small muted">≈ {estimateMinutes(items)} min · {items.length} exercices</div>
        </div>
        <div class="small" style="color: {i === 0 ? 'var(--accent)' : 'var(--muted)'}; font-weight: 600">{relativeDay(u.date, today())}</div>
      </div>
      {#if openN === u.sessionNumber}
        {#each items as it (it.exerciseId)}
          <div class="small">• {getExercise(it.exerciseId).fr} <span class="muted">· {it.sets} × {it.repMin}–{it.repMax}</span></div>
        {/each}
      {/if}
    </button>
  {/each}
  <p class="small muted">Les séances sont numérotées : si tu en manques une, elle attend simplement. Tu n’as jamais à doubler.</p>

  <div class="card">
    <div class="label">Soirs où tu ne peux pas (14 prochains jours)</div>
    <div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px">
      {#each next14 as d (d)}
        <button class="choice" style="padding: 0; font-size: 12px; min-height: 52px; line-height: 1.2; {busy.has(d) ? 'background: #2c1414; border-color: var(--red); color: var(--red)' : ''}" aria-pressed={busy.has(d)} aria-label="{shortDate(d)}{busy.has(d) ? ' : pris' : ''}" onclick={() => toggleBusy(d)}>
          {shortDate(d).split(' ')[0]}<br /><b>{Number(d.slice(8))}</b>
        </button>
      {/each}
    </div>
    <div class="small muted">Touche les soirs où tu travailles : les dates proposées s’ajustent. Rien n’est manqué, la file attend.</div>
  </div>

  <div class="card">
    <div class="label">Rappels dans ton calendrier</div>
    <div class="row">
      <label class="stack" style="gap: 4px; flex: 1"><span class="small muted">Heure de tes séances</span><input type="time" bind:value={calTime} /></label>
      <button class="btn" style="align-self: flex-end" onclick={exportCalendar}>Ajouter au calendrier</button>
    </div>
    <div class="small muted">Ajoute les 2 prochaines semaines de séances (rappel 1 h avant) et le bilan du lundi. Après un changement d’horaire, refais-le : supprime d’abord les anciens rappels dans Calendrier.</div>
  </div>

  <div class="label">Pauses et vacances</div>
  {#each events.filter((e) => e.kind === 'vacances') as e (e.id)}
    <div class="card between" style="background: #13202e">
      <div><b>{e.label}</b><div class="small muted">{shortDate(e.start)} → {shortDate(e.end)}</div></div>
      <button class="link" onclick={async () => { await repo.deleteEvent(e.id!); app.bump(); }}>Retirer</button>
    </div>
  {/each}
  <div class="card">
    <input placeholder="Nom de la pause (ex. Vacances)" bind:value={evLabel} />
    <div class="grid2">
      <label class="stack"><span class="small muted">Du</span><input type="date" bind:value={evStart} /></label>
      <label class="stack"><span class="small muted">Au</span><input type="date" bind:value={evEnd} /></label>
    </div>
    {#if evError}<div class="small" style="color: var(--red)">{evError}</div>{/if}
    <button class="btn" onclick={addEvent}>Ajouter la pause</button>
  </div>

  <div class="label">Séances terminées ({done.length})</div>
  {#each done.slice(0, 8) as w (w.id)}
    <div class="between small"><span>Séance {w.sessionNumber} · {TEMPLATES[w.templateId]?.name}</span><span class="muted">{shortDate(w.date)}</span></div>
  {:else}
    <div class="small muted">Aucune pour l’instant.</div>
  {/each}
</div>
