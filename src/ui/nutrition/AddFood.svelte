<script lang="ts">
  import { app } from '../store.svelte';
  import * as nrepo from '../../db/nutritionRepo';
  import { getKV, setKV } from '../../db/repo';
  import type { FoodLogEntry, FoodSource } from '../../db/schema';
  import { parseLabel, atwaterGap, estimatePlate, PLATES, SIZE_FACTOR, scaleMacros, roundMacros, addMacros, ZERO, MICRO_KEYS, type Macros, type PlateKind, type PlateSize } from '../../core/nutrition';
  import { allergyTerms, isAllowed, type Food } from '../../data/foods';
  import MacroFields from './MacroFields.svelte';
  import MicroLine from './MicroLine.svelte';

  let { date, onclose }: { date: string; onclose: () => void } = $props();

  type Mode = 'menu' | 'photo' | 'label' | 'barcode' | 'search' | 'confirm';
  let mode = $state<Mode>('menu');
  let busy = $state(false);
  let progress = $state(0);
  let err = $state<string | null>(null);
  let recents = $state<FoodLogEntry[]>([]);
  let favs = $state<FoodLogEntry[]>([]);
  let geminiKey = $state<string | undefined>();

  // Confirmation commune
  interface Draft { name: string; per100: Macros | null; grams: number; macros: Macros; source: FoodSource; thumb?: string; foodId?: string; note?: string; barcode?: string; saveFood: boolean }
  let draft = $state<Draft | null>(null);
  let editValues = $state(false);

  $effect(() => {
    nrepo.recentEntries(8).then((r) => (recents = r));
    nrepo.favorites().then((f) => (favs = f));
    nrepo.getSecret('gemini').then((k) => (geminiKey = k));
  });

  const terms = $derived(allergyTerms(app.profile?.allergies ?? ''));

  function computed(d: Draft): Macros {
    if (d.per100 && !editValues) return roundMacros(scaleMacros(d.per100, d.grams / 100));
    return d.macros;
  }

  function openConfirm(d: Omit<Draft, 'macros'> & { macros?: Macros }) {
    editValues = !d.per100;
    draft = { ...d, macros: d.macros ?? roundMacros(scaleMacros(d.per100!, d.grams / 100)) };
    mode = 'confirm';
  }

  async function save() {
    if (!draft) return;
    const macros = computed(draft);
    if (draft.saveFood && draft.per100) {
      const id = draft.foodId ?? `perso_${draft.barcode ?? Date.now().toString(36)}`;
      await nrepo.saveCustomFood({ id, name: draft.name, barcode: draft.barcode, per100: draft.per100, portion: { g: draft.grams, label: `${draft.grams} g` }, source: draft.source });
      draft.foodId = id;
    }
    await nrepo.logFood({ date, name: draft.name.trim() || 'Aliment', grams: draft.grams || undefined, foodId: draft.foodId, macros, source: draft.source, thumb: draft.thumb, note: draft.note });
    app.bump();
    app.say(`Ajouté : ${draft.name}`);
    onclose();
  }

  async function quickAdd(e: FoodLogEntry) {
    await nrepo.logFood({ date, name: e.name, grams: e.grams, foodId: e.foodId, macros: e.macros, source: e.source });
    app.bump();
    app.say(`Ajouté : ${e.name}`);
    onclose();
  }

  // ---------- photo de repas ----------
  let photoFile = $state<File | null>(null);
  let photoThumb = $state<string | undefined>();
  let ai = $state<import('../../lib/gemini').MealEstimate | null>(null);
  let aiGrams = $state<number[]>([]);
  let plateKind = $state<PlateKind>('equilibre');
  let plateSize = $state<PlateSize>('moyenne');
  let geminiConsent = $state(false);

  async function pickPhoto(e: Event, next: 'photo' | 'label' | 'barcode') {
    const f = (e.target as HTMLInputElement).files?.[0];
    (e.target as HTMLInputElement).value = '';
    if (!f) return;
    err = null;
    mode = next;
    if (next === 'photo') {
      photoFile = f;
      ai = null;
      const { thumbnail } = await import('../../lib/image');
      photoThumb = await thumbnail(f).catch(() => undefined);
      geminiConsent = (await getKV<boolean>('consent:gemini')) ?? false;
    } else if (next === 'label') {
      await runLabel(f);
    } else {
      await runBarcode(f);
    }
  }

  async function analyze() {
    if (!photoFile || !geminiKey) return;
    busy = true;
    err = null;
    try {
      if (!geminiConsent) {
        await setKV('consent:gemini', true);
        geminiConsent = true;
      }
      const { loadImage, toCanvas, canvasToJpegBase64 } = await import('../../lib/image');
      const gem = await import('../../lib/gemini');
      const { analyzeMeal } = gem;
      itemToMacros = gem.itemToMacros;
      const img = await loadImage(photoFile);
      const b64 = canvasToJpegBase64(toCanvas(img, 1024), 0.8);
      const preferred = await getKV<string>('geminiModel');
      const { estimate, model } = await analyzeMeal(geminiKey, b64, preferred);
      await setKV('geminiModel', model);
      if (!estimate.is_food || !estimate.items.length) {
        err = 'Gemini ne voit pas de nourriture sur la photo. Choisis le type de repas ci-dessous.';
      } else {
        ai = estimate;
        aiGrams = estimate.items.map((i) => i.grams);
      }
    } catch (e) {
      err = (e as Error).message;
    } finally {
      busy = false;
    }
  }

  let itemToMacros: typeof import('../../lib/gemini').itemToMacros | null = $state(null);
  const aiTotal = $derived.by((): Macros => {
    if (!ai || !itemToMacros) return { ...ZERO };
    const f = itemToMacros;
    return roundMacros(ai.items.reduce((acc, it, idx) => addMacros(acc, f(it, Number(aiGrams[idx]) || 0)), ZERO));
  });

  function useAi() {
    if (!ai) return;
    const note = ai.items.map((it, i) => `${it.name} ${Math.round(aiGrams[i])} g`).join(', ');
    openConfirm({ name: ai.dish, per100: null, grams: 0, macros: aiTotal, source: 'photo_ia', thumb: photoThumb, note, saveFood: false });
  }

  function usePlate() {
    openConfirm({ name: `${PLATES[plateKind].label} (${plateSize})`, per100: null, grams: 0, macros: estimatePlate(plateKind, plateSize), source: 'estimation', thumb: photoThumb, saveFood: false });
  }

  // ---------- étiquette ----------
  let labelText = $state('');
  let label = $state<ReturnType<typeof parseLabel> | null>(null);
  let labelName = $state('');
  let labelServing = $state(0);
  let labelPer = $state<Macros>({ kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  let labelPortions = $state(1);
  let labelBarcode = $state<string | undefined>();

  async function runLabel(f: File) {
    busy = true;
    progress = 0;
    label = null;
    try {
      const { readLabel } = await import('../../lib/ocr');
      labelText = await readLabel(f, (p) => (progress = p));
      label = parseLabel(labelText);
      labelServing = label.servingG ?? 100;
      labelPer = { kcal: label.kcal, protein: label.protein, carbs: label.carbs, fat: label.fat, fiber: label.fiber };
      for (const k of MICRO_KEYS) if (label[k] !== undefined) labelPer[k] = label[k];
      if (label.found < 3) err = 'Lecture partielle : vérifie et complète les valeurs à partir de l’étiquette.';
    } catch {
      err = 'Lecture impossible. Entre les valeurs de l’étiquette à la main.';
      label = { ...labelPer, found: 0 };
      labelServing = 100;
    } finally {
      busy = false;
    }
  }

  function useLabel() {
    const serving = Math.max(1, Number(labelServing) || 100);
    const per100 = scaleMacros(labelPer, 100 / serving);
    openConfirm({ name: labelName.trim() || 'Produit (étiquette)', per100, grams: Math.round(serving * labelPortions), source: 'etiquette', barcode: labelBarcode, saveFood: true });
  }

  // ---------- code-barres ----------
  let code = $state('');
  let offConsent = $state(false);
  let notFound = $state(false);

  async function runBarcode(f: File) {
    busy = true;
    notFound = false;
    try {
      const { readBarcode } = await import('../../lib/barcode');
      const c = await readBarcode(f);
      if (!c) err = 'Code-barres non lu. Rapproche-toi, évite les reflets, ou tape les chiffres.';
      else {
        code = c;
        await lookupCode();
      }
    } finally {
      busy = false;
    }
  }

  async function lookupCode() {
    err = null;
    notFound = false;
    const { validBarcode, normalizeBarcode } = await import('../../lib/barcode');
    const c = normalizeBarcode(code);
    code = c;
    if (!validBarcode(c)) {
      err = 'Ce code ne ressemble pas à un code-barres de produit (8, 12, 13 ou 14 chiffres).';
      return;
    }
    const local = await nrepo.customFoodByBarcode(c);
    if (local) {
      openConfirm({ name: local.name, per100: local.per100, grams: local.portion.g, source: 'code_barres', foodId: local.id, barcode: c, saveFood: false });
      return;
    }
    offConsent = (await getKV<boolean>('consent:off')) ?? false;
    if (!offConsent) return; // l'écran demande le consentement
    busy = true;
    try {
      const { lookupBarcode } = await import('../../lib/off');
      const p = await lookupBarcode(c);
      if (!p) {
        notFound = true;
        labelBarcode = c;
        return;
      }
      if (!p.complete) err = 'Fiche incomplète dans Open Food Facts : vérifie les valeurs.';
      editValues = false;
      openConfirm({ name: p.name, per100: p.per100, grams: p.servingG ?? 100, source: 'code_barres', barcode: c, saveFood: true });
    } catch {
      err = 'Pas de connexion : prends plutôt l’étiquette en photo (lecture hors ligne).';
    } finally {
      busy = false;
    }
  }

  async function acceptOff() {
    await setKV('consent:off', true);
    offConsent = true;
    await lookupCode();
  }

  // ---------- recherche ----------
  let q = $state('');
  let foods = $state<Food[]>([]);
  $effect(() => {
    if (mode === 'search' && !foods.length) nrepo.allFoods().then((f) => (foods = f));
  });
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const results = $derived(foods.filter((f) => isAllowed(f.name, terms) && norm(f.name).includes(norm(q))).slice(0, 40));

  function pickFood(f: Food) {
    openConfirm({ name: f.name, per100: f.per100, grams: f.portion.g, source: f.custom ? 'manuel' : 'base', foodId: f.id, saveFood: false });
  }

  function manual() {
    openConfirm({ name: '', per100: null, grams: 0, macros: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }, source: 'manuel', saveFood: false });
  }
</script>

{#if err}<div class="banner warn">{err}</div>{/if}

{#if mode === 'menu'}
  <div class="grid2">
    <label class="btn" style="min-height: 84px; flex-direction: column; gap: 4px">
      <span style="font-size: 26px">📷</span><span>Photo du repas</span>
      <input type="file" accept="image/*" capture="environment" hidden onchange={(e) => pickPhoto(e, 'photo')} />
    </label>
    <label class="btn" style="min-height: 84px; flex-direction: column; gap: 4px">
      <span style="font-size: 26px">🏷️</span><span>Étiquette</span>
      <input type="file" accept="image/*" capture="environment" hidden onchange={(e) => pickPhoto(e, 'label')} />
    </label>
    <label class="btn" style="min-height: 84px; flex-direction: column; gap: 4px">
      <span style="font-size: 26px">▥</span><span>Code-barres</span>
      <input type="file" accept="image/*" capture="environment" hidden onchange={(e) => pickPhoto(e, 'barcode')} />
    </label>
    <button class="btn" style="min-height: 84px; flex-direction: column; gap: 4px" onclick={() => (mode = 'search')}>
      <span style="font-size: 26px">🔍</span><span>Chercher</span>
    </button>
  </div>
  <div class="row" style="gap: 8px">
    <button class="link" onclick={() => { mode = 'barcode'; }}>Taper un code-barres</button>
    <button class="link" onclick={manual}>Entrée libre</button>
  </div>
  {#if favs.length}
    <div class="label">Favoris</div>
    {#each favs as e}
      <button class="choice left between" onclick={() => quickAdd(e)}><span>★ {e.name}</span><span class="small muted">{e.macros.kcal} kcal · {Math.round(e.macros.protein)} g P</span></button>
    {/each}
  {/if}
  {#if recents.length}
    <div class="label">Récents</div>
    {#each recents as e}
      <button class="choice left between" onclick={() => quickAdd(e)}><span>{e.name}{e.grams ? ` · ${e.grams} g` : ''}</span><span class="small muted">{e.macros.kcal} kcal</span></button>
    {/each}
  {/if}

{:else if mode === 'photo'}
  {#if photoThumb}<img src={photoThumb} alt="Ton repas" style="width: 100%; max-height: 200px; object-fit: cover; border-radius: 14px" />{/if}
  {#if ai}
    <div class="card">
      <div class="between"><b>{ai.dish}</b><span class="pill">confiance {ai.confidence}</span></div>
      {#each ai.items as it, i}
        <div class="between">
          <span class="small" style="flex: 1">{it.name}</span>
          <input type="number" inputmode="numeric" style="width: 90px; min-height: 40px" bind:value={aiGrams[i]} aria-label="Grammes de {it.name}" />
          <span class="small muted">g</span>
        </div>
      {/each}
      <hr />
      <div class="between"><b>{aiTotal.kcal} kcal</b><span class="small muted">P {aiTotal.protein} · G {aiTotal.carbs} · L {aiTotal.fat} g</span></div>
      <MicroLine m={aiTotal} />
      {#if ai.note}<div class="small muted">{ai.note}</div>{/if}
      <div class="small muted">Estimation. Corrige les grammes si tu sais mieux : le total suit.</div>
    </div>
    <button class="btn primary block" onclick={useAi}>Ajouter au journal</button>
  {:else if geminiKey}
    {#if !geminiConsent}
      <div class="banner small">La photo réduite sera envoyée à Gemini (Google) pour l’analyse. Avec une clé gratuite, Google peut utiliser ces photos pour améliorer ses produits. Rien d’autre n’est envoyé.</div>
    {/if}
    <button class="btn primary block" disabled={busy} onclick={analyze}>{busy ? 'Analyse en cours…' : 'Analyser avec Gemini'}</button>
  {:else}
    <div class="small muted">Pour l’analyse automatique, ajoute ta clé Gemini gratuite dans Profil. En attendant, choisis ce qui ressemble le plus :</div>
  {/if}
  {#if !ai}
    <div class="label">Estimer sans IA</div>
    <select bind:value={plateKind} aria-label="Type de repas">
      {#each Object.entries(PLATES) as [k, p]}<option value={k}>{p.label}</option>{/each}
    </select>
    <div class="grid3">
      {#each Object.keys(SIZE_FACTOR) as s}
        <button class="choice" class:on={plateSize === s} onclick={() => (plateSize = s as PlateSize)}>{s}</button>
      {/each}
    </div>
    <button class="btn block" onclick={usePlate}>Utiliser cette estimation (≈ {estimatePlate(plateKind, plateSize).kcal} kcal)</button>
  {/if}

{:else if mode === 'label'}
  {#if busy}
    <div class="card"><div>Lecture de l’étiquette… {progress ? `${Math.round(progress * 100)} %` : ''}</div><div class="progress"><div style="width: {Math.round(progress * 100)}%"></div></div><div class="small muted">La première fois, l’app télécharge le lecteur (≈ 8 Mo), ensuite ça marche hors ligne.</div></div>
  {:else if label}
    <input placeholder="Nom du produit" bind:value={labelName} />
    <label class="stack" style="gap: 4px"><span class="small muted">Portion de l’étiquette (g ou mL)</span><input type="number" inputmode="decimal" bind:value={labelServing} /></label>
    <div class="label">Valeurs pour 1 portion</div>
    <MacroFields bind:m={labelPer} />
    {#if atwaterGap(labelPer) > 0.25}<div class="small" style="color: var(--amber)">Les calories ne concordent pas avec les macros : vérifie un chiffre.</div>{/if}
    <label class="stack" style="gap: 4px"><span class="small muted">Portions mangées</span><input type="number" inputmode="decimal" step="0.5" min="0" bind:value={labelPortions} /></label>
    <details><summary class="small muted">Texte lu</summary><pre class="small" style="white-space: pre-wrap">{labelText}</pre></details>
    <button class="btn primary block" onclick={useLabel}>Continuer</button>
  {/if}

{:else if mode === 'barcode'}
  {#if busy}<div class="card">Recherche…</div>{/if}
  <div class="row">
    <input inputmode="numeric" placeholder="Chiffres du code-barres" bind:value={code} />
    <button class="btn" onclick={lookupCode}>OK</button>
  </div>
  {#if code && !offConsent && !busy && !notFound}
    <div class="banner small">Produit inconnu sur ton téléphone. Chercher dans Open Food Facts (base gratuite et ouverte) ? Seul le numéro du code-barres est envoyé.</div>
    <button class="btn primary block" onclick={acceptOff}>Oui, chercher</button>
  {/if}
  {#if notFound}
    <div class="banner small">Produit absent d’Open Food Facts. Prends l’étiquette nutritionnelle en photo : il sera enregistré pour la prochaine fois.</div>
    <label class="btn primary block">
      Photo de l’étiquette
      <input type="file" accept="image/*" capture="environment" hidden onchange={(e) => pickPhoto(e, 'label')} />
    </label>
  {/if}

{:else if mode === 'search'}
  <input placeholder="Ex. poulet, banane, yogourt…" bind:value={q} />
  {#each results as f}
    <button class="choice left between" onclick={() => pickFood(f)}><span>{f.name}</span><span class="small muted">{f.portion.label}</span></button>
  {/each}

{:else if mode === 'confirm' && draft}
  {#if draft.thumb}<img src={draft.thumb} alt="" style="width: 72px; height: 72px; object-fit: cover; border-radius: 12px" />{/if}
  <input placeholder="Nom" bind:value={draft.name} />
  {#if draft.per100 && !editValues}
    <label class="stack" style="gap: 4px"><span class="small muted">Quantité (g ou mL)</span><input type="number" inputmode="decimal" bind:value={draft.grams} /></label>
    {@const m = computed(draft)}
    <div class="card"><div class="between"><b>{m.kcal} kcal</b><span class="small muted">P {m.protein} · G {m.carbs} · L {m.fat} · F {m.fiber} g</span></div><MicroLine {m} /></div>
    <button class="link" onclick={() => { draft!.macros = computed(draft!); editValues = true; }}>Modifier les valeurs</button>
  {:else}
    <MacroFields bind:m={draft.macros} />
  {/if}
  {#if draft.note}<div class="small muted">{draft.note}</div>{/if}
  <button class="btn primary block" onclick={save}>Ajouter au journal</button>
{/if}

{#if mode !== 'menu'}
  <button class="link" onclick={() => { mode = 'menu'; err = null; }}>← Autres options</button>
{/if}
