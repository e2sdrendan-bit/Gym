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
  <div class="row"><span class="pill" style="background: var(--blue); color: #0b0d10">CALIBRATION</span><span class="small muted">Essai {s.trials.length + 1} sur {MAX_TRIALS} max</span></div>
  {#if inverted}
    <div class="banner small">Sur cette machine, la charge est une <b>aide</b> : plus elle est haute, plus c’est facile.</div>
  {/if}
  <div style="text-align: center">
    <div class="small muted">{s.trials.length === 0 ? 'On commence très léger.' : s.message}</div>
  </div>
  <Stepper label="Charge de l'essai" bind:value={load} step={ex.increment || 5} display={formatLoad(load, unit)} />
  <div style="text-align: center">Fais <b>{TRIAL_REPS} répétitions contrôlées</b>, puis dis-moi :</div>
  <div class="stack" style="gap: 6px">
    <button class="choice left" onclick={() => answer('tres_facile')}>Très facile</button>
    <button class="choice left" onclick={() => answer('facile')}>Facile</button>
    <button class="choice left" onclick={() => answer('parfait')}>Encore quelques reps possibles : parfait</button>
    <button class="choice left" onclick={() => answer('trop_dur')}>Trop dur</button>
  </div>
  <div class="grid2">
    <button class="btn" style="color: var(--amber)" onclick={() => answer('technique')}>Technique pas propre</button>
    <button class="btn danger" onclick={() => answer('douleur')}>Douleur : arrêter</button>
  </div>
  {#each s.trials as t, i (i)}
    <div class="between small muted" style="border-bottom: 1px solid var(--surface2); padding-bottom: 4px">
      <span>Essai {i + 1} · {formatLoad(t.load, unit)}</span><span>{labels[t.answer]}</span>
    </div>
  {/each}
</div>
