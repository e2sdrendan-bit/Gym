<script lang="ts">
  import { app } from '../store.svelte';
  import { buildReview, type Review, type ReviewInput } from '../../core/review';
  import { addDays, mondayOf, shortDate, today } from '../../core/dates';
  import { loadReviewInput } from '../reviewData';
  import ReviewCard from './ReviewCard.svelte';

  let input = $state<ReviewInput | null>(null);
  let kind = $state<'semaine' | 'mois'>('semaine');
  let offset = $state(1); // 0 = en cours, 1 = dernière complète

  $effect(() => {
    app.version;
    loadReviewInput(app.profile!).then((i) => (input = i));
  });

  const range = $derived.by(() => {
    if (kind === 'semaine') {
      const from = addDays(mondayOf(today()), -7 * offset);
      const to = offset === 0 ? today() : addDays(from, 6);
      return { from, to };
    }
    const to = offset === 0 ? today() : addDays(today(), -28 * offset);
    return { from: addDays(to, -27), to };
  });
  const review = $derived<Review | null>(input ? buildReview(input, range.from, range.to) : null);
</script>

<div class="grid2">
  <button class="choice" class:on={kind === 'semaine'} onclick={() => { kind = 'semaine'; offset = 1; }}>Semaine</button>
  <button class="choice" class:on={kind === 'mois'} onclick={() => { kind = 'mois'; offset = 0; }}>4 semaines</button>
</div>
<div class="between">
  <button class="btn" style="width: 48px; padding: 0" aria-label="Période précédente" onclick={() => offset++}>‹</button>
  <b class="small">{shortDate(range.from)} → {shortDate(range.to)}{offset === 0 ? ' (en cours)' : ''}</b>
  <button class="btn" style="width: 48px; padding: 0" aria-label="Période suivante" disabled={offset === 0} onclick={() => offset--}>›</button>
</div>
{#if review}
  <ReviewCard r={review} unit={app.profile!.unit} />
  {#if kind === 'mois'}<div class="small muted">Bilan mensuel : c’est le bon moment pour reprendre tes mensurations et tes photos (onglet Corps).</div>{/if}
{/if}
