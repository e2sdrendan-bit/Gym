<script lang="ts">
  import { app } from '../store.svelte';
  import { getSecret } from '../../db/nutritionRepo';
  import { setKV } from '../../db/repo';
  import { report, runChecks, testGeminiKey, testOpenFoodFacts, type CheckResult } from '../../lib/diagnostics';

  let results = $state<CheckResult[]>([]);
  let running = $state(false);
  let finished = $state(false);
  let hasKey = $state(false);
  $effect(() => {
    getSecret('gemini').then((k) => (hasKey = !!k));
  });

  const color = { ok: 'var(--green)', warn: 'var(--amber)', fail: 'var(--red)' };
  const icon = { ok: '✓', warn: '!', fail: '✕' };

  async function run() {
    running = true;
    finished = false;
    results = [];
    await runChecks((r) => (results = [...results, r]));
    running = false;
    finished = true;
    await setKV('diagDone', new Date().toISOString());
    app.bump();
  }

  async function online(kind: 'off' | 'gemini') {
    const label = kind === 'off' ? 'Open Food Facts (en ligne)' : 'Clé Gemini (en ligne)';
    let r: CheckResult;
    try {
      const [status, detail] = kind === 'off' ? await testOpenFoodFacts() : await testGeminiKey((await getSecret('gemini'))!);
      r = { id: kind, label, status, detail };
    } catch (e) {
      r = { id: kind, label, status: 'fail', detail: (e as Error).message.slice(0, 100) };
    }
    results = [...results.filter((x) => x.id !== kind), r];
  }

  async function copy() {
    const text = report(results, __APP_VERSION__);
    try {
      await navigator.clipboard.writeText(text);
      app.say('Rapport copié : colle-le dans ton message');
    } catch {
      app.say('Copie impossible : fais une capture d’écran');
    }
  }
</script>

<div class="screen full">
  <div class="between">
    <h1 class="h2">Vérifier mon iPhone</h1>
    <button class="btn" style="width: 48px; padding: 0" aria-label="Fermer" onclick={() => (app.overlay = null)}>✕</button>
  </div>
  <div class="small muted">Teste ce dont l’app a besoin sur ce téléphone. Rien n’est envoyé. La première lecture d’étiquette télécharge ≈ 8 Mo (une seule fois).</div>
  <button class="btn primary" disabled={running} onclick={run}>{running ? 'Vérification…' : finished ? 'Refaire la vérification' : 'Lancer la vérification'}</button>

  {#each results as r (r.id)}
    <div class="card" style="flex-direction: row; align-items: flex-start; gap: 10px; padding: 12px">
      <span style="color: {color[r.status]}; font-weight: 800; width: 18px; text-align: center" aria-label={r.status}>{icon[r.status]}</span>
      <div style="flex: 1"><div style="font-weight: 600">{r.label}</div><div class="small muted">{r.detail}</div></div>
    </div>
  {/each}
  {#if running}<div class="small muted">En cours…</div>{/if}

  {#if finished}
    <div class="label">Tests en ligne (facultatifs)</div>
    <button class="btn" onclick={() => online('off')}>Tester Open Food Facts</button>
    {#if hasKey}<button class="btn" onclick={() => online('gemini')}>Tester ma clé Gemini</button>{/if}
    <div class="small muted">Open Food Facts : un code-barres de test est envoyé. Gemini : ta clé est envoyée à Google pour vérification, aucune photo.</div>
    <button class="btn primary" onclick={copy}>Copier le rapport</button>
  {/if}
</div>
