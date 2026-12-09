<script lang="ts">
  import { app } from '../store.svelte';
  import * as repo from '../../db/repo';
  import * as body from '../../db/bodyRepo';
  import { MEASURES, type MeasureKey } from '../../db/bodyRepo';
  import type { BodyMetric, PhotoPose, ProgressPhoto } from '../../db/schema';
  import { shortDate, today } from '../../core/dates';
  import LineChart from '../components/LineChart.svelte';
  import Sheet from '../components/Sheet.svelte';

  let metrics = $state<BodyMetric[]>([]);
  let weightIn = $state<number | null>(null);
  let measuring = $state(false);
  let form = $state<Partial<Record<MeasureKey, number>>>({});
  let pics = $state<ProgressPhoto[]>([]);
  let urls = $state<Map<number, string>>(new Map());
  let pose = $state<PhotoPose>('face');
  let viewing = $state<ProgressPhoto | null>(null);

  $effect(() => {
    app.version;
    (async () => {
      metrics = await repo.bodyMetrics();
      const list = await body.photos();
      for (const u of urls.values()) URL.revokeObjectURL(u);
      urls = new Map(list.map((p) => [p.id!, URL.createObjectURL(p.blob)]));
      pics = list;
    })();
  });

  const weights = $derived(metrics.filter((m) => m.weightKg).map((m) => ({ x: shortDate(m.date), y: Math.round(m.weightKg! * 2.20462 * 10) / 10 })));
  const latest = (k: MeasureKey) => metrics.filter((m) => m[k]).at(-1);
  const first = (k: MeasureKey) => metrics.find((m) => m[k]);
  const posePics = $derived(pics.filter((p) => p.pose === pose));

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

  async function saveMeasures() {
    try {
      await body.saveMeasures(today(), $state.snapshot(form));
      measuring = false;
      form = {};
      app.bump();
      app.say('Mensurations enregistrées');
    } catch (e) {
      app.say((e as Error).message);
    }
  }

  async function addPhoto(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    (e.target as HTMLInputElement).value = '';
    if (!f) return;
    const { loadImage, toCanvas } = await import('../../lib/image');
    const canvas = toCanvas(await loadImage(f), 1280);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.82));
    if (!blob) return;
    await body.addPhoto(today(), pose, blob);
    app.bump();
    app.say('Photo gardée sur ton téléphone');
  }

  async function exportPhotos() {
    const files = pics.map((p) => new File([p.blob], `progres-${p.date}-${p.pose}-${p.id}.jpg`, { type: 'image/jpeg' }));
    if (files.length && navigator.canShare?.({ files })) await navigator.share({ files, title: 'Photos de progrès' }).catch(() => {});
    else app.say('Partage de fichiers non disponible ici.');
  }

  async function del(p: ProgressPhoto) {
    await body.deletePhoto(p.id!);
    viewing = null;
    app.bump();
  }
</script>

<div class="card">
  <div class="label">Poids</div>
  <LineChart points={weights} label="Poids" unit=" lb" />
  <div class="row">
    <input type="number" inputmode="decimal" placeholder="Poids du matin (lb)" bind:value={weightIn} />
    <button class="btn" onclick={addWeight}>Ajouter</button>
  </div>
  <div class="small muted">Le matin, quelques fois par semaine. Seule la tendance compte.</div>
</div>

<div class="card">
  <div class="between"><span class="label">Mensurations</span><button class="btn" onclick={() => (measuring = true)}>Mesurer</button></div>
  {#each MEASURES as m (m.k)}
    {@const l = latest(m.k)}
    {@const f0 = first(m.k)}
    {#if l}
      <div class="between small"><span>{m.label}</span><span><b>{String(l[m.k]).replace('.', ',')} cm</b>{#if f0 && f0 !== l}<span class="muted"> ({(l[m.k]! - f0[m.k]!) >= 0 ? '+' : ''}{(l[m.k]! - f0[m.k]!).toFixed(1).replace('.', ',')} depuis le {shortDate(f0.date)})</span>{/if}</span></div>
    {/if}
  {/each}
  {#if !metrics.some((m) => MEASURES.some((x) => m[x.k]))}<div class="small muted">Une fois par mois suffit. Pour la forme en V : épaules qui montent, taille stable.</div>{/if}
</div>

<div class="card">
  <div class="between"><span class="label">Photos de progrès</span>{#if pics.length}<button class="link" onclick={exportPhotos}>Exporter</button>{/if}</div>
  <div class="grid3">
    {#each ['face', 'profil', 'dos'] as p}
      <button class="choice" class:on={pose === p} onclick={() => (pose = p as PhotoPose)}>{p === 'face' ? 'Face' : p === 'profil' ? 'Profil' : 'Dos'}</button>
    {/each}
  </div>
  {#if posePics.length >= 2}
    <div class="grid2">
      <div class="stack" style="gap: 4px"><img src={urls.get(posePics[0].id!)} alt="Première, {pose}" style="width: 100%; aspect-ratio: 3/4; object-fit: cover; border-radius: 12px" /><span class="small muted">{shortDate(posePics[0].date)}</span></div>
      <div class="stack" style="gap: 4px"><img src={urls.get(posePics.at(-1)!.id!)} alt="Dernière, {pose}" style="width: 100%; aspect-ratio: 3/4; object-fit: cover; border-radius: 12px" /><span class="small muted">{shortDate(posePics.at(-1)!.date)}</span></div>
    </div>
  {/if}
  {#if posePics.length}
    <div class="row" style="overflow-x: auto; gap: 6px">
      {#each posePics as p (p.id)}
        <button onclick={() => (viewing = p)}><img src={urls.get(p.id!)} alt="Photo du {shortDate(p.date)}" style="width: 56px; height: 74px; object-fit: cover; border-radius: 8px" /></button>
      {/each}
    </div>
  {/if}
  <label class="btn">
    + Photo ({pose})
    <input type="file" accept="image/*" capture="user" hidden onchange={addPhoto} />
  </label>
  <div class="small muted">Même endroit, même lumière, même heure (le matin), une fois par mois. Les photos restent sur ton téléphone : elles ne sont ni envoyées ni dans le fichier de sauvegarde. Utilise « Exporter » pour les garder dans Photos ou Fichiers.</div>
</div>

<Sheet open={measuring} title="Mensurations (cm)" onclose={() => (measuring = false)}>
  {#each MEASURES as m (m.k)}
    <label class="stack" style="gap: 4px">
      <span><b>{m.label}</b> <span class="small muted">{m.how}</span></span>
      <input type="number" inputmode="decimal" step="0.5" placeholder={latest(m.k) ? String(latest(m.k)![m.k]) : 'cm'} bind:value={form[m.k]} />
    </label>
  {/each}
  <div class="small muted">Ruban souple, sur la peau, sans serrer. Laisse vide ce que tu ne mesures pas.</div>
  <button class="btn primary block" onclick={saveMeasures}>Enregistrer</button>
</Sheet>

<Sheet open={!!viewing} title={viewing ? shortDate(viewing.date) : ''} onclose={() => (viewing = null)}>
  {#if viewing}
    <img src={urls.get(viewing.id!)} alt="Progrès en grand" style="width: 100%; border-radius: 12px" />
    <button class="btn danger block" onclick={() => del(viewing!)}>Supprimer cette photo</button>
  {/if}
</Sheet>
