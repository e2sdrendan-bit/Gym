<script lang="ts">
  import { app } from '../store.svelte';
  import * as nrepo from '../../db/nutritionRepo';
  import { getKV, setKV } from '../../db/repo';
  import { addDays, mondayOf, shortDate, today } from '../../core/dates';
  import { DEFAULT_PLAN_SETTINGS, PLAN_SLOTS, dayMacros, generateWeek, recipeCost, recipeMacros, swapMeal, type PlanSettings, type WeekPlan } from '../../core/planner';
  import { roundMacros, type Targets } from '../../core/nutrition';
  import { allergyTerms, FOOD_BY_ID } from '../../data/foods';
  import { EATING_OUT_TIPS, RECIPE_BY_ID, SLOT_LABELS, TAG_LABELS, type Recipe } from '../../data/recipes';
  import Sheet from '../components/Sheet.svelte';
  import MicroLine from './MicroLine.svelte';

  let { targets, weekStart = $bindable() }: { targets: Targets | null; weekStart: string } = $props();

  let plan = $state<WeekPlan | null>(null);
  let prices = $state<Record<string, number>>({});
  let day = $state(Math.min(6, Math.max(0, Math.round((Date.parse(today()) - Date.parse(mondayOf(today()))) / 864e5))));
  let open = $state<Recipe | null>(null);
  let showSettings = $state(false);
  let settings = $state<PlanSettings>({ ...DEFAULT_PLAN_SETTINGS });
  const terms = $derived(allergyTerms(app.profile?.allergies ?? ''));

  $effect(() => {
    app.version;
    const ws = weekStart;
    (async () => {
      prices = await nrepo.priceMap();
      settings = (await getKV<PlanSettings>('planSettings')) ?? { ...DEFAULT_PLAN_SETTINGS };
      let p = await nrepo.getPlan(ws);
      if (!p) {
        p = generateWeek(ws, terms, settings, Math.round(Date.parse(ws) / 6048e5), prices);
        await nrepo.savePlan(p);
      }
      plan = p;
    })();
  });

  async function swap(slot: (typeof PLAN_SLOTS)[number]) {
    if (!plan) return;
    plan = swapMeal(plan, day, slot, terms);
    await nrepo.savePlan($state.snapshot(plan) as WeekPlan);
    app.bump();
  }

  async function regenerate() {
    await setKV('planSettings', $state.snapshot(settings));
    const p = generateWeek(weekStart, terms, $state.snapshot(settings) as PlanSettings, Date.now() % 97, prices);
    await nrepo.savePlan(p);
    showSettings = false;
    app.bump();
  }

  async function ate(r: Recipe) {
    if (!plan) return;
    const m = roundMacros(recipeMacros(r, plan.settings.scale));
    await nrepo.logFood({ date: today(), name: r.name, macros: m, source: r.external ? 'estimation' : 'recette' });
    open = null;
    app.bump();
    app.say(`Ajouté au journal : ${r.name}`);
  }

  const dm = $derived(plan ? dayMacros(plan, day) : null);
  const money = (x: number) => x.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD' });
</script>

<div class="between">
  <button class="btn" style="width: 48px; padding: 0" aria-label="Semaine précédente" onclick={() => (weekStart = addDays(weekStart, -7))}>‹</button>
  <b>Semaine du {shortDate(weekStart)}</b>
  <button class="btn" style="width: 48px; padding: 0" aria-label="Semaine suivante" onclick={() => (weekStart = addDays(weekStart, 7))}>›</button>
</div>

<div class="row" style="overflow-x: auto; gap: 6px">
  {#each ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as d, i}
    <button class="choice" style="min-width: 44px" class:on={day === i} onclick={() => (day = i)}>{d}</button>
  {/each}
</div>

{#if plan && dm}
  <div class="small muted">
    ≈ {dm.kcal.toLocaleString('fr-CA')} kcal · {dm.protein} g protéines{targets ? ` (repère ${targets.protein} g)` : ''}
  </div>
  {#each PLAN_SLOTS as slot}
    {@const r = RECIPE_BY_ID[plan.days[day][slot]]}
    {#if r}
      {@const m = roundMacros(recipeMacros(r, plan.settings.scale))}
      <div class="card" style="flex-direction: row; align-items: center; gap: 10px; padding: 12px">
        <button style="flex: 1; text-align: left" onclick={() => (open = r)}>
          <div class="label">{SLOT_LABELS[slot]}</div>
          <div style="font-weight: 600">{r.name}</div>
          <div class="small muted">{m.kcal} kcal · {m.protein} g prot.{r.external ? '' : ` · ≈ ${money(recipeCost(r, plan.settings.scale, prices))}`}{r.minutes ? ` · ${r.minutes} min` : ''}</div>
        </button>
        <button class="btn" style="width: 48px; padding: 0" aria-label="Remplacer" onclick={() => swap(slot)}>↻</button>
      </div>
    {/if}
  {/each}
  <button class="link" onclick={() => (showSettings = true)}>Réglages du plan (soupers à la maison, portions, budget)</button>
  <details class="card">
    <summary style="font-weight: 600">Resto, fast-food et vacances</summary>
    {#each EATING_OUT_TIPS as t}<div class="small">• {t}</div>{/each}
  </details>
{/if}

<Sheet open={!!open} title={open?.name ?? ''} onclose={() => (open = null)}>
  {#if open && plan}
    {@const m = roundMacros(recipeMacros(open, plan.settings.scale))}
    <div class="row" style="flex-wrap: wrap; gap: 6px">{#each open.tags as t}<span class="pill">{TAG_LABELS[t]}</span>{/each}</div>
    <div class="small muted">≈ {m.kcal} kcal · P {m.protein} · G {m.carbs} · L {m.fat} · F {m.fiber} g (estimation){open.external ? '' : ` · ≈ ${money(recipeCost(open, plan.settings.scale, prices))}`}</div>
    <MicroLine {m} />
    {#if open.ingredients.length}
      <div class="label">Ingrédients (1 portion)</div>
      {#each open.ingredients as i}
        <div class="between small"><span>{FOOD_BY_ID[i.foodId]?.name ?? i.foodId}</span><span class="muted">{Math.round(i.g * plan.settings.scale)} g</span></div>
      {/each}
    {/if}
    <div class="label">Étapes</div>
    {#each open.steps as s, i}<div class="small">{i + 1}. {s}</div>{/each}
    {#if open.tip}<div class="banner small">{open.tip}</div>{/if}
    <button class="btn primary block" onclick={() => ate(open!)}>Je l’ai mangé : ajouter au journal</button>
  {/if}
</Sheet>

<Sheet open={showSettings} title="Réglages du plan" onclose={() => (showSettings = false)}>
  <label class="stack" style="gap: 4px"><span class="small muted">Soupers cuisinés à la maison par semaine (pas d’épicerie pour ceux-là)</span>
    <input type="number" min="0" max="7" bind:value={settings.homeSuppers} /></label>
  <label class="stack" style="gap: 4px"><span class="small muted">Taille des portions</span>
    <select bind:value={settings.scale}>
      <option value={1}>Normale</option><option value={1.25}>Grande (+25 %)</option><option value={1.5}>Très grande (+50 %)</option>
    </select></label>
  <label class="stack" style="gap: 4px"><span class="small muted">Budget épicerie max par semaine ($)</span>
    <input type="number" min="20" max="500" bind:value={settings.budgetWeek} /></label>
  <button class="btn primary block" onclick={regenerate}>Refaire le plan de la semaine</button>
</Sheet>
