<script lang="ts">
  import type { Exercise } from '../../core/types';
  import { answerCalibration, startCalibration, MAX_TRIALS, TRIAL_REPS, type CalibrationAnswer, type CalibrationState } from '../../core/calibration';
  import { ASSISTED } from '../../data/exercises';
  import { formatLoad, type Unit } from '../../core/units';
  import Stepper from '../components/Stepper.svelte';

  let { ex, unit, onfound, onstopped }: {
    ex: Exercise; unit: Unit;
    onfound: (s: CalibrationState) => void;
    onstopped: (s: CalibrationState) => void;
  } = $props();

  const inverted = ASSISTED.has(ex.id);
  let s = $state<CalibrationState>(startCalibration(ex.id, ex.calibrationStart, ex.increment, inverted));
  let load = $state(ex.calibrationStart);

  function answer(a: CalibrationAnswer) {
    // La charge réellement utilisée (la machine n'a pas toujours la valeur exacte).
    s = answerCalibration({ ...s, currentLoad: load }, a);
    load = s.currentLoad;
    if (s.status === 'found') onfound(s);
    if (s.status === 'stopped') onstopped(s);
  }

  const labels: Record<string, string> = { tres_facile: 'Très facile', facile: 'Facile', parfait: 'Parfait', trop_dur: 'Trop dur', technique: 'Technique pas propre', douleur: 'Douleur' };
</script>

<div class="stack" style="gap: 10px">
  <div class="row"><span class="pill" style="background: var(--blue); color: #0b0d10">ON CHERCHE TA CHARGE</span><span class="small muted">essai {s.trials.length + 1}/{MAX_TRIALS}</span></div>
  {#if inverted}
    <div class="banner small">Ici, le poids t’<b>aide</b> : plus il est haut, plus c’est facile.</div>
  {/if}
  <Stepper label="Mets ce poids" bind:value={load} step={ex.increment || 5} display={formatLoad(load, unit)} />
  <div style="text-align: center; font-weight: 600">Fais {TRIAL_REPS} reps lentement. C’était :</div>
  <div class="stack" style="gap: 6px">
    <button class="choice left" onclick={() => answer('tres_facile')}>Trop facile</button>
    <button class="choice left" onclick={() => answer('facile')}>Facile</button>
    <button class="choice left" onclick={() => answer('parfait')}>Parfait : dur à la fin, mais propre</button>
    <button class="choice left" onclick={() => answer('trop_dur')}>Trop dur</button>
  </div>
  <div class="grid2">
    <button class="btn" style="color: var(--amber)" onclick={() => answer('technique')}>Mouvement pas propre</button>
    <button class="btn danger" onclick={() => answer('douleur')}>J’ai mal</button>
  </div>
  {#each s.trials as t, i (i)}
    <div class="between small muted" style="border-bottom: 1px solid var(--surface2); padding-bottom: 4px">
      <span>Essai {i + 1} · {formatLoad(t.load, unit)}</span><span>{labels[t.answer]}</span>
    </div>
  {/each}
</div>
