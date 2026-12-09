<script lang="ts">
  import { app } from '../store.svelte';
  import * as nrepo from '../../db/nutritionRepo';
  import { shortDate } from '../../core/dates';
  import { CHEAPER, groceryList, type GroceryList, type WeekPlan } from '../../core/planner';
  import { FOOD_BY_ID } from '../../data/foods';
  import Sheet from '../components/Sheet.svelte';

  let { weekStart }: { weekStart: string } = $props();

  let plan = $state<WeekPlan | null>(null);
  let list = $state<GroceryList | null>(null);
  let gs = $state<Map<string, { checked: boolean; have: boolean }>>(new Map());
  let prices = $state<Record<string, number>>({});
  let priceEdit = $state<{ id: string; name: string; label: string; price: number } | null>(null);

  $effect(() => {
    app.version;
    const ws = weekStart;
    (async () => {
      plan = (await nrepo.getPlan(ws)) ?? null;
      prices = await nrepo.priceMap();
      gs = await nrepo.groceryState(ws);
      const have = new Set([...gs].filter(([, v]) => v.have).map(([k]) => k));
      list = plan ? groceryList(plan, prices, have) : null;
    })();
  });

  const money = (x: number) => x.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD' });
  const budget = $derived(plan?.settings.budgetWeek ?? 200);

  async function toggle(id: string, field: 'checked' | 'have') {
    const cur = gs.get(id) ?? { checked: false, have: false };
    await nrepo.setGrocery(weekStart, id, { [field]: !cur[field] });
    app.bump();
  }

  async function savePrice() {
    if (!priceEdit) return;
    const base = FOOD_BY_ID[priceEdit.id]?.pack.price;
    await nrepo.setPrice(priceEdit.id, priceEdit.price === base ? null : priceEdit.price);
    priceEdit = null;
    app.bump();
  }
</script>

{#if !plan || !list}
  <div class="small muted">Ouvre l’onglet Repas pour créer le plan de la semaine : la liste se remplit toute seule.</div>
{:else}
  <div class="card">
    <div class="between"><span>Consommé cette semaine</span><b>≈ {money(list.total)}</b></div>
    <div class="progress"><div style="width: {Math.min(100, (list.total / budget) * 100)}%; background: {list.total > budget ? 'var(--red)' : 'var(--green)'}"></div></div>
    <div class="between small muted"><span>Budget {money(budget)} / sem. · ≈ {money(list.total * 4.33)} / mois</span></div>
    <div class="between small"><span>À la caisse (formats complets)</span><b>≈ {money(list.checkout)}</b></div>
    <div class="small muted">Prix estimés (pas en temps réel). Touche un prix pour mettre celui de ton épicerie. Les gros formats (riz, whey, huile) durent plusieurs semaines.</div>
  </div>
  <div class="small muted">Semaine du {shortDate(weekStart)}. ✓ = dans le panier · 🏠 = déjà à la maison.</div>
  {#each list.groups as g}
    <div class="label">{g.label}</div>
    {#each g.items as it}
      {@const s = gs.get(it.food.id)}
      {@const alt = CHEAPER[it.food.id] ? FOOD_BY_ID[CHEAPER[it.food.id]] : null}
      <div class="card" style="flex-direction: row; align-items: center; gap: 8px; padding: 10px; opacity: {s?.checked || s?.have ? 0.5 : 1}">
        <button class="btn" style="width: 44px; padding: 0; {s?.checked ? 'background: var(--accent); color: var(--on-accent)' : ''}" aria-label="Dans le panier" onclick={() => toggle(it.food.id, 'checked')}>✓</button>
        <div style="flex: 1">
          <div style="font-weight: 600; {s?.checked ? 'text-decoration: line-through' : ''}">{it.food.name}</div>
          <div class="small muted">{it.packs} × {it.food.pack.label} · utilisé ≈ {it.grams >= 1000 ? `${(it.grams / 1000).toFixed(1)} kg` : `${it.grams} g`}</div>
          {#if alt}<div class="small" style="color: var(--blue)">Moins cher : {alt.name}</div>{/if}
        </div>
        <button class="small" style="min-height: 44px" onclick={() => (priceEdit = { id: it.food.id, name: it.food.name, label: it.food.pack.label, price: prices[it.food.id] ?? it.food.pack.price })}>{money(it.cost)}</button>
        <button class="btn" style="width: 44px; padding: 0; {s?.have ? 'background: var(--surface2); outline: 1px solid var(--accent)' : ''}" aria-label="Déjà à la maison" onclick={() => toggle(it.food.id, 'have')}>🏠</button>
      </div>
    {/each}
  {/each}
  <details class="card">
    <summary style="font-weight: 600">Meal prep du dimanche (≈ 1 h)</summary>
    <div class="small">1. Cuis le riz et les pâtes pour 3–4 jours.</div>
    <div class="small">2. Cuis toute la viande des dîners (poulet au four 400 °F, 20–25 min).</div>
    <div class="small">3. Cuis 6 œufs durs. Coupe les crudités.</div>
    <div class="small">4. Sépare en plats : au frigo 3–4 jours max, le reste au congélateur.</div>
  </details>
{/if}

<Sheet open={!!priceEdit} title="Prix" onclose={() => (priceEdit = null)}>
  {#if priceEdit}
    <div>{priceEdit.name} · {priceEdit.label}</div>
    <input type="number" inputmode="decimal" step="0.01" min="0" bind:value={priceEdit.price} />
    <button class="btn primary block" onclick={savePrice}>Enregistrer</button>
  {/if}
</Sheet>
